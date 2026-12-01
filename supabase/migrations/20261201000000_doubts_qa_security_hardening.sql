-- ============================================================================
-- Doubts / Q&A system — security hardening
--
-- Follow-up to `20261130000000_doubts_qa_system.sql`. Nothing in that file is
-- edited; this migration hardens the pieces a client could otherwise abuse:
--
--   1. `notify_doubt_event` may only be used for events the caller is actually
--      allowed to raise (no more spoofing notifications for other people).
--   2. Reply author metadata (role / display name / author id) is always
--      derived server side, never accepted from the client.
--   3. `doubts` rows are immutable for tenant / asker / course, and only
--      institute admins can (re)assign a doubt to a teacher.
--   4. A non-staff insert can never come in as "answered" / "resolved" and
--      can never pre-assign a teacher.
--   5. Storage policies validate the doubt id in the object path before it is
--      cast to uuid (a malformed path no longer raises a cast error).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Safe path -> doubt id helper for the storage policies
-- ---------------------------------------------------------------------------
create or replace function public.doubt_id_from_path(p_name text)
returns uuid
language plpgsql immutable set search_path = public as $$
declare
  parts text[];
begin
  parts := storage.foldername(p_name);
  if parts is null or array_length(parts, 1) < 2 then
    return null;
  end if;
  -- only a well formed uuid may be cast
  if parts[2] !~ '^[0-9a-f-]{36}$' then
    return null;
  end if;
  return parts[2]::uuid;
exception
  when others then
    return null;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Reply author metadata is always server derived
-- ---------------------------------------------------------------------------
create or replace function public.doubt_replies_stamp_author()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_role text;
  v_name text;
  v_uid uuid;
begin
  v_uid := auth.uid();

  -- the author is always the authenticated caller
  if v_uid is not null then
    new.author_id := v_uid;
  end if;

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

  select p.full_name into v_name from profiles p where p.id = new.author_id;
  new.author_name := coalesce(v_name, 'Member');

  return new;
end $$;

drop trigger if exists trg_doubt_replies_stamp on doubt_replies;
create trigger trg_doubt_replies_stamp before insert on doubt_replies
  for each row execute function public.doubt_replies_stamp_author();

-- ---------------------------------------------------------------------------
-- 3. doubts: immutable ownership columns + guarded assignment
-- ---------------------------------------------------------------------------
create or replace function public.doubts_guard_update()
returns trigger language plpgsql as $$
begin
  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'doubt tenant cannot be changed' using errcode = '42501';
  end if;

  if new.asked_by is distinct from old.asked_by then
    raise exception 'doubt asker cannot be changed' using errcode = '42501';
  end if;

  if new.course_id is distinct from old.course_id then
    raise exception 'doubt course cannot be changed' using errcode = '42501';
  end if;

  if new.assigned_teacher_id is distinct from old.assigned_teacher_id
     and not public.has_tenant_role(old.tenant_id, array['owner','admin','staff']::app_role[]) then
    raise exception 'only institute admins can assign doubts' using errcode = '42501';
  end if;

  return new;
end $$;

drop trigger if exists trg_doubts_guard_update on doubts;
create trigger trg_doubts_guard_update before update on doubts
  for each row execute function public.doubts_guard_update();

-- ---------------------------------------------------------------------------
-- 4. doubts: a non-staff insert always starts as an open, unassigned doubt
-- ---------------------------------------------------------------------------
create or replace function public.doubts_guard_insert()
returns trigger language plpgsql as $$
begin
  if not public.is_tenant_staff(new.tenant_id) then
    new.status := 'open';
    new.assigned_teacher_id := null;
    new.resolved_at := null;
  end if;
  return new;
end $$;

drop trigger if exists trg_doubts_guard_insert on doubts;
create trigger trg_doubts_guard_insert before insert on doubts
  for each row execute function public.doubts_guard_insert();

-- ---------------------------------------------------------------------------
-- 5. Notification RPC — the caller can only raise events they are entitled to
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
  v_is_staff boolean;
  r record;
begin
  -- the caller must be able to see the doubt at all
  if not public.doubt_visible_to_user(p_doubt_id) then
    return;
  end if;

  select * into d from doubts where id = p_doubt_id;
  if d.id is null then
    return;
  end if;

  v_is_staff := public.has_tenant_role(d.tenant_id, array['owner','admin','staff','teacher','instructor']::app_role[]);

  -- only staff may raise staff events, only the asker may raise student events
  if p_type in ('staff_reply', 'resolved') then
    if not v_is_staff then
      return;
    end if;
  elsif p_type = 'student_reply' then
    if d.asked_by is distinct from auth.uid() then
      return;
    end if;
  elsif p_type = 'new_doubt' then
    if d.asked_by is distinct from auth.uid() and not public.doubt_admin_of(d.tenant_id) then
      return;
    end if;
  else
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

-- ---------------------------------------------------------------------------
-- 6. Storage policies — validate the path before casting
-- ---------------------------------------------------------------------------
drop policy if exists "doubt attachments read" on storage.objects;
drop policy if exists "doubt attachments upload" on storage.objects;
drop policy if exists "doubt attachments delete" on storage.objects;

create policy "doubt attachments read" on storage.objects for select to authenticated
  using (
    bucket_id = 'doubt-attachments'
    and public.doubt_visible_to_user(public.doubt_id_from_path(name))
  );

create policy "doubt attachments upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'doubt-attachments'
    and exists (
      select 1 from doubts d
      where d.id = public.doubt_id_from_path(name)
        and d.tenant_id::text = (storage.foldername(name))[1]
        and public.doubt_visible_to_user(d.id)
    )
  );

create policy "doubt attachments delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'doubt-attachments'
    and public.doubt_visible_to_user(public.doubt_id_from_path(name))
  );
