-- ============================================================================
-- Test engine: secure attempts, server-side timer and scoring, ranks, series
--
-- Students never read questions, answer keys, attempts or scores directly.
-- Everything a student does goes through the functions below, which check who
-- they are, whether the test is open to them, and whether results are out.
--
-- Answer formats
--   mcq_single / true_false : correct = [i]        response = [i]
--   mcq_multi               : correct = [i, j]     response = [i, j]
--   numeric                 : correct = {"value": 2.5, "tolerance": 0.1}
--                             response = 2.5
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Schema
-- ---------------------------------------------------------------------------
create table if not exists public.test_series (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  title text not null,
  description text,
  created_at timestamptz not null default now()
);
create index if not exists idx_test_series_tenant on public.test_series (tenant_id);
alter table public.test_series enable row level security;

alter table public.tests
  add column if not exists series_id uuid references public.test_series(id) on delete set null;
create index if not exists idx_tests_tenant_status on public.tests (tenant_id, status);
create index if not exists idx_tests_series on public.tests (series_id) where series_id is not null;

alter table public.attempts
  add column if not exists attempt_no integer not null default 1,
  add column if not exists deadline_at timestamptz;
create unique index if not exists attempts_one_per_number on public.attempts (test_id, user_id, attempt_no);
create unique index if not exists attempts_one_open on public.attempts (test_id, user_id) where status = 'in_progress';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'tests_limits_check') then
    alter table public.tests add constraint tests_limits_check
      check (total_minutes between 1 and 600 and max_attempts between 1 and 20
             and (opens_at is null or closes_at is null or closes_at > opens_at));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'questions_marks_check') then
    alter table public.questions add constraint questions_marks_check
      check (marks > 0 and negative_marks >= 0);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Helpers
-- ---------------------------------------------------------------------------

-- Row based, so the policy on `tests` can use it without re-reading `tests`.
create or replace function public.test_open_to_me(
  p_tenant uuid, p_course uuid, p_batch uuid, p_status content_status
) returns boolean
language sql stable security definer set search_path = public as $$
  select p_status = 'published'
    and public.has_tenant_role(p_tenant, array['student']::app_role[])
    and (
      (p_batch is null and p_course is null)
      or exists (
        select 1 from enrollments e
        where e.user_id = auth.uid() and e.tenant_id = p_tenant and e.status = 'active'
          and (e.expires_at is null or e.expires_at > now())
          and case when p_batch is not null then e.batch_id = p_batch else e.course_id = p_course end
      )
    );
$$;

-- Ranks and answers come out once the test has closed, or at once when it
-- has no closing time.
create or replace function public.test_results_out(p_closes timestamptz)
returns boolean language sql stable set search_path = public as $$
  select p_closes is null or p_closes <= now();
$$;

-- Is this question complete enough to be scored by the server?
create or replace function public.question_ready(p_kind question_type, p_options jsonb, p_correct jsonb)
returns boolean language plpgsql immutable set search_path = public as $$
declare n int; c int;
begin
  if p_kind = 'numeric' then
    return coalesce(jsonb_typeof(p_correct) = 'object' and jsonb_typeof(p_correct -> 'value') = 'number'
      and (p_correct -> 'tolerance' is null
           or (jsonb_typeof(p_correct -> 'tolerance') = 'number' and (p_correct ->> 'tolerance')::numeric >= 0)), false);
  end if;
  if p_kind not in ('mcq_single', 'mcq_multi', 'true_false') then return false; end if;
  if jsonb_typeof(p_options) is distinct from 'array' or jsonb_typeof(p_correct) is distinct from 'array' then return false; end if;
  n := jsonb_array_length(p_options);
  c := jsonb_array_length(p_correct);
  if n < 2 or c < 1 or (p_kind <> 'mcq_multi' and c <> 1) then return false; end if;
  if exists (select 1 from jsonb_array_elements(p_options) o
             where jsonb_typeof(o) <> 'string' or btrim(o #>> '{}') = '') then return false; end if;
  return not exists (
    select 1 from jsonb_array_elements(p_correct) x
    where jsonb_typeof(x) <> 'number' or (x #>> '{}') !~ '^[0-9]{1,3}$' or (x #>> '{}')::int >= n
  ) and c = (select count(distinct x) from jsonb_array_elements(p_correct) x);
end $$;

-- Marks for one answer. NULL means not attempted.
create or replace function public.grade_response(
  p_kind question_type, p_correct jsonb, p_response jsonb, p_marks numeric, p_negative numeric
) returns numeric language plpgsql immutable set search_path = public as $$
declare ok boolean;
begin
  if p_response is null or jsonb_typeof(p_response) = 'null' or p_response = '[]'::jsonb then return null; end if;
  if p_kind = 'numeric' then
    ok := abs((p_response #>> '{}')::numeric - (p_correct ->> 'value')::numeric)
          <= coalesce((p_correct ->> 'tolerance')::numeric, 0);
  else
    ok := p_response @> p_correct and p_correct @> p_response;
  end if;
  return case when ok then p_marks else -p_negative end;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Guards on staff edits
-- ---------------------------------------------------------------------------

-- Everything a test points at must belong to the same institute, and a test
-- can only be published when every question can be scored.
create or replace function public.tests_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.tenant_id <> old.tenant_id then
    raise exception 'A test cannot move to another institute.' using errcode = '42501';
  end if;
  if (new.course_id is not null and not exists (select 1 from courses where id = new.course_id and tenant_id = new.tenant_id))
     or (new.batch_id is not null and not exists (select 1 from batches where id = new.batch_id and tenant_id = new.tenant_id))
     or (new.series_id is not null and not exists (select 1 from test_series where id = new.series_id and tenant_id = new.tenant_id)) then
    raise exception 'The course, batch or series belongs to another institute.' using errcode = '42501';
  end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    if not exists (select 1 from test_questions where test_id = new.id) then
      raise exception 'Add at least one question before publishing.' using errcode = 'P0001';
    end if;
    if exists (select 1 from test_questions tq join questions q on q.id = tq.question_id
               where tq.test_id = new.id and not question_ready(q.kind, q.options, q.correct)) then
      raise exception 'Some questions are missing options or a correct answer.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_tests_guard on public.tests;
create trigger trg_tests_guard before insert or update on public.tests
  for each row execute function public.tests_guard();

-- The question list is frozen once someone has started the test.
create or replace function public.test_questions_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_test uuid := case when tg_op = 'DELETE' then old.test_id else new.test_id end; t tests; q questions;
begin
  select * into t from tests where id = v_test;
  if t.id is null then return coalesce(new, old); end if; -- the test itself is being deleted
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
drop trigger if exists trg_test_questions_guard on public.test_questions;
create trigger trg_test_questions_guard before insert or update or delete on public.test_questions
  for each row execute function public.test_questions_guard();

create or replace function public.test_sections_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from tests where id = new.test_id and tenant_id = new.tenant_id) then
    raise exception 'The section does not belong to this test.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists trg_test_sections_guard on public.test_sections;
create trigger trg_test_sections_guard before insert or update on public.test_sections
  for each row execute function public.test_sections_guard();

create or replace function public.questions_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.tenant_id <> old.tenant_id then
    raise exception 'A question cannot move to another institute.' using errcode = '42501';
  end if;
  if (new.kind <> old.kind or new.options is distinct from old.options)
     and exists (select 1 from test_questions tq join attempts a on a.test_id = tq.test_id where tq.question_id = new.id) then
    raise exception 'Students have already seen this question, so its type and options are locked. You can still fix the correct answer.' using errcode = 'P0001';
  end if;
  if not question_ready(new.kind, new.options, new.correct)
     and exists (select 1 from test_questions tq join tests t on t.id = tq.test_id
                 where tq.question_id = new.id and t.status = 'published') then
    raise exception 'This question is in a published test, so it needs options and a correct answer.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists trg_questions_guard on public.questions;
create trigger trg_questions_guard before update on public.questions
  for each row execute function public.questions_guard();

-- ---------------------------------------------------------------------------
-- 4. Scoring
-- ---------------------------------------------------------------------------
create or replace function public._grade_attempt(p_attempt uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_test uuid;
begin
  select test_id into v_test from attempts where id = p_attempt;

  update attempt_answers aa
  set marks_awarded = g.awarded, is_correct = case when g.awarded is null then null else g.awarded > 0 end
  from (
    select x.id, grade_response(q.kind, q.correct, x.response, coalesce(tq.marks_override, q.marks), q.negative_marks) as awarded
    from attempt_answers x
    join test_questions tq on tq.test_id = v_test and tq.question_id = x.question_id
    join questions q on q.id = x.question_id
    where x.attempt_id = p_attempt
  ) g
  where aa.id = g.id;

  update attempts a set
    score = coalesce((select sum(marks_awarded) from attempt_answers where attempt_id = p_attempt), 0),
    max_score = (select sum(coalesce(tq.marks_override, q.marks))
                 from test_questions tq join questions q on q.id = tq.question_id where tq.test_id = v_test)
  where a.id = p_attempt;
end $$;

-- Closes an open attempt exactly once.
create or replace function public._finish_attempt(p_attempt uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a attempts;
begin
  select * into a from attempts where id = p_attempt for update;
  if a.id is null or a.status <> 'in_progress' then return; end if;
  update attempts set
    status = (case when now() >= a.deadline_at then 'auto_submitted' else 'submitted' end)::attempt_status,
    submitted_at = least(now(), a.deadline_at),
    time_spent_sec = greatest(0, extract(epoch from least(now(), a.deadline_at) - a.started_at))::int
  where id = p_attempt;
  perform _grade_attempt(p_attempt);
end $$;

-- Closes attempts whose time ran out while the student was away.
create or replace function public._finish_expired(p_test uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  -- The extra seconds leave room for the last answers to arrive.
  for r in select id from attempts
           where test_id = p_test and status = 'in_progress' and deadline_at < now() - interval '10 seconds' loop
    perform _finish_attempt(r.id);
  end loop;
end $$;

-- Fixing a wrong answer key or marks re-scores everyone who has finished.
create or replace function public.questions_regrade()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select a.id from attempts a join test_questions tq on tq.test_id = a.test_id
           where tq.question_id = new.id and a.status <> 'in_progress' loop
    perform _grade_attempt(r.id);
  end loop;
  return null;
end $$;
drop trigger if exists trg_questions_regrade on public.questions;
create trigger trg_questions_regrade after update on public.questions
  for each row when (old.correct is distinct from new.correct or old.marks <> new.marks or old.negative_marks <> new.negative_marks)
  execute function public.questions_regrade();

-- ---------------------------------------------------------------------------
-- 5. Taking a test
-- ---------------------------------------------------------------------------
create or replace function public.start_test(p_test uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t tests; a attempts; v_used int;
begin
  select * into t from tests where id = p_test;
  if t.id is null or not test_open_to_me(t.tenant_id, t.course_id, t.batch_id, t.status) then
    raise exception 'This test is not available to you.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_test::text || auth.uid()::text, 0));

  select * into a from attempts where test_id = p_test and user_id = auth.uid() and status = 'in_progress';
  if a.id is not null and a.deadline_at <= now() then
    perform _finish_attempt(a.id);
    a := null;
  end if;

  if a.id is null then
    if t.opens_at is not null and t.opens_at > now() then
      raise exception 'This test has not opened yet.' using errcode = 'P0001';
    end if;
    if t.closes_at is not null and t.closes_at <= now() then
      raise exception 'This test has closed.' using errcode = 'P0001';
    end if;
    select coalesce(max(attempt_no), 0) into v_used from attempts where test_id = p_test and user_id = auth.uid();
    if v_used >= t.max_attempts then
      raise exception 'You have used all your attempts for this test.' using errcode = 'P0001';
    end if;
    insert into attempts (tenant_id, test_id, user_id, attempt_no, deadline_at)
    values (t.tenant_id, t.id, auth.uid(), v_used + 1,
            least(now() + make_interval(mins => t.total_minutes), t.closes_at))
    returning * into a;
  end if;

  return jsonb_build_object(
    'attempt_id', a.id,
    'title', t.title,
    'instructions', t.instructions,
    'seconds_left', greatest(0, extract(epoch from a.deadline_at - now()))::int,
    'questions', (
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'body', q.body, 'kind', q.kind, 'options', q.options,
        'marks', coalesce(tq.marks_override, q.marks), 'negative_marks', q.negative_marks,
        'section', s.title, 'response', aa.response, 'marked', coalesce(aa.marked_for_review, false),
        'seq', coalesce(aa.client_seq, 0)
      ) order by s.position nulls first, s.id, case when t.shuffle then md5(a.id::text || q.id::text) end, tq.position, tq.id)
      from test_questions tq
      join questions q on q.id = tq.question_id
      left join test_sections s on s.id = tq.section_id
      left join attempt_answers aa on aa.attempt_id = a.id and aa.question_id = q.id
      where tq.test_id = t.id)
  );
end $$;

-- p_seq only ever goes up, so a slow old save cannot overwrite a newer one.
create or replace function public.save_answer(
  p_attempt uuid, p_question uuid, p_response jsonb, p_marked boolean, p_seq bigint
) returns void language plpgsql security definer set search_path = public as $$
declare a attempts; q questions; r jsonb := nullif(p_response, 'null'::jsonb);
begin
  select * into a from attempts where id = p_attempt and user_id = auth.uid() for share;
  if a.id is null then raise exception 'Attempt not found.' using errcode = '42501'; end if;
  if a.status <> 'in_progress' or now() > a.deadline_at + interval '10 seconds' then
    raise exception 'This attempt is closed.' using errcode = 'P0002';
  end if;
  select qq.* into q from test_questions tq join questions qq on qq.id = tq.question_id
  where tq.test_id = a.test_id and tq.question_id = p_question;
  if q.id is null then raise exception 'Question not in this test.' using errcode = '42501'; end if;

  if r is not null then
    if q.kind = 'numeric' then
      if jsonb_typeof(r) <> 'number' then raise exception 'Invalid answer.' using errcode = '22023'; end if;
    else
      if jsonb_typeof(r) <> 'array' then raise exception 'Invalid answer.' using errcode = '22023'; end if;
      if jsonb_array_length(r) > (case when q.kind = 'mcq_multi' then jsonb_array_length(q.options) else 1 end)
         or exists (select 1 from jsonb_array_elements(r) x
                    where jsonb_typeof(x) <> 'number' or (x #>> '{}') !~ '^[0-9]{1,3}$'
                       or (x #>> '{}')::int >= jsonb_array_length(q.options)) then
        raise exception 'Invalid answer.' using errcode = '22023';
      end if;
    end if;
  end if;

  insert into attempt_answers (tenant_id, attempt_id, question_id, response, marked_for_review, client_seq)
  values (a.tenant_id, a.id, p_question, r, coalesce(p_marked, false), p_seq)
  on conflict (attempt_id, question_id) do update
    set response = excluded.response, marked_for_review = excluded.marked_for_review,
        client_seq = excluded.client_seq, updated_at = now()
    where attempt_answers.client_seq < excluded.client_seq;
end $$;

create or replace function public.submit_test(p_attempt uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from attempts where id = p_attempt and user_id = auth.uid()) then
    raise exception 'Attempt not found.' using errcode = '42501';
  end if;
  perform _finish_attempt(p_attempt);
end $$;

-- ---------------------------------------------------------------------------
-- 6. Results
-- ---------------------------------------------------------------------------

-- First attempts only. Equal scores share a rank. Percentile is the share of
-- test takers who scored the same or less.
create or replace function public._test_ranks(p_test uuid)
returns table (attempt_id uuid, user_id uuid, score numeric, max_score numeric, time_spent_sec int, rnk bigint, pct numeric, takers bigint)
language sql stable security definer set search_path = public as $$
  select a.id, a.user_id, a.score, a.max_score, a.time_spent_sec,
         rank() over (order by a.score desc),
         round((100 * cume_dist() over (order by a.score))::numeric, 2),
         count(*) over ()
  from attempts a
  where a.test_id = p_test and a.attempt_no = 1 and a.status <> 'in_progress';
$$;

create or replace function public.my_tests(p_tenant uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select a.test_id from attempts a
           where a.user_id = auth.uid() and a.tenant_id = p_tenant and a.status = 'in_progress' and a.deadline_at < now() - interval '10 seconds' loop
    perform _finish_expired(r.test_id);
  end loop;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', t.id, 'title', t.title, 'instructions', t.instructions, 'minutes', t.total_minutes,
      'opens_at', t.opens_at, 'closes_at', t.closes_at, 'max_attempts', t.max_attempts,
      'series_id', t.series_id, 'series_title', ts.title, 'course_title', c.title,
      'questions', x.n, 'max_score', x.total,
      'can_take', test_open_to_me(t.tenant_id, t.course_id, t.batch_id, t.status),
      'results_out', test_results_out(t.closes_at),
      'attempts', coalesce(m.list, '[]'::jsonb)
    ) order by coalesce(t.opens_at, t.created_at) desc)
    from tests t
    left join test_series ts on ts.id = t.series_id
    left join courses c on c.id = t.course_id
    cross join lateral (
      select count(*) n, sum(coalesce(tq.marks_override, q.marks)) total
      from test_questions tq join questions q on q.id = tq.question_id where tq.test_id = t.id) x
    left join lateral (
      select jsonb_agg(jsonb_build_object('id', a.id, 'no', a.attempt_no, 'status', a.status, 'submitted_at', a.submitted_at,
               'score', case when a.status <> 'in_progress' and test_results_out(t.closes_at) then a.score end) order by a.attempt_no) list
      from attempts a where a.test_id = t.id and a.user_id = auth.uid()) m on true
    where t.tenant_id = p_tenant
      and (test_open_to_me(t.tenant_id, t.course_id, t.batch_id, t.status) or m.list is not null)
  ), '[]'::jsonb);
end $$;

create or replace function public.test_result(p_attempt uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a attempts; t tests; k record; v_staff boolean;
begin
  select * into a from attempts where id = p_attempt;
  v_staff := a.id is not null and (is_tenant_staff(a.tenant_id) or is_super_admin());
  if a.id is null or not (a.user_id = auth.uid() or v_staff) then
    raise exception 'Result not found.' using errcode = '42501';
  end if;
  select * into t from tests where id = a.test_id;
  perform _finish_expired(t.id);
  select * into a from attempts where id = p_attempt;

  if a.status = 'in_progress' then
    return jsonb_build_object('state', 'in_progress', 'test_id', t.id, 'title', t.title);
  end if;
  if not v_staff and not test_results_out(t.closes_at) then
    return jsonb_build_object('state', 'waiting', 'test_id', t.id, 'title', t.title, 'results_at', t.closes_at);
  end if;

  select * into k from _test_ranks(t.id) z where z.attempt_id = a.id;
  return jsonb_build_object(
    'state', 'ready', 'test_id', t.id, 'title', t.title, 'attempt_no', a.attempt_no,
    'score', a.score, 'max_score', a.max_score, 'time_spent_sec', a.time_spent_sec,
    'submitted_at', a.submitted_at, 'auto_submitted', a.status = 'auto_submitted',
    'rank', k.rnk, 'percentile', k.pct,
    'takers', (select count(*) from attempts where test_id = t.id and attempt_no = 1 and status <> 'in_progress'),
    'student', case when v_staff then (select full_name from profiles where id = a.user_id) end,
    'review', (
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'body', q.body, 'kind', q.kind, 'options', q.options, 'correct', q.correct,
        'explanation', q.explanation, 'solution_video_url', q.solution_video_url, 'section', s.title,
        'marks', coalesce(tq.marks_override, q.marks), 'response', aa.response,
        'awarded', aa.marks_awarded, 'is_correct', aa.is_correct
      ) order by s.position nulls first, s.id, tq.position, tq.id)
      from test_questions tq join questions q on q.id = tq.question_id
      left join test_sections s on s.id = tq.section_id
      left join attempt_answers aa on aa.attempt_id = a.id and aa.question_id = q.id
      where tq.test_id = t.id)
  );
end $$;

-- Students get the top 10 and their own row. Staff get everyone.
create or replace function public.test_leaderboard(p_test uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t tests; v_staff boolean;
begin
  select * into t from tests where id = p_test;
  v_staff := t.id is not null and (is_tenant_staff(t.tenant_id) or is_super_admin());
  if t.id is null or not (v_staff or exists (
       select 1 from attempts where test_id = p_test and user_id = auth.uid() and status <> 'in_progress')) then
    raise exception 'Leaderboard not available.' using errcode = '42501';
  end if;
  if not v_staff and not test_results_out(t.closes_at) then
    return jsonb_build_object('ready', false, 'results_at', t.closes_at);
  end if;
  perform _finish_expired(p_test);
  return jsonb_build_object('ready', true, 'title', t.title,
    'takers', (select count(*) from _test_ranks(p_test)),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'rank', z.rnk, 'name', coalesce(nullif(btrim(p.full_name), ''), 'Student'), 'score', z.score, 'max_score', z.max_score,
        'percentile', z.pct, 'time_spent_sec', z.time_spent_sec, 'me', z.user_id = auth.uid(),
        'attempt_id', case when v_staff then z.attempt_id end, 'email', case when v_staff then p.email end
      ) order by z.rnk, z.time_spent_sec, z.attempt_id)
      from (select r.*, row_number() over (order by r.rnk, r.time_spent_sec, r.attempt_id) rn from _test_ranks(p_test) r) z
      left join profiles p on p.id = z.user_id
      where v_staff or z.rn <= 10 or z.user_id = auth.uid()), '[]'::jsonb));
end $$;

-- Total of first attempts across the series' tests whose results are out.
-- A test the student skipped counts as zero.
create or replace function public.series_leaderboard(p_series uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s test_series; v_staff boolean; r record; v_rows jsonb;
begin
  select * into s from test_series where id = p_series;
  v_staff := s.id is not null and (is_tenant_staff(s.tenant_id) or is_super_admin());
  if s.id is null or not (v_staff or exists (
       select 1 from attempts a join tests t on t.id = a.test_id
       where t.series_id = p_series and a.user_id = auth.uid() and a.status <> 'in_progress')) then
    raise exception 'Leaderboard not available.' using errcode = '42501';
  end if;
  for r in select id from tests where series_id = p_series loop perform _finish_expired(r.id); end loop;

  with counted as (
    select t.id from tests t where t.series_id = p_series and t.status <> 'draft' and test_results_out(t.closes_at)
  ), totals as (
    select a.user_id, sum(a.score) score, count(*) taken
    from attempts a join counted c on c.id = a.test_id
    where a.attempt_no = 1 and a.status <> 'in_progress' group by a.user_id
  ), ranked as (
    select x.*, rank() over (order by score desc) rnk, row_number() over (order by score desc, taken, user_id) rn from totals x
  )
  select jsonb_agg(jsonb_build_object('rank', z.rnk, 'name', coalesce(nullif(btrim(p.full_name), ''), 'Student'),
           'score', z.score, 'taken', z.taken, 'me', z.user_id = auth.uid(),
           'email', case when v_staff then p.email end) order by z.rn)
  into v_rows
  from ranked z left join profiles p on p.id = z.user_id
  where v_staff or z.rn <= 10 or z.user_id = auth.uid();

  return jsonb_build_object('title', s.title,
    'tests', (select count(*) from tests t where t.series_id = p_series and t.status <> 'draft' and test_results_out(t.closes_at)),
    'max_score', (select sum(coalesce(tq.marks_override, q.marks)) from tests t join test_questions tq on tq.test_id = t.id
                  join questions q on q.id = tq.question_id
                  where t.series_id = p_series and t.status <> 'draft' and test_results_out(t.closes_at)),
    'takers', (select count(distinct a.user_id) from attempts a join tests t on t.id = a.test_id
               where t.series_id = p_series and t.status <> 'draft' and test_results_out(t.closes_at)
                 and a.attempt_no = 1 and a.status <> 'in_progress'),
    'rows', coalesce(v_rows, '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------------
-- 7. Row level security
-- ---------------------------------------------------------------------------
drop policy if exists p_questions_read on public.questions;            -- exposed the answer key
drop policy if exists p_test_questions_read on public.test_questions;
drop policy if exists p_test_sections_read on public.test_sections;
drop policy if exists p_tests_read on public.tests;                    -- exposed drafts
create policy p_tests_read on public.tests for select to authenticated
  using (is_super_admin() or is_tenant_staff(tenant_id) or test_open_to_me(tenant_id, course_id, batch_id, status));

drop policy if exists p_attempts_mod on public.attempts;
drop policy if exists p_attempts_own on public.attempts;
drop policy if exists p_attempts_staff_read on public.attempts;
drop policy if exists p_attempts_staff_reset on public.attempts;
create policy p_attempts_staff_read on public.attempts for select to authenticated
  using (is_super_admin() or is_tenant_staff(tenant_id));
create policy p_attempts_staff_reset on public.attempts for delete to authenticated
  using (is_super_admin() or has_tenant_role(tenant_id, array['owner', 'admin', 'staff']::app_role[]));

drop policy if exists p_attempt_answers on public.attempt_answers;
drop policy if exists p_attempt_answers_staff_read on public.attempt_answers;
create policy p_attempt_answers_staff_read on public.attempt_answers for select to authenticated
  using (is_super_admin() or is_tenant_staff(tenant_id));

drop policy if exists p_test_series_read on public.test_series;
drop policy if exists p_test_series_write on public.test_series;
create policy p_test_series_read on public.test_series for select to authenticated
  using (is_super_admin() or tenant_id in (select user_tenant_ids()));
create policy p_test_series_write on public.test_series for all to authenticated
  using (is_super_admin() or is_tenant_staff(tenant_id))
  with check (is_super_admin() or is_tenant_staff(tenant_id));

-- ---------------------------------------------------------------------------
-- 8. Who may call what
-- ---------------------------------------------------------------------------
revoke all on function public._grade_attempt(uuid), public._finish_attempt(uuid), public._finish_expired(uuid), public._test_ranks(uuid),
  public.tests_guard(), public.test_questions_guard(), public.test_sections_guard(), public.questions_guard(), public.questions_regrade()
  from public, anon, authenticated;
revoke all on function public.start_test(uuid), public.save_answer(uuid, uuid, jsonb, boolean, bigint), public.submit_test(uuid),
  public.my_tests(uuid), public.test_result(uuid), public.test_leaderboard(uuid), public.series_leaderboard(uuid),
  public.test_open_to_me(uuid, uuid, uuid, content_status)
  from public, anon;
grant execute on function public.start_test(uuid), public.save_answer(uuid, uuid, jsonb, boolean, bigint), public.submit_test(uuid),
  public.my_tests(uuid), public.test_result(uuid), public.test_leaderboard(uuid), public.series_leaderboard(uuid),
  public.test_open_to_me(uuid, uuid, uuid, content_status)
  to authenticated;
