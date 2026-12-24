-- ============================================================================
-- Platform billing: institutes pay D-Axis their monthly plan by auto-pay.
--
-- Separate from the institutes' own student payments (tenant_payment_*).
-- Only the server (service role) writes here, using what the gateway reports.
-- ============================================================================

create table if not exists public.platform_subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  plan_id text not null references public.plans(id),
  mode text not null check (mode in ('test', 'live')),
  gateway_subscription_id text not null unique,
  status text not null default 'created',
  base_minor bigint not null check (base_minor > 0),
  gst_minor bigint not null check (gst_minor >= 0),
  starts_at timestamptz,
  current_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_platform_subscriptions_tenant on public.platform_subscriptions (tenant_id, created_at desc);
-- One unpaid checkout at a time, so a double click cannot start two auto-pays.
create unique index if not exists platform_subscriptions_one_open
  on public.platform_subscriptions (tenant_id, mode) where status = 'created';

-- The gateway keeps its own copy of each plan at a fixed amount.
create table if not exists public.platform_gateway_plans (
  plan_id text not null references public.plans(id) on delete cascade,
  mode text not null check (mode in ('test', 'live')),
  interval text not null,
  amount_minor bigint not null,
  gateway_plan_id text not null,
  created_at timestamptz not null default now(),
  primary key (plan_id, mode, interval, amount_minor)
);

alter table public.institute_invoices
  add column if not exists base_minor bigint,
  add column if not exists gst_minor bigint,
  add column if not exists mode text not null default 'live',
  add column if not exists gateway_payment_id text,
  add column if not exists gateway_subscription_id text;
create unique index if not exists institute_invoices_gateway_payment
  on public.institute_invoices (gateway_payment_id) where gateway_payment_id is not null;

alter table public.platform_subscriptions enable row level security;
alter table public.platform_gateway_plans enable row level security;

drop policy if exists p_platform_subscriptions_read on public.platform_subscriptions;
create policy p_platform_subscriptions_read on public.platform_subscriptions for select to authenticated
  using (is_super_admin() or has_tenant_role(tenant_id, array['owner', 'admin']::app_role[]));
drop policy if exists p_platform_gateway_plans_read on public.platform_gateway_plans;
create policy p_platform_gateway_plans_read on public.platform_gateway_plans for select to authenticated
  using (is_super_admin());
-- Institutes could not see their own payment history.
drop policy if exists institute_invoices_own_read on public.institute_invoices;
create policy institute_invoices_own_read on public.institute_invoices for select to authenticated
  using (has_tenant_role(tenant_id, array['owner', 'admin']::app_role[]));

-- Applies the gateway's current state of one subscription, in one step.
-- Safe to run any number of times and in any order.
--   p_invoices: [{payment_id, amount_minor, period_start, period_end, paid_at}] (unix seconds)
create or replace function public.sync_platform_subscription(
  p_gateway_id text, p_status text, p_current_end bigint, p_invoices jsonb
) returns jsonb language plpgsql security definer set search_path = public as $$
declare s platform_subscriptions; t tenants; i record; v_new int := 0; v_total bigint; v_base bigint;
begin
  select * into s from platform_subscriptions where gateway_subscription_id = p_gateway_id for update;
  if s.id is null then return jsonb_build_object('found', false); end if;
  select * into t from tenants where id = s.tenant_id for update;

  for i in select * from jsonb_to_recordset(coalesce(p_invoices, '[]'::jsonb))
             as x(payment_id text, amount_minor bigint, period_start bigint, period_end bigint, paid_at bigint)
           order by x.period_end nulls first loop
    continue when i.payment_id is null or i.amount_minor is null or i.amount_minor <= 0;
    v_total := s.base_minor + s.gst_minor;
    v_base := case when i.amount_minor = v_total then s.base_minor else round(i.amount_minor::numeric * s.base_minor / v_total) end;
    insert into institute_invoices (tenant_id, plan_id, amount_minor, base_minor, gst_minor, currency, period_start, period_end,
                                    status, paid_at, mode, gateway_payment_id, gateway_subscription_id, note)
    values (s.tenant_id, s.plan_id, i.amount_minor, v_base, i.amount_minor - v_base, 'INR',
            (to_timestamp(i.period_start) at time zone 'Asia/Kolkata')::date, (to_timestamp(i.period_end) at time zone 'Asia/Kolkata')::date,
            'paid', coalesce(to_timestamp(i.paid_at), now()), s.mode, i.payment_id, p_gateway_id, 'Auto-pay')
    on conflict (gateway_payment_id) where gateway_payment_id is not null do nothing;
    if found then
      v_new := v_new + 1;
      -- A payment never re-opens an institute that a super admin suspended.
      if i.period_end is not null and (t.current_period_end is null or to_timestamp(i.period_end) > t.current_period_end) then
        update tenants set plan_id = s.plan_id, current_period_end = to_timestamp(i.period_end),
               status = case when status = 'suspended' then status else 'active'::tenant_status end
        where id = s.tenant_id returning * into t;
      end if;
    end if;
  end loop;

  update platform_subscriptions set status = p_status,
         current_end = coalesce(to_timestamp(p_current_end), current_end), updated_at = now()
  where id = s.id;

  -- Auto-pay is over and the paid time has run out. A failed charge that is
  -- still being retried ('pending') changes nothing.
  if p_status in ('halted', 'cancelled', 'completed') and s.current_end is not null
     and t.status = 'active' and coalesce(t.current_period_end, now()) <= now()
     and not exists (select 1 from platform_subscriptions o where o.tenant_id = s.tenant_id and o.id <> s.id
                     and o.status in ('authenticated', 'active', 'pending')) then
    update tenants set status = 'past_due' where id = s.tenant_id;
  end if;
  return jsonb_build_object('found', true, 'new_payments', v_new);
end $$;
revoke all on function public.sync_platform_subscription(text, text, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.sync_platform_subscription(text, text, bigint, jsonb) to service_role;
