-- ============================================================================
-- Doubts / Q&A system for the staff console and teacher workspace
--
-- Re-uses the existing `doubts` and `doubt_replies` tables (both are keyed by
-- `tenant_id`, which is the institute the doubt belongs to). This migration
-- only ADDS the columns the Q&A workflow needs, tightens the (far too loose)
-- row level security, creates the attachment bucket and the notification RPC.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Schema additions
-- ---------------------------------------------------------------------------
alter table doubts
  add column if not exists status text,
  add column if not exists assigned_teacher_id uuid references auth.users(id) on delete set null,
  add column if not exists batch_id uuid references batches(id) on delete set null,
  add column if not exists attachment_url text,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists resolved_at timestamptz;

-- backfill status from the legacy `resolved` boolean
update doubts set status = case when resolved then 'resolved' else 'open' end where status is null;
alter table doubts alter column status set default 'open';
alter table doubts alter column status set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'doubts_status_check') then
    alter table doubts add constraint doubts_status_check check (status in ('open', 'answered', 'resolved'));
  end if;
end $$;

alter table doubt_replies
  add column if not exists author_role text,
  add column if not exists author_name text,
  add column if not exists attachment_url text,
  add column if not exists is_internal_note boolean not null default false;

-- ---------------------------------------------------------------------------
-- 2. Indexes
-- ---------------------------------------------------------------------------
create index if not exists idx_doubts_tenant_status_created on doubts (tenant_id, status, created_at desc);
create index if not exists idx_doubts_tenant_course on doubts (tenant_id, course_id);
create index if not exists idx_doubts_assigned on doubts (assigned_teacher_id) where assigned_teacher_id is not null;
create index if not exists idx_doubt_replies_doubt on doubt_replies (doubt_id, created_at);

-- ---------------------------------------------------------------------------
-- 3. Helper functions
-- ---------------------------------------------------------------------------

-- institute administrators: full control over their institute's doubts
create or replace function public.doubt_admin_of(t uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_tenant_role(t, array['owner', 'admin', 'staff']::app_role[]);
$$;

-- teachers: only doubts for courses/batches they are assigned to
create or replace function public.doubt_teacher_of(t uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_tenant_role(t, array['teacher', 'instructor']::app_role[]);
$$;

-- does the current user have access to this doubt row?
-- (row based so the policy on `doubts` itself can use it without recursion)
create or replace function public.doubt_row_visible(
  t uuid,
  p_asked_by uuid,
  p_course uuid,
  p_batch uuid,
  p_assigned uuid
)
returns boolean
language sql stable security definer set search_path = public as $$
  select
    public.is_super_admin()
    or (
      t in (select public.user_tenant_ids())
      and (
        p_asked_by = auth.uid()
        or public.doubt_admin_of(t)
        or (
          public.doubt_teacher_of(t)
          and (
            p_assigned = auth.uid()
            or exists (select 1 from courses c where c.id = p_course and c.seller_id = auth.uid())
            or exists (select 1 from batches b where b.id = p_batch and b.faculty_id = auth.uid())
            or exists (select 1 from batches b where b.course_id = p_course and b.faculty_id = auth.uid())
          )
        )
      )
    );
$$;

-- does the current user have access to this doubt?
create or replace function public.doubt_visible_to_user(p_doubt uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select public.doubt_row_visible(d.tenant_id, d.asked_by, d.course_id, d.batch_id, d.assigned_teacher_id)
    from doubts d
    where d.id = p_doubt
  ), false);
$$;

-- keep `updated_at` fresh
create or replace function public.doubts_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists trg_doubts_touch on doubts;
create trigger trg_doubts_touch before update on doubts
  for each row execute function public.doubts_touch_updated_at();

-- keep the legacy `resolved` boolean + resolved_at in sync with `status`
create or replace function public.doubts_sync_resolved()
returns trigger language plpgsql as $$
begin
  if new.status = 'resolved' then
    new.resolved := true;
    if new.resolved_at is null then new.resolved_at := now(); end if;
  else
    new.resolved := false;
    new.resolved_at := null;
  end if;
  return new;
end $$;

drop trigger if exists trg_doubts_sync_resolved on doubts;
create trigger trg_doubts_sync_resolved before insert or update on doubts
  for each row execute function public.doubts_sync_resolved();

-- stamp the author role / display name on every reply
create or replace function public.doubt_replies_stamp_author()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_role text;
  v_name text;
begin
  if new.author_role is null then
    select m.role::text into v_role
    from memberships m
    where m.user_id = new.author_id
      and m.tenant_id = new.tenant_id
      and m.is_active
    order by case m.role::text
      when 'owner' then 1 when 'admin' then 2 when 'staff' then 3
      when 'teacher' then 4 when 'instructor' then 5 else 6 end
    limit 1;
    new.author_role := coalesce(v_role, 'student');
  end if;

  if new.author_name is null then
    select p.full_name into v_name from profiles p where p.id = new.author_id;
    new.author_name := coalesce(v_name, 'Member');
  end if;

  return new;
end $$;

drop trigger if exists trg_doubt_replies_stamp on doubt_replies;
create trigger trg_doubt_replies_stamp before insert on doubt_replies
  for each row execute function public.doubt_replies_stamp_author();

-- status transitions driven by the conversation
create or replace function public.doubt_replies_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_asked_by uuid;
begin
  select asked_by into v_asked_by from doubts where id = new.doubt_id;
  if v_asked_by is null then
    return new;
  end if;

  if new.is_internal_note then
    return new; -- internal notes never change the student facing status
  end if;

  if new.author_id = v_asked_by then
    -- student replied again -> back to open
    update doubts set status = 'open' where id = new.doubt_id;
  else
    -- staff answered
    update doubts set status = 'answered' where id = new.doubt_id and status <> 'resolved';
  end if;

  return new;
end $$;

drop trigger if exists trg_doubt_replies_after on doubt_replies;
create trigger trg_doubt_replies_after after insert on doubt_replies
  for each row execute function public.doubt_replies_after_insert();

-- ---------------------------------------------------------------------------
-- 4. Tightened row level security
-- ---------------------------------------------------------------------------
drop policy if exists p_doubts on doubts;
drop policy if exists p_doubt_replies on doubt_replies;
-- interim policies from 20261218000000_security_hardening (replaced below)
drop policy if exists p_doubt_replies_read on doubt_replies;
drop policy if exists p_doubt_replies_insert on doubt_replies;
drop policy if exists p_doubt_replies_update on doubt_replies;
drop policy if exists p_doubt_replies_delete on doubt_replies;
drop policy if exists p_doubt_replies_create on doubt_replies;

-- anybody with a doubt may read it (students only ever see their own,
-- teachers only their assignments, admins their whole institute)
create policy p_doubts_read on doubts for select
  using (public.doubt_visible_to_user(id));

-- only the asker can raise a doubt, inside their own institute
create policy p_doubts_create on doubts for insert
  with check (
    tenant_id in (select public.user_tenant_ids())
    and asked_by = auth.uid()
  );

-- admins manage everything in their institute, teachers only their assignments
create policy p_doubts_update on doubts for update
  using (
    public.doubt_admin_of(tenant_id)
    or (
      public.doubt_teacher_of(tenant_id)
      and (
        assigned_teacher_id = auth.uid()
        or exists (select 1 from courses c where c.id = doubts.course_id and c.seller_id = auth.uid())
        or exists (select 1 from batches b where b.id = doubts.batch_id and b.faculty_id = auth.uid())
        or exists (select 1 from batches b where b.course_id = doubts.course_id and b.faculty_id = auth.uid())
      )
    )
  )
  with check (tenant_id in (select public.user_tenant_ids()));

create policy p_doubts_delete on doubts for delete
  using (public.doubt_admin_of(tenant_id));

-- replies follow the visibility of their parent doubt
create policy p_doubt_replies_read on doubt_replies for select
  using (
    public.doubt_visible_to_user(doubt_id)
    and exists (select 1 from doubts d where d.id = doubt_id and d.tenant_id = doubt_replies.tenant_id)
    and (
      not is_internal_note
      or public.has_tenant_role(tenant_id, array['owner','admin','staff','teacher','instructor']::app_role[])
    )
  );

create policy p_doubt_replies_create on doubt_replies for insert
  with check (
    author_id = auth.uid()
    and tenant_id in (select public.user_tenant_ids())
    and public.doubt_visible_to_user(doubt_id)
    and exists (select 1 from doubts d where d.id = doubt_id and d.tenant_id = doubt_replies.tenant_id)
    and (
      not is_internal_note
      or public.has_tenant_role(tenant_id, array['owner','admin','staff','teacher','instructor']::app_role[])
    )
  );

create policy p_doubt_replies_delete on doubt_replies for delete
  using (author_id = auth.uid() or public.doubt_admin_of(tenant_id));

-- ---------------------------------------------------------------------------
-- 5. Storage bucket for doubt attachments
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'doubt-attachments',
  'doubt-attachments',
  false,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "doubt attachments read" on storage.objects;
drop policy if exists "doubt attachments upload" on storage.objects;
drop policy if exists "doubt attachments delete" on storage.objects;

create policy "doubt attachments read" on storage.objects for select to authenticated
  using (
    bucket_id = 'doubt-attachments'
    and public.doubt_visible_to_user(((storage.foldername(name))[2])::uuid)
  );

create policy "doubt attachments upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'doubt-attachments'
    and exists (
      select 1 from doubts d
      where d.id::text = (storage.foldername(name))[2]
        and d.tenant_id::text = (storage.foldername(name))[1]
        and public.doubt_visible_to_user(d.id)
    )
  );

create policy "doubt attachments delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'doubt-attachments'
    and public.doubt_visible_to_user(((storage.foldername(name))[2])::uuid)
  );

-- ---------------------------------------------------------------------------
-- 6. Notification helper
--    notifyDoubtEvent('new_doubt' | 'staff_reply' | 'student_reply' | 'resolved', doubtId)
--    Creates in-app notification rows only. Swap in email/webpush later by
--    extending this function - the app side never changes.
-- ---------------------------------------------------------------------------
create or replace function public.notify_doubt_event(p_type text, p_doubt_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  d doubts;
  v_title text;
  v_body text;
  v_student_link text;
  v_staff_link text;
  r record;
begin
  select * into d from doubts where id = p_doubt_id;
  if d.id is null then
    return;
  end if;

  v_student_link := '/learn/doubt?d=' || d.id::text;
  v_staff_link := '/console/doubts/' || d.id::text;

  if p_type = 'new_doubt' then
    v_title := 'New doubt raised';
    v_body := left(d.body, 160);
    for r in
      select m.user_id
      from memberships m
      where m.tenant_id = d.tenant_id
        and m.is_active
        and m.role::text in ('owner', 'admin', 'staff')
        and m.user_id <> d.asked_by
    loop
      insert into notifications (tenant_id, user_id, title, body, deep_link)
      values (d.tenant_id, r.user_id, v_title, v_body, v_staff_link);
    end loop;

  elsif p_type = 'staff_reply' then
    v_title := 'Your doubt has an answer';
    v_body := left(d.body, 160);
    insert into notifications (tenant_id, user_id, title, body, deep_link)
    values (d.tenant_id, d.asked_by, v_title, v_body, v_student_link);

  elsif p_type = 'student_reply' then
    v_title := 'A student replied to a doubt';
    v_body := left(d.body, 160);
    if d.assigned_teacher_id is not null then
      insert into notifications (tenant_id, user_id, title, body, deep_link)
      values (d.tenant_id, d.assigned_teacher_id, v_title, v_body, v_staff_link);
    end if;
    for r in
      select m.user_id
      from memberships m
      where m.tenant_id = d.tenant_id
        and m.is_active
        and m.role::text in ('owner', 'admin', 'staff')
        and m.user_id <> d.asked_by
    loop
      insert into notifications (tenant_id, user_id, title, body, deep_link)
      values (d.tenant_id, r.user_id, v_title, v_body, v_staff_link);
    end loop;

  elsif p_type = 'resolved' then
    v_title := 'Your doubt was resolved';
    v_body := left(d.body, 160);
    insert into notifications (tenant_id, user_id, title, body, deep_link)
    values (d.tenant_id, d.asked_by, v_title, v_body, v_student_link);
    if d.assigned_teacher_id is not null then
      insert into notifications (tenant_id, user_id, title, body, deep_link)
      values (d.tenant_id, d.assigned_teacher_id, v_title, v_body, v_staff_link);
    end if;
  end if;
end $$;

grant execute on function public.notify_doubt_event(text, uuid) to authenticated;
