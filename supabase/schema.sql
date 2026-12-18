-- D-Axis LMS: database schema (structure only, no data)
--
-- Exported from the production Supabase project on 2026-12-18.
-- Run this once on a NEW, empty Supabase project (SQL editor, or `psql`),
-- then run the files in supabase/migrations/ in date order.
--
-- After running it, make your own account the platform owner:
--   insert into public.super_admins (user_id) values ('<your auth user id>');

-- Extensions ------------------------------------------------------------------
create extension if not exists pgcrypto with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;
create extension if not exists vector with schema public;

-- Types and tables --------------------------------------------------------------
create type public.app_role as enum ('owner', 'admin', 'teacher', 'instructor', 'staff', 'org_manager', 'student', 'parent');

create type public.attempt_status as enum ('in_progress', 'submitted', 'auto_submitted', 'graded');

create type public.booking_status as enum ('pending_payment', 'confirmed', 'completed', 'cancelled', 'no_show', 'rescheduled');

create type public.content_status as enum ('draft', 'published', 'archived');

create type public.enrol_status as enum ('active', 'paused', 'completed', 'cancelled');

create type public.live_provider as enum ('zoom', 'google_meet', 'youtube_live', 'other');

create type public.order_status as enum ('pending', 'paid', 'partially_refunded', 'refunded', 'failed', 'cancelled');

create type public.pay_status as enum ('created', 'authorized', 'captured', 'failed', 'refunded');

create type public.question_type as enum ('mcq_single', 'mcq_multi', 'numeric', 'true_false', 'fill_blank', 'match', 'subjective');

create type public.tenant_pack as enum ('exam_prep', 'language', 'creator', 'healthcare', 'corporate');

create type public.tenant_status as enum ('trial', 'active', 'past_due', 'suspended', 'cancelled');

create type public.tenant_tier as enum ('trial', 'creator', 'starter', 'growth', 'pro', 'dedicated');

create type public.ticket_status as enum ('open', 'in_progress', 'waiting_on_learner', 'resolved', 'closed');

create table public.ai_usage (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  user_id uuid,
  feature text not null,
  provider text,
  model text,
  input_tokens integer default 0,
  output_tokens integer default 0,
  credits_used integer default 1 not null,
  created_at timestamp with time zone default now() not null
);

create table public.announcements (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  batch_id uuid,
  title text not null,
  body text not null,
  attachments jsonb,
  created_by uuid,
  created_at timestamp with time zone default now() not null
);

create table public.attempt_answers (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  attempt_id uuid not null,
  question_id uuid not null,
  response jsonb,
  is_correct boolean,
  marks_awarded numeric(6,2),
  marked_for_review boolean default false not null,
  time_spent_sec integer default 0,
  client_seq bigint default 0 not null,
  updated_at timestamp with time zone default now() not null
);

create table public.attempts (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  test_id uuid not null,
  user_id uuid not null,
  status attempt_status default 'in_progress'::attempt_status not null,
  started_at timestamp with time zone default now() not null,
  submitted_at timestamp with time zone,
  score numeric(8,2),
  max_score numeric(8,2),
  percentile numeric(5,2),
  rank integer,
  time_spent_sec integer,
  tab_switches integer default 0 not null
);

create table public.attendance (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  live_session_id uuid,
  user_id uuid not null,
  joined_at timestamp with time zone,
  left_at timestamp with time zone,
  minutes integer default 0,
  marked_manually boolean default false not null
);

create table public.attendance_records (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  student_id uuid not null,
  course_id uuid,
  date date not null,
  status text default 'present'::text not null,
  note text,
  marked_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.audit_log (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid,
  actor_id uuid,
  action text not null,
  entity text,
  entity_id uuid,
  diff jsonb,
  ip inet,
  created_at timestamp with time zone default now() not null
);

create table public.availability_blocks (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  host_id uuid not null,
  starts_at timestamp with time zone not null,
  ends_at timestamp with time zone not null,
  reason text
);

create table public.availability_rules (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  host_id uuid not null,
  weekday integer not null,
  start_time time without time zone not null,
  end_time time without time zone not null,
  timezone text default 'Asia/Kolkata'::text not null,
  valid_from date,
  valid_until date
);

create table public.batches (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  course_id uuid,
  name text not null,
  starts_on date,
  ends_on date,
  capacity integer,
  faculty_id uuid,
  schedule jsonb default '{}'::jsonb not null,
  status content_status default 'published'::content_status not null,
  created_at timestamp with time zone default now() not null
);

create table public.bookings (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  session_type_id uuid not null,
  host_id uuid not null,
  learner_id uuid not null,
  starts_at timestamp with time zone not null,
  ends_at timestamp with time zone not null,
  status booking_status default 'pending_payment'::booking_status not null,
  provider live_provider default 'zoom'::live_provider not null,
  join_url text,
  order_id uuid,
  intake_answers jsonb,
  host_notes text,
  shared_summary text,
  cancelled_reason text,
  created_at timestamp with time zone default now() not null
);

create table public.bundle_items (
  bundle_id uuid not null,
  course_id uuid not null
);

create table public.bundles (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  title text not null,
  slug text not null,
  description text,
  price_minor bigint default 0 not null,
  currency character(3) default 'INR'::bpchar not null,
  status content_status default 'draft'::content_status not null,
  seo jsonb default '{}'::jsonb not null
);

create table public.certificates (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  user_id uuid not null,
  course_id uuid,
  test_id uuid,
  serial text not null,
  issued_at timestamp with time zone default now() not null,
  expires_at timestamp with time zone,
  pdf_url text,
  verify_code text not null
);

create table public.content_embeddings (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  lesson_id uuid,
  chunk text not null,
  embedding vector(1536),
  created_at timestamp with time zone default now() not null
);

create table public.coupons (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  code text not null,
  kind text default 'percent'::text not null,
  value numeric(8,2) not null,
  max_redemptions integer,
  redeemed_count integer default 0 not null,
  min_order_minor bigint default 0,
  applies_to jsonb,
  starts_at timestamp with time zone,
  ends_at timestamp with time zone,
  is_active boolean default true not null
);

create table public.course_sections (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  course_id uuid not null,
  title text not null,
  "position" integer default 0 not null
);

create table public.courses (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  title text not null,
  slug text not null,
  subtitle text,
  description text,
  thumbnail_url text,
  language text default 'en'::text,
  status content_status default 'draft'::content_status not null,
  price_minor bigint default 0 not null,
  compare_at_minor bigint,
  currency character(3) default 'INR'::bpchar not null,
  is_free boolean default false not null,
  seller_id uuid,
  seo jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null
);

create table public.doubt_replies (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  doubt_id uuid not null,
  author_id uuid not null,
  body text not null,
  created_at timestamp with time zone default now() not null
);

create table public.doubts (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  lesson_id uuid,
  course_id uuid,
  asked_by uuid not null,
  body text not null,
  image_url text,
  ai_answer text,
  ai_confidence numeric(4,3),
  ai_sources jsonb,
  resolved boolean default false not null,
  created_at timestamp with time zone default now() not null
);

create table public.enrollments (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  user_id uuid not null,
  course_id uuid,
  batch_id uuid,
  organization_id uuid,
  source text default 'manual'::text,
  status enrol_status default 'active'::enrol_status not null,
  started_at timestamp with time zone default now() not null,
  expires_at timestamp with time zone
);

create table public.fee_installments (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  fee_plan_id uuid not null,
  user_id uuid,
  label text not null,
  amount_minor bigint not null,
  due_on date not null,
  paid_order_id uuid,
  paid_at timestamp with time zone
);

create table public.fee_plans (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  name text not null,
  course_id uuid,
  batch_id uuid,
  total_minor bigint not null,
  currency character(3) default 'INR'::bpchar not null,
  is_active boolean default true not null
);

create table public.institute_invoices (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  plan_id text,
  amount_minor bigint default 0 not null,
  currency character(3) default 'INR'::bpchar not null,
  period_start date,
  period_end date,
  status text default 'paid'::text not null,
  paid_at timestamp with time zone,
  note text,
  created_by uuid,
  created_at timestamp with time zone default now() not null
);

create table public.invites (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  email text not null,
  role app_role default 'student'::app_role not null,
  token text default encode(extensions.gen_random_bytes(16), 'hex'::text) not null,
  status text default 'pending'::text not null,
  invited_by uuid,
  created_at timestamp with time zone default now() not null,
  expires_at timestamp with time zone default (now() + '14 days'::interval) not null,
  accepted_at timestamp with time zone,
  accepted_by uuid
);

create table public.lesson_progress (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  lesson_id uuid not null,
  user_id uuid not null,
  seconds_watched integer default 0 not null,
  completed_at timestamp with time zone,
  updated_at timestamp with time zone default now() not null
);

create table public.lessons (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  course_id uuid not null,
  section_id uuid,
  title text not null,
  kind text default 'video'::text not null,
  video_asset_id text,
  duration_sec integer,
  file_url text,
  body text,
  is_free_preview boolean default false not null,
  drip_days integer,
  drip_date timestamp with time zone,
  "position" integer default 0 not null,
  status content_status default 'draft'::content_status not null,
  created_at timestamp with time zone default now() not null
);

create table public.live_sessions (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  batch_id uuid,
  course_id uuid,
  title text not null,
  provider live_provider default 'zoom'::live_provider not null,
  external_id text,
  join_url text,
  host_url text,
  starts_at timestamp with time zone not null,
  duration_min integer default 60 not null,
  recording_url text,
  created_by uuid,
  created_at timestamp with time zone default now() not null
);

create table public.memberships (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  user_id uuid not null,
  role app_role not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null
);

create table public.notifications (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  user_id uuid not null,
  title text not null,
  body text,
  deep_link text,
  read_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);

create table public.order_items (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  order_id uuid not null,
  item_type text not null,
  course_id uuid,
  bundle_id uuid,
  booking_id uuid,
  title text not null,
  qty integer default 1 not null,
  unit_price_minor bigint not null,
  total_minor bigint not null,
  seller_id uuid,
  commission_rate numeric(5,2) default 0 not null,
  commission_minor bigint default 0 not null,
  seller_earning_minor bigint default 0 not null
);

create table public.orders (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  buyer_id uuid,
  organization_id uuid,
  status order_status default 'pending'::order_status not null,
  subtotal_minor bigint default 0 not null,
  discount_minor bigint default 0 not null,
  tax_minor bigint default 0 not null,
  total_minor bigint default 0 not null,
  currency character(3) default 'INR'::bpchar not null,
  coupon_id uuid,
  invoice_no text,
  notes jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null
);

create table public.organization_members (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  organization_id uuid not null,
  user_id uuid not null,
  is_manager boolean default false not null,
  seat_assigned_at timestamp with time zone
);

create table public.organizations (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  name text not null,
  billing_email text,
  gstin text,
  seats_total integer default 0 not null,
  created_at timestamp with time zone default now() not null
);

create table public.payments (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  order_id uuid,
  gateway text default 'razorpay'::text not null,
  gateway_payment_id text,
  gateway_order_id text,
  amount_minor bigint not null,
  currency character(3) default 'INR'::bpchar not null,
  status pay_status default 'created'::pay_status not null,
  method text,
  paid_at timestamp with time zone,
  raw jsonb,
  created_at timestamp with time zone default now() not null
);

create table public.payouts (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  seller_id uuid not null,
  amount_minor bigint not null,
  currency character(3) default 'INR'::bpchar not null,
  status text default 'requested'::text not null,
  gateway_payout_id text,
  period_start date,
  period_end date,
  created_at timestamp with time zone default now() not null,
  paid_at timestamp with time zone
);

create table public.plans (
  id text not null,
  name text not null,
  price_minor bigint default 0 not null,
  currency character(3) default 'INR'::bpchar not null,
  "interval" text default 'month'::text not null,
  max_learners integer,
  max_storage_gb integer,
  ai_credits integer default 0 not null,
  flags jsonb default '{}'::jsonb not null,
  is_public boolean default true not null,
  created_at timestamp with time zone default now() not null
);

create table public.profiles (
  id uuid not null,
  full_name text,
  phone text,
  email text,
  avatar_url text,
  timezone text default 'Asia/Kolkata'::text,
  locale text default 'en'::text,
  created_at timestamp with time zone default now() not null
);

create table public.questions (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  kind question_type default 'mcq_single'::question_type not null,
  body text not null,
  options jsonb,
  correct jsonb,
  explanation text,
  solution_video_url text,
  marks numeric(6,2) default 1 not null,
  negative_marks numeric(6,2) default 0 not null,
  difficulty text default 'medium'::text,
  subject text,
  topic text,
  exam_tag text,
  year integer,
  language text default 'en'::text,
  created_by uuid,
  ai_generated boolean default false not null,
  reviewed boolean default false not null,
  created_at timestamp with time zone default now() not null
);

create table public.refunds (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  payment_id uuid not null,
  order_id uuid,
  amount_minor bigint not null,
  reason text,
  to_wallet boolean default false not null,
  gateway_refund_id text,
  created_by uuid,
  created_at timestamp with time zone default now() not null
);

create table public.session_types (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  host_id uuid not null,
  title text not null,
  description text,
  duration_min integer default 30 not null,
  price_minor bigint default 0 not null,
  currency character(3) default 'INR'::bpchar not null,
  capacity integer default 1 not null,
  buffer_min integer default 10 not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null
);

create table public.study_materials (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  course_id uuid,
  title text not null,
  description text,
  kind text default 'note'::text not null,
  file_path text,
  file_name text,
  file_size bigint,
  external_url text,
  is_published boolean default true not null,
  created_by uuid,
  created_at timestamp with time zone default now() not null
);

create table public.super_admins (
  user_id uuid not null,
  created_at timestamp with time zone default now() not null
);

create table public.support_tickets (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  raised_by uuid not null,
  assigned_to uuid,
  subject text not null,
  category text,
  priority text default 'normal'::text not null,
  status ticket_status default 'open'::ticket_status not null,
  first_response_at timestamp with time zone,
  resolved_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);

create table public.tenant_payment_secrets (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  provider text not null,
  key_secret text not null,
  webhook_secret text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.tenant_payment_settings (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  provider text not null,
  key_id text not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.tenants (
  id uuid default gen_random_uuid() not null,
  slug text not null,
  name text not null,
  pack tenant_pack default 'exam_prep'::tenant_pack not null,
  tier tenant_tier default 'trial'::tenant_tier not null,
  status tenant_status default 'trial'::tenant_status not null,
  custom_domain text,
  branding jsonb default '{}'::jsonb not null,
  currency character(3) default 'INR'::bpchar not null,
  timezone text default 'Asia/Kolkata'::text not null,
  locale text default 'en'::text not null,
  gstin text,
  billing_email text,
  plan_id text,
  quotas jsonb default '{}'::jsonb not null,
  flags jsonb default '{}'::jsonb not null,
  trial_ends_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  current_period_end timestamp with time zone
);

create table public.test_questions (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  test_id uuid not null,
  section_id uuid,
  question_id uuid not null,
  "position" integer default 0 not null,
  marks_override numeric(6,2)
);

create table public.test_sections (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  test_id uuid not null,
  title text not null,
  minutes integer,
  "position" integer default 0 not null
);

create table public.tests (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  course_id uuid,
  batch_id uuid,
  title text not null,
  instructions text,
  pattern text,
  total_minutes integer default 60 not null,
  opens_at timestamp with time zone,
  closes_at timestamp with time zone,
  max_attempts integer default 1 not null,
  shuffle boolean default true not null,
  show_results text default 'immediate'::text not null,
  status content_status default 'draft'::content_status not null,
  created_at timestamp with time zone default now() not null
);

create table public.ticket_messages (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  ticket_id uuid not null,
  author_id uuid not null,
  body text not null,
  is_internal boolean default false not null,
  attachments jsonb,
  created_at timestamp with time zone default now() not null
);

create table public.wallet_entries (
  id uuid default gen_random_uuid() not null,
  tenant_id uuid not null,
  user_id uuid not null,
  amount_minor bigint not null,
  currency character(3) default 'INR'::bpchar not null,
  reason text not null,
  ref_type text,
  ref_id uuid,
  expires_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);


-- Functions -------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.accept_invite(p_token text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.block_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  raise exception 'Table % is append-only. Create a new entry instead of modifying.', tg_table_name;
end $function$
;

CREATE OR REPLACE FUNCTION public.get_invite_by_token(p_token text)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.get_tenant_slug_by_domain(p_host text)
 RETURNS TABLE(slug text, is_active boolean)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select t.slug, (t.status in ('active','trial')) as is_active
  from tenants t
  where t.custom_domain is not null
    and btrim(t.custom_domain) <> ''
    and lower(btrim(t.custom_domain)) = lower(btrim(p_host))
  limit 1;
$function$
;

CREATE OR REPLACE FUNCTION public.get_tenant_white_label(p_slug text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((p.flags ->> 'white_label')::boolean, false)
  from public.tenants t
  join public.plans p on p.id = t.plan_id
  where t.slug = p_slug
$function$
;

CREATE OR REPLACE FUNCTION public.has_tenant_role(t uuid, roles app_role[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from memberships
    where user_id = auth.uid() and tenant_id = t and is_active and role = any(roles)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.is_super_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from super_admins where user_id = auth.uid());
$function$
;

CREATE OR REPLACE FUNCTION public.is_tenant_staff(t uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.has_tenant_role(t, array['owner','admin','teacher','instructor','staff']::app_role[]);
$function$
;

CREATE OR REPLACE FUNCTION public.storage_tenant_id(object_name text)
 RETURNS uuid
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case when split_part(object_name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(object_name, '/', 1)::uuid end;
$function$
;

CREATE OR REPLACE FUNCTION public.tenants_guard_billing()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.user_tenant_ids()
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select tenant_id from memberships where user_id = auth.uid() and is_active;
$function$
;


-- Keys, constraints and indexes -------------------------------------------------

alter table public.ai_usage add constraint ai_usage_pkey PRIMARY KEY (id);

alter table public.announcements add constraint announcements_pkey PRIMARY KEY (id);

alter table public.attempt_answers add constraint attempt_answers_attempt_id_question_id_key UNIQUE (attempt_id, question_id);

alter table public.attempt_answers add constraint attempt_answers_pkey PRIMARY KEY (id);

alter table public.attempts add constraint attempts_pkey PRIMARY KEY (id);

alter table public.attendance_records add constraint attendance_records_pkey PRIMARY KEY (id);

alter table public.attendance_records add constraint attendance_records_unique UNIQUE (tenant_id, student_id, date);

alter table public.attendance add constraint attendance_live_session_id_user_id_key UNIQUE (live_session_id, user_id);

alter table public.attendance add constraint attendance_pkey PRIMARY KEY (id);

alter table public.audit_log add constraint audit_log_pkey PRIMARY KEY (id);

alter table public.availability_blocks add constraint availability_blocks_pkey PRIMARY KEY (id);

alter table public.availability_rules add constraint availability_rules_pkey PRIMARY KEY (id);

alter table public.availability_rules add constraint availability_rules_weekday_check CHECK (((weekday >= 0) AND (weekday <= 6)));

alter table public.batches add constraint batches_pkey PRIMARY KEY (id);

alter table public.bookings add constraint bookings_pkey PRIMARY KEY (id);

alter table public.bundle_items add constraint bundle_items_pkey PRIMARY KEY (bundle_id, course_id);

alter table public.bundles add constraint bundles_pkey PRIMARY KEY (id);

alter table public.bundles add constraint bundles_tenant_id_slug_key UNIQUE (tenant_id, slug);

alter table public.certificates add constraint certificates_pkey PRIMARY KEY (id);

alter table public.certificates add constraint certificates_serial_key UNIQUE (serial);

alter table public.certificates add constraint certificates_verify_code_key UNIQUE (verify_code);

alter table public.content_embeddings add constraint content_embeddings_pkey PRIMARY KEY (id);

alter table public.coupons add constraint coupons_pkey PRIMARY KEY (id);

alter table public.coupons add constraint coupons_tenant_id_code_key UNIQUE (tenant_id, code);

alter table public.course_sections add constraint course_sections_pkey PRIMARY KEY (id);

alter table public.courses add constraint courses_pkey PRIMARY KEY (id);

alter table public.courses add constraint courses_tenant_id_slug_key UNIQUE (tenant_id, slug);

alter table public.doubt_replies add constraint doubt_replies_pkey PRIMARY KEY (id);

alter table public.doubts add constraint doubts_pkey PRIMARY KEY (id);

alter table public.enrollments add constraint enrollments_pkey PRIMARY KEY (id);

alter table public.enrollments add constraint enrollments_user_id_course_id_batch_id_key UNIQUE (user_id, course_id, batch_id);

alter table public.fee_installments add constraint fee_installments_pkey PRIMARY KEY (id);

alter table public.fee_plans add constraint fee_plans_pkey PRIMARY KEY (id);

alter table public.institute_invoices add constraint institute_invoices_pkey PRIMARY KEY (id);

alter table public.invites add constraint invites_pkey PRIMARY KEY (id);

alter table public.invites add constraint invites_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'revoked'::text])));

alter table public.invites add constraint invites_token_key UNIQUE (token);

alter table public.lesson_progress add constraint lesson_progress_lesson_id_user_id_key UNIQUE (lesson_id, user_id);

alter table public.lesson_progress add constraint lesson_progress_pkey PRIMARY KEY (id);

alter table public.lessons add constraint lessons_pkey PRIMARY KEY (id);

alter table public.live_sessions add constraint live_sessions_pkey PRIMARY KEY (id);

alter table public.memberships add constraint memberships_pkey PRIMARY KEY (id);

alter table public.memberships add constraint memberships_tenant_id_user_id_role_key UNIQUE (tenant_id, user_id, role);

alter table public.notifications add constraint notifications_pkey PRIMARY KEY (id);

alter table public.order_items add constraint order_items_pkey PRIMARY KEY (id);

alter table public.orders add constraint orders_pkey PRIMARY KEY (id);

alter table public.organization_members add constraint organization_members_organization_id_user_id_key UNIQUE (organization_id, user_id);

alter table public.organization_members add constraint organization_members_pkey PRIMARY KEY (id);

alter table public.organizations add constraint organizations_pkey PRIMARY KEY (id);

alter table public.payments add constraint payments_pkey PRIMARY KEY (id);

alter table public.payouts add constraint payouts_pkey PRIMARY KEY (id);

alter table public.plans add constraint plans_pkey PRIMARY KEY (id);

alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);

alter table public.questions add constraint questions_pkey PRIMARY KEY (id);

alter table public.refunds add constraint refunds_pkey PRIMARY KEY (id);

alter table public.session_types add constraint session_types_pkey PRIMARY KEY (id);

alter table public.study_materials add constraint study_materials_pkey PRIMARY KEY (id);

alter table public.super_admins add constraint super_admins_pkey PRIMARY KEY (user_id);

alter table public.support_tickets add constraint support_tickets_pkey PRIMARY KEY (id);

alter table public.tenant_payment_secrets add constraint tenant_payment_secrets_pkey PRIMARY KEY (id);

alter table public.tenant_payment_secrets add constraint tenant_payment_secrets_provider_check CHECK ((provider = ANY (ARRAY['razorpay'::text, 'cashfree'::text, 'easebuzz'::text])));

alter table public.tenant_payment_secrets add constraint tenant_payment_secrets_tenant_id_key UNIQUE (tenant_id);

alter table public.tenant_payment_settings add constraint tenant_payment_settings_pkey PRIMARY KEY (id);

alter table public.tenant_payment_settings add constraint tenant_payment_settings_provider_check CHECK ((provider = ANY (ARRAY['razorpay'::text, 'cashfree'::text, 'easebuzz'::text])));

alter table public.tenant_payment_settings add constraint tenant_payment_settings_tenant_id_key UNIQUE (tenant_id);

alter table public.tenants add constraint tenants_custom_domain_key UNIQUE (custom_domain);

alter table public.tenants add constraint tenants_pkey PRIMARY KEY (id);

alter table public.tenants add constraint tenants_slug_key UNIQUE (slug);

alter table public.test_questions add constraint test_questions_pkey PRIMARY KEY (id);

alter table public.test_questions add constraint test_questions_test_id_question_id_key UNIQUE (test_id, question_id);

alter table public.test_sections add constraint test_sections_pkey PRIMARY KEY (id);

alter table public.tests add constraint tests_pkey PRIMARY KEY (id);

alter table public.ticket_messages add constraint ticket_messages_pkey PRIMARY KEY (id);

alter table public.wallet_entries add constraint wallet_entries_pkey PRIMARY KEY (id);

alter table public.ai_usage add constraint ai_usage_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.ai_usage add constraint ai_usage_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);

alter table public.announcements add constraint announcements_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE CASCADE;

alter table public.announcements add constraint announcements_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);

alter table public.announcements add constraint announcements_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.attempt_answers add constraint attempt_answers_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES attempts(id) ON DELETE CASCADE;

alter table public.attempt_answers add constraint attempt_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE RESTRICT;

alter table public.attempt_answers add constraint attempt_answers_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.attempts add constraint attempts_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.attempts add constraint attempts_test_id_fkey FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE;

alter table public.attempts add constraint attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.attendance_records add constraint attendance_records_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL;

alter table public.attendance_records add constraint attendance_records_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.attendance add constraint attendance_live_session_id_fkey FOREIGN KEY (live_session_id) REFERENCES live_sessions(id) ON DELETE CASCADE;

alter table public.attendance add constraint attendance_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.attendance add constraint attendance_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.audit_log add constraint audit_log_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id);

alter table public.audit_log add constraint audit_log_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.availability_blocks add constraint availability_blocks_host_id_fkey FOREIGN KEY (host_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.availability_blocks add constraint availability_blocks_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.availability_rules add constraint availability_rules_host_id_fkey FOREIGN KEY (host_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.availability_rules add constraint availability_rules_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.batches add constraint batches_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL;

alter table public.batches add constraint batches_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES auth.users(id);

alter table public.batches add constraint batches_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.bookings add constraint bookings_host_id_fkey FOREIGN KEY (host_id) REFERENCES auth.users(id);

alter table public.bookings add constraint bookings_learner_id_fkey FOREIGN KEY (learner_id) REFERENCES auth.users(id);

alter table public.bookings add constraint bookings_session_type_id_fkey FOREIGN KEY (session_type_id) REFERENCES session_types(id) ON DELETE RESTRICT;

alter table public.bookings add constraint bookings_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.bundle_items add constraint bundle_items_bundle_id_fkey FOREIGN KEY (bundle_id) REFERENCES bundles(id) ON DELETE CASCADE;

alter table public.bundle_items add constraint bundle_items_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;

alter table public.bundles add constraint bundles_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.certificates add constraint certificates_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id);

alter table public.certificates add constraint certificates_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.certificates add constraint certificates_test_id_fkey FOREIGN KEY (test_id) REFERENCES tests(id);

alter table public.certificates add constraint certificates_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.content_embeddings add constraint content_embeddings_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE;

alter table public.content_embeddings add constraint content_embeddings_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.coupons add constraint coupons_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.course_sections add constraint course_sections_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;

alter table public.course_sections add constraint course_sections_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.courses add constraint courses_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES auth.users(id);

alter table public.courses add constraint courses_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.doubt_replies add constraint doubt_replies_author_id_fkey FOREIGN KEY (author_id) REFERENCES auth.users(id);

alter table public.doubt_replies add constraint doubt_replies_doubt_id_fkey FOREIGN KEY (doubt_id) REFERENCES doubts(id) ON DELETE CASCADE;

alter table public.doubt_replies add constraint doubt_replies_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.doubts add constraint doubts_asked_by_fkey FOREIGN KEY (asked_by) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.doubts add constraint doubts_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;

alter table public.doubts add constraint doubts_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE;

alter table public.doubts add constraint doubts_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.enrollments add constraint enrollments_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL;

alter table public.enrollments add constraint enrollments_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;

alter table public.enrollments add constraint enrollments_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL;

alter table public.enrollments add constraint enrollments_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.enrollments add constraint enrollments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.fee_installments add constraint fee_installments_fee_plan_id_fkey FOREIGN KEY (fee_plan_id) REFERENCES fee_plans(id) ON DELETE CASCADE;

alter table public.fee_installments add constraint fee_installments_paid_order_id_fkey FOREIGN KEY (paid_order_id) REFERENCES orders(id);

alter table public.fee_installments add constraint fee_installments_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.fee_installments add constraint fee_installments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.fee_plans add constraint fee_plans_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES batches(id);

alter table public.fee_plans add constraint fee_plans_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id);

alter table public.fee_plans add constraint fee_plans_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.institute_invoices add constraint institute_invoices_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE SET NULL;

alter table public.institute_invoices add constraint institute_invoices_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.invites add constraint invites_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.lesson_progress add constraint lesson_progress_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE;

alter table public.lesson_progress add constraint lesson_progress_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.lesson_progress add constraint lesson_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.lessons add constraint lessons_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;

alter table public.lessons add constraint lessons_section_id_fkey FOREIGN KEY (section_id) REFERENCES course_sections(id) ON DELETE SET NULL;

alter table public.lessons add constraint lessons_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.live_sessions add constraint live_sessions_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE CASCADE;

alter table public.live_sessions add constraint live_sessions_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL;

alter table public.live_sessions add constraint live_sessions_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);

alter table public.live_sessions add constraint live_sessions_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.memberships add constraint memberships_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.memberships add constraint memberships_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.notifications add constraint notifications_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.notifications add constraint notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.order_items add constraint order_items_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id);

alter table public.order_items add constraint order_items_bundle_id_fkey FOREIGN KEY (bundle_id) REFERENCES bundles(id);

alter table public.order_items add constraint order_items_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id);

alter table public.order_items add constraint order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;

alter table public.order_items add constraint order_items_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES auth.users(id);

alter table public.order_items add constraint order_items_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.orders add constraint orders_buyer_id_fkey FOREIGN KEY (buyer_id) REFERENCES auth.users(id);

alter table public.orders add constraint orders_coupon_id_fkey FOREIGN KEY (coupon_id) REFERENCES coupons(id);

alter table public.orders add constraint orders_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(id);

alter table public.orders add constraint orders_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.organization_members add constraint organization_members_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;

alter table public.organization_members add constraint organization_members_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.organization_members add constraint organization_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.organizations add constraint organizations_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.payments add constraint payments_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL;

alter table public.payments add constraint payments_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.payouts add constraint payouts_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES auth.users(id);

alter table public.payouts add constraint payouts_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.questions add constraint questions_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);

alter table public.questions add constraint questions_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.refunds add constraint refunds_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);

alter table public.refunds add constraint refunds_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id);

alter table public.refunds add constraint refunds_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE RESTRICT;

alter table public.refunds add constraint refunds_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.session_types add constraint session_types_host_id_fkey FOREIGN KEY (host_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.session_types add constraint session_types_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.study_materials add constraint study_materials_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL;

alter table public.study_materials add constraint study_materials_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.super_admins add constraint super_admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.support_tickets add constraint support_tickets_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES auth.users(id);

alter table public.support_tickets add constraint support_tickets_raised_by_fkey FOREIGN KEY (raised_by) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.support_tickets add constraint support_tickets_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.tenant_payment_secrets add constraint tenant_payment_secrets_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.tenant_payment_settings add constraint tenant_payment_settings_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.tenants add constraint tenants_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES plans(id);

alter table public.test_questions add constraint test_questions_question_id_fkey FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE RESTRICT;

alter table public.test_questions add constraint test_questions_section_id_fkey FOREIGN KEY (section_id) REFERENCES test_sections(id) ON DELETE SET NULL;

alter table public.test_questions add constraint test_questions_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.test_questions add constraint test_questions_test_id_fkey FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE;

alter table public.test_sections add constraint test_sections_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.test_sections add constraint test_sections_test_id_fkey FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE;

alter table public.tests add constraint tests_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL;

alter table public.tests add constraint tests_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL;

alter table public.tests add constraint tests_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.ticket_messages add constraint ticket_messages_author_id_fkey FOREIGN KEY (author_id) REFERENCES auth.users(id);

alter table public.ticket_messages add constraint ticket_messages_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.ticket_messages add constraint ticket_messages_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE;

alter table public.wallet_entries add constraint wallet_entries_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

alter table public.wallet_entries add constraint wallet_entries_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX attendance_records_student_idx ON public.attendance_records USING btree (student_id, date DESC);

CREATE INDEX attendance_records_tenant_date_idx ON public.attendance_records USING btree (tenant_id, date DESC);

CREATE INDEX idx_attempts_user_test ON public.attempts USING btree (user_id, test_id);

CREATE INDEX idx_bookings_learner ON public.bookings USING btree (learner_id);

CREATE INDEX idx_courses_tenant ON public.courses USING btree (tenant_id);

CREATE INDEX idx_enrollments_tenant ON public.enrollments USING btree (tenant_id);

CREATE INDEX idx_enrollments_user ON public.enrollments USING btree (user_id);

CREATE INDEX idx_fee_inst_user ON public.fee_installments USING btree (user_id, due_on);

CREATE INDEX idx_lessons_course ON public.lessons USING btree (course_id);

CREATE INDEX idx_memberships_tenant ON public.memberships USING btree (tenant_id);

CREATE INDEX idx_memberships_user ON public.memberships USING btree (user_id);

CREATE INDEX idx_notifications_user ON public.notifications USING btree (user_id, read_at);

CREATE INDEX idx_orders_buyer ON public.orders USING btree (buyer_id);

CREATE INDEX idx_questions_tenant_topic ON public.questions USING btree (tenant_id, subject, topic);

CREATE INDEX institute_invoices_status_idx ON public.institute_invoices USING btree (status, created_at DESC);

CREATE INDEX institute_invoices_tenant_idx ON public.institute_invoices USING btree (tenant_id, created_at DESC);

CREATE INDEX invites_email_idx ON public.invites USING btree (email);

CREATE INDEX invites_tenant_idx ON public.invites USING btree (tenant_id);

CREATE INDEX study_materials_course_idx ON public.study_materials USING btree (course_id);

CREATE INDEX study_materials_tenant_idx ON public.study_materials USING btree (tenant_id, created_at DESC);

CREATE UNIQUE INDEX uniq_booking_host_slot ON public.bookings USING btree (host_id, starts_at) WHERE (status = ANY (ARRAY['confirmed'::booking_status, 'pending_payment'::booking_status]));

CREATE UNIQUE INDEX uniq_payment_gateway_id ON public.payments USING btree (gateway, gateway_payment_id) WHERE (gateway_payment_id IS NOT NULL);


-- Views, Row-Level Security, policies, triggers and storage --------------------

create or replace view public.public_course_sections with (security_invoker=false) as
 SELECT s.id,
    s.course_id,
    s.tenant_id,
    s.title,
    s."position"
   FROM ((course_sections s
     JOIN courses c ON ((c.id = s.course_id)))
     JOIN tenants t ON ((t.id = c.tenant_id)))
  WHERE ((c.status = 'published'::content_status) AND (t.status = ANY (ARRAY['active'::tenant_status, 'trial'::tenant_status])));

create or replace view public.public_courses with (security_invoker=false) as
 SELECT c.id,
    c.tenant_id,
    c.title,
    c.slug,
    c.subtitle,
    c.description,
    c.thumbnail_url,
    c.language,
    c.price_minor,
    c.compare_at_minor,
    c.currency,
    c.is_free,
    c.seo,
    c.created_at
   FROM (courses c
     JOIN tenants t ON ((t.id = c.tenant_id)))
  WHERE ((c.status = 'published'::content_status) AND (t.status = ANY (ARRAY['active'::tenant_status, 'trial'::tenant_status])));

create or replace view public.public_institutes with (security_invoker=false) as
 SELECT id,
    slug,
    name,
    branding,
    custom_domain,
    currency,
    locale,
    timezone,
    pack
   FROM tenants
  WHERE (status = ANY (ARRAY['active'::tenant_status, 'trial'::tenant_status]));

create or replace view public.public_lessons with (security_invoker=false) as
 SELECT l.id,
    l.course_id,
    l.tenant_id,
    l.section_id,
    l.title,
    l.kind,
    l.duration_sec,
    l.is_free_preview,
    l."position",
        CASE
            WHEN l.is_free_preview THEN l.video_asset_id
            ELSE NULL::text
        END AS video_asset_id,
        CASE
            WHEN l.is_free_preview THEN l.file_url
            ELSE NULL::text
        END AS file_url,
        CASE
            WHEN l.is_free_preview THEN l.body
            ELSE NULL::text
        END AS body
   FROM ((lessons l
     JOIN courses c ON ((c.id = l.course_id)))
     JOIN tenants t ON ((t.id = c.tenant_id)))
  WHERE ((l.status = 'published'::content_status) AND (c.status = 'published'::content_status) AND (t.status = ANY (ARRAY['active'::tenant_status, 'trial'::tenant_status])));

create or replace view public.v_seller_earnings with (security_invoker=true) as
 SELECT oi.tenant_id,
    oi.seller_id,
    o.currency,
    sum(oi.seller_earning_minor) AS earned_minor,
    count(*) AS items_sold
   FROM (order_items oi
     JOIN orders o ON ((o.id = oi.order_id)))
  WHERE ((o.status = 'paid'::order_status) AND (oi.seller_id IS NOT NULL))
  GROUP BY oi.tenant_id, oi.seller_id, o.currency;

create or replace view public.v_wallet_balance with (security_invoker=true) as
 SELECT tenant_id,
    user_id,
    currency,
    sum(amount_minor) AS balance_minor
   FROM wallet_entries
  WHERE ((expires_at IS NULL) OR (expires_at > now()))
  GROUP BY tenant_id, user_id, currency;

alter table public.ai_usage enable row level security;

alter table public.announcements enable row level security;

alter table public.attempt_answers enable row level security;

alter table public.attempts enable row level security;

alter table public.attendance enable row level security;

alter table public.attendance_records enable row level security;

alter table public.audit_log enable row level security;

alter table public.availability_blocks enable row level security;

alter table public.availability_rules enable row level security;

alter table public.batches enable row level security;

alter table public.bookings enable row level security;

alter table public.bundle_items enable row level security;

alter table public.bundles enable row level security;

alter table public.certificates enable row level security;

alter table public.content_embeddings enable row level security;

alter table public.coupons enable row level security;

alter table public.course_sections enable row level security;

alter table public.courses enable row level security;

alter table public.doubt_replies enable row level security;

alter table public.doubts enable row level security;

alter table public.enrollments enable row level security;

alter table public.fee_installments enable row level security;

alter table public.fee_plans enable row level security;

alter table public.institute_invoices enable row level security;

alter table public.invites enable row level security;

alter table public.lesson_progress enable row level security;

alter table public.lessons enable row level security;

alter table public.live_sessions enable row level security;

alter table public.memberships enable row level security;

alter table public.notifications enable row level security;

alter table public.order_items enable row level security;

alter table public.orders enable row level security;

alter table public.organization_members enable row level security;

alter table public.organizations enable row level security;

alter table public.payments enable row level security;

alter table public.payouts enable row level security;

alter table public.plans enable row level security;

alter table public.profiles enable row level security;

alter table public.questions enable row level security;

alter table public.refunds enable row level security;

alter table public.session_types enable row level security;

alter table public.study_materials enable row level security;

alter table public.super_admins enable row level security;

alter table public.support_tickets enable row level security;

alter table public.tenant_payment_secrets enable row level security;

alter table public.tenant_payment_settings enable row level security;

alter table public.tenants enable row level security;

alter table public.test_questions enable row level security;

alter table public.test_sections enable row level security;

alter table public.tests enable row level security;

alter table public.ticket_messages enable row level security;

alter table public.wallet_entries enable row level security;

create policy p_ai_usage_mod on public.ai_usage as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_ai_usage_own on public.ai_usage as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (user_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy p_announcements_read on public.announcements as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_announcements_write on public.announcements as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_attempt_answers on public.attempt_answers as PERMISSIVE for ALL to public
  using ((EXISTS ( SELECT 1
   FROM attempts a
  WHERE ((a.id = attempt_answers.attempt_id) AND ((a.user_id = auth.uid()) OR is_tenant_staff(a.tenant_id))))))
  with check ((EXISTS ( SELECT 1
   FROM attempts a
  WHERE ((a.id = attempt_answers.attempt_id) AND ((a.user_id = auth.uid()) OR is_tenant_staff(a.tenant_id))))));

create policy p_attempts_mod on public.attempts as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_attempts_own on public.attempts as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (user_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy attendance_records_staff_all on public.attendance_records as PERMISSIVE for ALL to authenticated
  using (is_tenant_staff(tenant_id))
  with check (is_tenant_staff(tenant_id));

create policy attendance_records_student_read on public.attendance_records as PERMISSIVE for SELECT to authenticated
  using (((student_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM memberships m
  WHERE ((m.tenant_id = attendance_records.tenant_id) AND (m.user_id = auth.uid()) AND (m.is_active = true))))));

create policy p_attendance_mod on public.attendance as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_attendance_own on public.attendance as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (user_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy p_audit on public.audit_log as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR has_tenant_role(tenant_id, ARRAY['owner'::app_role, 'admin'::app_role])));

create policy p_availability_blocks_read on public.availability_blocks as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_availability_blocks_write on public.availability_blocks as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_availability_rules_read on public.availability_rules as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_availability_rules_write on public.availability_rules as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_batches_read on public.batches as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_batches_write on public.batches as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_bookings_insert on public.bookings as PERMISSIVE for INSERT to public
  with check (((tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids)) AND (learner_id = auth.uid())));

create policy p_bookings_read on public.bookings as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (learner_id = auth.uid()) OR (host_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy p_bookings_update on public.bookings as PERMISSIVE for UPDATE to public
  using (((host_id = auth.uid()) OR is_tenant_staff(tenant_id)))
  with check (((host_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy p_bundle_items_read on public.bundle_items as PERMISSIVE for SELECT to public
  using ((EXISTS ( SELECT 1
   FROM bundles b
  WHERE ((b.id = bundle_items.bundle_id) AND (is_super_admin() OR (b.tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids)))))));

create policy p_bundle_items_write on public.bundle_items as PERMISSIVE for ALL to public
  using ((EXISTS ( SELECT 1
   FROM bundles b
  WHERE ((b.id = bundle_items.bundle_id) AND (is_super_admin() OR is_tenant_staff(b.tenant_id))))))
  with check ((EXISTS ( SELECT 1
   FROM bundles b
  WHERE ((b.id = bundle_items.bundle_id) AND (is_super_admin() OR is_tenant_staff(b.tenant_id))))));

create policy p_bundles_read on public.bundles as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_bundles_write on public.bundles as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_certificates_mod on public.certificates as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_certificates_own on public.certificates as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (user_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy p_content_embeddings_read on public.content_embeddings as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_content_embeddings_write on public.content_embeddings as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_coupons_read on public.coupons as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_coupons_write on public.coupons as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_course_sections_enrolled_read on public.course_sections as PERMISSIVE for SELECT to authenticated
  using ((EXISTS ( SELECT 1
   FROM enrollments e
  WHERE ((e.user_id = auth.uid()) AND (e.course_id = course_sections.course_id) AND (e.status = 'active'::enrol_status) AND ((e.expires_at IS NULL) OR (e.expires_at > now()))))));

create policy p_course_sections_read on public.course_sections as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_course_sections_write on public.course_sections as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_courses_enrolled_read on public.courses as PERMISSIVE for SELECT to authenticated
  using ((EXISTS ( SELECT 1
   FROM enrollments e
  WHERE ((e.user_id = auth.uid()) AND (e.course_id = courses.id) AND (e.status = 'active'::enrol_status) AND ((e.expires_at IS NULL) OR (e.expires_at > now()))))));

create policy p_courses_read on public.courses as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_courses_write on public.courses as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_doubt_replies_delete on public.doubt_replies as PERMISSIVE for DELETE to authenticated
  using (((author_id = auth.uid()) OR is_tenant_staff(tenant_id) OR is_super_admin()));

create policy p_doubt_replies_insert on public.doubt_replies as PERMISSIVE for INSERT to authenticated
  with check (((author_id = auth.uid()) AND (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_doubt_replies_read on public.doubt_replies as PERMISSIVE for SELECT to authenticated
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_doubt_replies_update on public.doubt_replies as PERMISSIVE for UPDATE to authenticated
  using (((author_id = auth.uid()) OR is_tenant_staff(tenant_id) OR is_super_admin()))
  with check (((tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids)) OR is_super_admin()));

create policy p_doubts on public.doubts as PERMISSIVE for ALL to public
  using ((is_super_admin() OR (asked_by = auth.uid()) OR is_tenant_staff(tenant_id)))
  with check ((tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids)));

create policy p_enrollments_mod on public.enrollments as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_enrollments_own on public.enrollments as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (user_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy p_fee_installments_mod on public.fee_installments as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_fee_installments_own on public.fee_installments as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (user_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy p_fee_plans_read on public.fee_plans as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_fee_plans_write on public.fee_plans as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy institute_invoices_superadmin_all on public.institute_invoices as PERMISSIVE for ALL to authenticated
  using (is_super_admin())
  with check (is_super_admin());

create policy invites_staff_manage on public.invites as PERMISSIVE for ALL to authenticated
  using (is_tenant_staff(tenant_id))
  with check (is_tenant_staff(tenant_id));

create policy invites_super_manage on public.invites as PERMISSIVE for ALL to authenticated
  using (is_super_admin())
  with check (is_super_admin());

create policy p_lesson_progress_insert_self on public.lesson_progress as PERMISSIVE for INSERT to authenticated
  with check (((user_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM (lessons l
     JOIN enrollments e ON ((e.course_id = l.course_id)))
  WHERE ((l.id = lesson_progress.lesson_id) AND (e.user_id = auth.uid()) AND (e.status = 'active'::enrol_status) AND ((e.expires_at IS NULL) OR (e.expires_at > now())))))));

create policy p_lesson_progress_mod on public.lesson_progress as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_lesson_progress_own on public.lesson_progress as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (user_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy p_lesson_progress_update_self on public.lesson_progress as PERMISSIVE for UPDATE to authenticated
  using ((user_id = auth.uid()))
  with check ((user_id = auth.uid()));

create policy p_lessons_enrolled_read on public.lessons as PERMISSIVE for SELECT to authenticated
  using ((EXISTS ( SELECT 1
   FROM enrollments e
  WHERE ((e.user_id = auth.uid()) AND (e.course_id = lessons.course_id) AND (e.status = 'active'::enrol_status) AND ((e.expires_at IS NULL) OR (e.expires_at > now()))))));

create policy p_lessons_read on public.lessons as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_lessons_write on public.lessons as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_live_sessions_read on public.live_sessions as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_live_sessions_write on public.live_sessions as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_memberships on public.memberships as PERMISSIVE for SELECT to public
  using (((user_id = auth.uid()) OR is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_memberships_write on public.memberships as PERMISSIVE for ALL to public
  using ((is_super_admin() OR has_tenant_role(tenant_id, ARRAY['owner'::app_role, 'admin'::app_role])))
  with check ((is_super_admin() OR has_tenant_role(tenant_id, ARRAY['owner'::app_role, 'admin'::app_role])));

create policy super_manage_memberships on public.memberships as PERMISSIVE for ALL to authenticated
  using (is_super_admin())
  with check (is_super_admin());

create policy p_notifications_mod on public.notifications as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_notifications_own on public.notifications as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (user_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy p_order_items on public.order_items as PERMISSIVE for SELECT to public
  using ((EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = order_items.order_id) AND ((o.buyer_id = auth.uid()) OR is_tenant_staff(o.tenant_id))))));

create policy p_order_items_insert_self on public.order_items as PERMISSIVE for INSERT to authenticated
  with check ((EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = order_items.order_id) AND (o.buyer_id = auth.uid()) AND (o.status = 'pending'::order_status)))));

create policy p_orders_insert_self on public.orders as PERMISSIVE for INSERT to authenticated
  with check (((buyer_id = auth.uid()) AND (status = 'pending'::order_status)));

create policy p_orders_mod on public.orders as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_orders_own on public.orders as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (buyer_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy p_organization_members_mod on public.organization_members as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_organization_members_own on public.organization_members as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (user_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy p_organizations_read on public.organizations as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_organizations_write on public.organizations as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_payments_read on public.payments as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id) OR (EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = payments.order_id) AND (o.buyer_id = auth.uid()))))));

create policy p_payouts_read on public.payouts as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (seller_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy p_plans_read on public.plans as PERMISSIVE for SELECT to public
  using (true);

create policy super_manage_plans on public.plans as PERMISSIVE for ALL to authenticated
  using (is_super_admin())
  with check (is_super_admin());

create policy p_profiles_self on public.profiles as PERMISSIVE for ALL to public
  using (((id = auth.uid()) OR is_super_admin() OR (EXISTS ( SELECT 1
   FROM (memberships m1
     JOIN memberships m2 ON ((m1.tenant_id = m2.tenant_id)))
  WHERE ((m1.user_id = auth.uid()) AND (m2.user_id = profiles.id) AND is_tenant_staff(m1.tenant_id))))))
  with check (((id = auth.uid()) OR is_super_admin()));

create policy super_read_profiles on public.profiles as PERMISSIVE for SELECT to authenticated
  using (is_super_admin());

create policy p_questions_read on public.questions as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_questions_write on public.questions as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_refunds_read on public.refunds as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_session_types_read on public.session_types as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_session_types_write on public.session_types as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy study_materials_member_read on public.study_materials as PERMISSIVE for SELECT to authenticated
  using (((is_published = true) AND (EXISTS ( SELECT 1
   FROM memberships m
  WHERE ((m.tenant_id = study_materials.tenant_id) AND (m.user_id = auth.uid()) AND (m.is_active = true))))));

create policy study_materials_staff_all on public.study_materials as PERMISSIVE for ALL to authenticated
  using (is_tenant_staff(tenant_id))
  with check (is_tenant_staff(tenant_id));

create policy p_super on public.super_admins as PERMISSIVE for SELECT to public
  using (is_super_admin());

create policy super_manage_super_admins on public.super_admins as PERMISSIVE for ALL to authenticated
  using (is_super_admin())
  with check (is_super_admin());

create policy p_tickets on public.support_tickets as PERMISSIVE for ALL to public
  using ((is_super_admin() OR (raised_by = auth.uid()) OR is_tenant_staff(tenant_id)))
  with check ((tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids)));

create policy tps_any_authenticated_read on public.tenant_payment_settings as PERMISSIVE for SELECT to authenticated
  using (true);

create policy tps_staff_manage on public.tenant_payment_settings as PERMISSIVE for ALL to authenticated
  using (is_tenant_staff(tenant_id))
  with check (is_tenant_staff(tenant_id));

create policy tps_super_manage on public.tenant_payment_settings as PERMISSIVE for ALL to authenticated
  using (is_super_admin())
  with check (is_super_admin());

create policy p_tenants_read on public.tenants as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_tenants_write on public.tenants as PERMISSIVE for ALL to public
  using ((is_super_admin() OR has_tenant_role(id, ARRAY['owner'::app_role, 'admin'::app_role])))
  with check ((is_super_admin() OR has_tenant_role(id, ARRAY['owner'::app_role, 'admin'::app_role])));

create policy super_manage_tenants on public.tenants as PERMISSIVE for ALL to authenticated
  using (is_super_admin())
  with check (is_super_admin());

create policy p_test_questions_read on public.test_questions as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_test_questions_write on public.test_questions as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_test_sections_read on public.test_sections as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_test_sections_write on public.test_sections as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_tests_read on public.tests as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids))));

create policy p_tests_write on public.tests as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_ticket_msgs on public.ticket_messages as PERMISSIVE for ALL to public
  using (((EXISTS ( SELECT 1
   FROM support_tickets t
  WHERE ((t.id = ticket_messages.ticket_id) AND ((t.raised_by = auth.uid()) OR is_tenant_staff(t.tenant_id))))) AND ((NOT is_internal) OR is_tenant_staff(tenant_id))))
  with check ((tenant_id IN ( SELECT user_tenant_ids() AS user_tenant_ids)));

create policy p_wallet_entries_mod on public.wallet_entries as PERMISSIVE for ALL to public
  using ((is_super_admin() OR is_tenant_staff(tenant_id)))
  with check ((is_super_admin() OR is_tenant_staff(tenant_id)));

create policy p_wallet_entries_own on public.wallet_entries as PERMISSIVE for SELECT to public
  using ((is_super_admin() OR (user_id = auth.uid()) OR is_tenant_staff(tenant_id)));

create policy "course-media staff delete" on storage.objects as PERMISSIVE for DELETE to authenticated
  using (((bucket_id = 'course-media'::text) AND is_tenant_staff(storage_tenant_id(name))));

create policy "course-media staff insert" on storage.objects as PERMISSIVE for INSERT to authenticated
  with check (((bucket_id = 'course-media'::text) AND is_tenant_staff(storage_tenant_id(name))));

create policy "course-media staff read" on storage.objects as PERMISSIVE for SELECT to authenticated
  using (((bucket_id = 'course-media'::text) AND is_tenant_staff(storage_tenant_id(name))));

create policy "course-media staff update" on storage.objects as PERMISSIVE for UPDATE to authenticated
  using (((bucket_id = 'course-media'::text) AND is_tenant_staff(storage_tenant_id(name))));

CREATE TRIGGER t_payments_immutable BEFORE DELETE ON public.payments FOR EACH ROW EXECUTE FUNCTION block_mutation();

CREATE TRIGGER t_refunds_immutable BEFORE DELETE OR UPDATE ON public.refunds FOR EACH ROW EXECUTE FUNCTION block_mutation();

CREATE TRIGGER t_wallet_immutable BEFORE DELETE OR UPDATE ON public.wallet_entries FOR EACH ROW EXECUTE FUNCTION block_mutation();

CREATE TRIGGER trg_tenants_guard_billing BEFORE UPDATE ON public.tenants FOR EACH ROW EXECUTE FUNCTION tenants_guard_billing();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('course-media', 'course-media', false, 52428800, null) on conflict (id) do nothing;

