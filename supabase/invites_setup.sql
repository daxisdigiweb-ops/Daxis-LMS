-- ============================================================
-- INVITES SYSTEM — run once in Supabase SQL Editor (idempotent)
-- ============================================================

-- 1) Table ----------------------------------------------------------------
create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  email text not null,
  role public.app_role not null default 'student',
  token text not null unique default encode(gen_random_bytes(16), 'hex'),
  status text not null default 'pending' check (status in ('pending','accepted','revoked')),
  invited_by uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  accepted_by uuid
);

create index if not exists invites_tenant_idx on public.invites (tenant_id);
create index if not exists invites_email_idx on public.invites (email);

-- 2) Tenant-staff helper (owner/admin/staff of a given tenant) -------------
create or replace function public.is_tenant_staff(p_tenant_id uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.memberships m
    where m.tenant_id = p_tenant_id
      and m.user_id = auth.uid()
      and m.is_active
      and m.role in ('owner','admin','staff')
  )
$$;

-- 3) Row level security ----------------------------------------------------
alter table public.invites enable row level security;

drop policy if exists "invites_super_manage" on public.invites;
create policy "invites_super_manage" on public.invites
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "invites_staff_manage" on public.invites;
create policy "invites_staff_manage" on public.invites
  for all to authenticated
  using (public.is_tenant_staff(tenant_id))
  with check (public.is_tenant_staff(tenant_id));

-- 4) Public-safe invite lookup for the accept page -------------------------
--    Returns only what the accept page needs (no full-table access).
create or replace function public.get_invite_by_token(p_token text)
returns json
language sql
security definer
set search_path = ''
stable
as $$
  select json_build_object(
    'id', i.id,
    'email', i.email,
    'role', i.role,
    'status', i.status,
    'expires_at', i.expires_at,
    'tenant_id', i.tenant_id,
    'tenant_name', t.name,
    'tenant_slug', t.slug,
    'branding', t.branding
  )
  from public.invites i
  join public.tenants t on t.id = i.tenant_id
  where i.token = p_token
$$;

revoke all on function public.get_invite_by_token(text) from public;
grant execute on function public.get_invite_by_token(text) to anon, authenticated;

-- 5) Atomic accept ----------------------------------------------------------
--    Validates pending + not expired, creates the membership if needed,
--    marks the invite accepted, returns the tenant id.
--    Users never get blanket insert rights on memberships.
create or replace function public.accept_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.invites%rowtype;
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select * into v_invite from public.invites where token = p_token;
  if not found then
    raise exception 'INVITE_NOT_FOUND';
  end if;
  if v_invite.status = 'revoked' then
    raise exception 'INVITE_REVOKED';
  end if;
  if v_invite.status = 'accepted' then
    raise exception 'INVITE_ALREADY_ACCEPTED';
  end if;
  if v_invite.expires_at < now() then
    raise exception 'INVITE_EXPIRED';
  end if;

  if not exists (
    select 1 from public.memberships m
    where m.tenant_id = v_invite.tenant_id and m.user_id = v_user
  ) then
    insert into public.memberships (user_id, tenant_id, role, is_active)
    values (v_user, v_invite.tenant_id, v_invite.role, true);
  end if;

  update public.invites
    set status = 'accepted', accepted_at = now(), accepted_by = v_user
    where id = v_invite.id and status = 'pending';

  return v_invite.tenant_id;
end;
$$;

revoke all on function public.accept_invite(text) from public;
grant execute on function public.accept_invite(text) to authenticated;
