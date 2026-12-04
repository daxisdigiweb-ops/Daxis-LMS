-- ============================================================================
-- Email service for D-Axis LMS
--
-- Adds:
--   1. `email_log`            — one row per email attempt (service role only writes)
--   2. `tenant_email_settings`— per institute notification toggles + reply-to address
--
-- Rules:
--   * Clients never write to `email_log`. Only the service role does, which is
--     how the dedupe key (`receipt:{orderId}`, `reminder:{userId}:{date}`, …)
--     can be claimed *before* sending. A unique constraint on `dedupe_key`
--     makes a second send attempt fail, which stops duplicate receipts when a
--     payment webhook is retried.
--   * Institute admins can read their own institute's log rows and manage
--     their own notification toggles.
--   * Super admins can read every row.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. email_log
-- ---------------------------------------------------------------------------
create table if not exists public.email_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  to_email text not null,
  kind text not null,
  dedupe_key text unique,
  status text not null default 'skipped' check (status in ('sent', 'failed', 'skipped')),
  provider_id text,
  error text,
  created_at timestamptz not null default now()
);

create index if not exists idx_email_log_tenant_created on public.email_log (tenant_id, created_at desc);
create index if not exists idx_email_log_kind_created on public.email_log (kind, created_at desc);

alter table public.email_log enable row level security;

-- institute admins read their own institute's rows
drop policy if exists "email_log read own tenant" on public.email_log;
create policy "email_log read own tenant" on public.email_log
  for select to authenticated
  using (
    public.is_super_admin()
    or public.has_tenant_role(tenant_id, array['owner', 'admin', 'staff']::app_role[])
  );

-- No insert / update / delete policies on purpose:
-- only the service role (which bypasses RLS) may write the log.

-- ---------------------------------------------------------------------------
-- 2. tenant_email_settings
-- ---------------------------------------------------------------------------
create table if not exists public.tenant_email_settings (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  receipts boolean not null default true,
  welcome boolean not null default true,
  class_reminders boolean not null default true,
  doubt_alerts boolean not null default true,
  contact_email text,
  updated_at timestamptz not null default now()
);

alter table public.tenant_email_settings enable row level security;

drop policy if exists "tenant_email_settings read own tenant" on public.tenant_email_settings;
create policy "tenant_email_settings read own tenant" on public.tenant_email_settings
  for select to authenticated
  using (
    public.is_super_admin()
    or public.has_tenant_role(tenant_id, array['owner', 'admin', 'staff']::app_role[])
  );

drop policy if exists "tenant_email_settings insert own tenant" on public.tenant_email_settings;
create policy "tenant_email_settings insert own tenant" on public.tenant_email_settings
  for insert to authenticated
  with check (
    public.has_tenant_role(tenant_id, array['owner', 'admin', 'staff']::app_role[])
  );

drop policy if exists "tenant_email_settings update own tenant" on public.tenant_email_settings;
create policy "tenant_email_settings update own tenant" on public.tenant_email_settings
  for update to authenticated
  using (
    public.has_tenant_role(tenant_id, array['owner', 'admin', 'staff']::app_role[])
  )
  with check (
    public.has_tenant_role(tenant_id, array['owner', 'admin', 'staff']::app_role[])
  );

drop policy if exists "tenant_email_settings delete own tenant" on public.tenant_email_settings;
create policy "tenant_email_settings delete own tenant" on public.tenant_email_settings
  for delete to authenticated
  using (
    public.has_tenant_role(tenant_id, array['owner', 'admin', 'staff']::app_role[])
  );

-- keep `updated_at` fresh
create or replace function public.tenant_email_settings_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_tenant_email_settings_touch on public.tenant_email_settings;
create trigger trg_tenant_email_settings_touch
  before update on public.tenant_email_settings
  for each row execute function public.tenant_email_settings_touch_updated_at();
