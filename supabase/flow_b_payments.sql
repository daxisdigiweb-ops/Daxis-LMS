-- ============================================================================
-- FLOW B: per-institute payment gateways — run once in Supabase (idempotent)
-- Institute connects their OWN gateway; money never routes through D-Axis.
-- ============================================================================

-- 1) tenant_payment_settings — client-readable, PUBLISHABLE key only --------
create table if not exists public.tenant_payment_settings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references public.tenants(id) on delete cascade,
  provider text not null check (provider in ('razorpay','cashfree','easebuzz')),
  key_id text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tenant_payment_settings enable row level security;

drop policy if exists "tps_super_manage" on public.tenant_payment_settings;
create policy "tps_super_manage" on public.tenant_payment_settings
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "tps_staff_manage" on public.tenant_payment_settings;
create policy "tps_staff_manage" on public.tenant_payment_settings
  for all to authenticated
  using (public.is_tenant_staff(tenant_id))
  with check (public.is_tenant_staff(tenant_id));

-- any signed-in user may read the connection status (key_id is publishable,
-- secrets live in the other table and are NOT readable)
drop policy if exists "tps_any_authenticated_read" on public.tenant_payment_settings;
create policy "tps_any_authenticated_read" on public.tenant_payment_settings
  for select to authenticated
  using (true);

-- 2) tenant_payment_secrets — SERVICE ROLE ONLY -----------------------------
-- RLS is enabled and there are deliberately ZERO policies:
-- authenticated/anon users can never select, insert, update or delete here.
-- Only the Supabase service role (server API routes) touches this table.
create table if not exists public.tenant_payment_secrets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references public.tenants(id) on delete cascade,
  provider text not null check (provider in ('razorpay','cashfree','easebuzz')),
  key_secret text not null,
  webhook_secret text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tenant_payment_secrets enable row level security;
-- intentionally no policies — do not add any for authenticated/anon roles.

-- 3) Public-safe white-label check for storefronts ---------------------------
--    Store pages can't read tenants.plans directly (no plan_id in the
--    public_institutes view), so expose only this boolean.
create or replace function public.get_tenant_white_label(p_slug text)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select coalesce((p.flags ->> 'white_label')::boolean, false)
  from public.tenants t
  join public.plans p on p.id = t.plan_id
  where t.slug = p_slug
$$;

revoke all on function public.get_tenant_white_label(text) from public;
grant execute on function public.get_tenant_white_label(text) to anon, authenticated;
