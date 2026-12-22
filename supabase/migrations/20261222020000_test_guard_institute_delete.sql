-- Deleting an institute must also delete its published and attempted tests.
create or replace function public.test_questions_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_test uuid := case when tg_op = 'DELETE' then old.test_id else new.test_id end; t tests; q questions;
begin
  select * into t from tests where id = v_test;
  -- The test itself, or its whole institute, is being deleted.
  if t.id is null or not exists (select 1 from tenants where id = t.tenant_id) then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' and new.test_id <> old.test_id then
    raise exception 'A question cannot move to another test.' using errcode = '42501';
  end if;
  if exists (select 1 from attempts where test_id = v_test) then
    -- Losing a deleted section only changes grouping, never marks.
    if tg_op = 'UPDATE' and new.question_id = old.question_id and new.marks_override is not distinct from old.marks_override then
      null;
    else
      raise exception 'Students have already started this test, so its questions are locked.' using errcode = 'P0001';
    end if;
  end if;
  if tg_op = 'DELETE' then
    if t.status = 'published' and (select count(*) from test_questions where test_id = v_test) <= 1 then
      raise exception 'A published test needs at least one question.' using errcode = 'P0001';
    end if;
    return old;
  end if;
  select * into q from questions where id = new.question_id;
  if q.tenant_id is distinct from t.tenant_id or new.tenant_id is distinct from t.tenant_id
     or (new.section_id is not null and not exists (select 1 from test_sections where id = new.section_id and test_id = v_test)) then
    raise exception 'The question or section does not belong to this test.' using errcode = '42501';
  end if;
  if new.marks_override is not null and new.marks_override <= 0 then
    raise exception 'Marks must be more than zero.' using errcode = 'P0001';
  end if;
  if t.status = 'published' and not question_ready(q.kind, q.options, q.correct) then
    raise exception 'This question is missing options or a correct answer.' using errcode = 'P0001';
  end if;
  return new;
end $$;
