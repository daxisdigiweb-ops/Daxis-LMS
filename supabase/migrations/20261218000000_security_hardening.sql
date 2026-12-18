-- Security hardening (2026-12-18)
--
-- 1. Wallet and earnings views ran with the view owner's rights, so anyone
--    holding the public anon key could read every user's wallet balance and
--    every seller's earnings across all institutes. They now run with the
--    caller's rights, so the Row-Level Security on wallet_entries / orders
--    applies.
-- 2. Institute owners and admins could change their own institute's plan,
--    status, trial and billing dates through the public API (a free upgrade).
--    Those columns can now only be changed by a super admin or the server.
-- 3. Any member of an institute could edit or delete other people's doubt
--    replies, and post replies under someone else's name.
-- 4. Any member of an institute could delete items from its course bundles.
-- 5. Two functions had a mutable search_path.

-- 1. Views run as the caller ------------------------------------------------
alter view public.v_wallet_balance  set (security_invoker = true);
alter view public.v_seller_earnings set (security_invoker = true);

-- 2. Protect institute billing columns --------------------------------------
create or replace function public.tenants_guard_billing()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated')
     and not public.is_super_admin()
     and (new.plan_id            is distinct from old.plan_id
       or new.pack               is distinct from old.pack
       or new.tier               is distinct from old.tier
       or new.status             is distinct from old.status
       or new.quotas             is distinct from old.quotas
       or new.flags              is distinct from old.flags
       or new.trial_ends_at      is distinct from old.trial_ends_at
       or new.current_period_end is distinct from old.current_period_end
       or new.custom_domain      is distinct from old.custom_domain)
  then
    raise exception 'Only the platform admin can change plan, status, billing or domain settings.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_tenants_guard_billing on public.tenants;
create trigger trg_tenants_guard_billing
  before update on public.tenants
  for each row execute function public.tenants_guard_billing();

-- 3. Doubt replies: members read; authors write their own; staff moderate ---
-- Interim fix for databases that have not yet run
-- 20261130000000_doubts_qa_system.sql. Once that migration has run
-- (doubt_replies.is_internal_note exists), its stricter policies apply and
-- this section does nothing.
do $do$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'doubt_replies'
               and column_name = 'is_internal_note') then
    return;
  end if;

  drop policy if exists p_doubt_replies on public.doubt_replies;
  drop policy if exists p_doubt_replies_read on public.doubt_replies;
  drop policy if exists p_doubt_replies_insert on public.doubt_replies;
  drop policy if exists p_doubt_replies_update on public.doubt_replies;
  drop policy if exists p_doubt_replies_delete on public.doubt_replies;

  create policy p_doubt_replies_read on public.doubt_replies
    for select to authenticated
    using (is_super_admin() or tenant_id in (select user_tenant_ids()));

  create policy p_doubt_replies_insert on public.doubt_replies
    for insert to authenticated
    with check (author_id = auth.uid() and tenant_id in (select user_tenant_ids()));

  create policy p_doubt_replies_update on public.doubt_replies
    for update to authenticated
    using (author_id = auth.uid() or is_tenant_staff(tenant_id) or is_super_admin())
    with check (tenant_id in (select user_tenant_ids()) or is_super_admin());

  create policy p_doubt_replies_delete on public.doubt_replies
    for delete to authenticated
    using (author_id = auth.uid() or is_tenant_staff(tenant_id) or is_super_admin());
end
$do$;

-- 4. Bundle items: members read; only staff change --------------------------
drop policy if exists p_bundle_items on public.bundle_items;
drop policy if exists p_bundle_items_read on public.bundle_items;
drop policy if exists p_bundle_items_write on public.bundle_items;

create policy p_bundle_items_read on public.bundle_items
  for select
  using (exists (select 1 from public.bundles b
                 where b.id = bundle_items.bundle_id
                   and (is_super_admin() or b.tenant_id in (select user_tenant_ids()))));

create policy p_bundle_items_write on public.bundle_items
  for all
  using (exists (select 1 from public.bundles b
                 where b.id = bundle_items.bundle_id
                   and (is_super_admin() or is_tenant_staff(b.tenant_id))))
  with check (exists (select 1 from public.bundles b
                      where b.id = bundle_items.bundle_id
                        and (is_super_admin() or is_tenant_staff(b.tenant_id))));

-- 5. Fixed search_path --------------------------------------------------------
alter function public.block_mutation() set search_path = '';
alter function public.storage_tenant_id(text) set search_path = '';
