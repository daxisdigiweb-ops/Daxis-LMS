create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- ============================================================================
-- 1. ENUMS
-- ============================================================================do $$ begin  create type app_role        as enum ('owner','admin','teacher','instructor','staff','org_manager','student','parent');
  create type tenant_pack     as enum ('exam_prep','language','creator','healthcare','corporate');
  create type tenant_tier     as enum ('trial','creator','starter','growth','pro','dedicated');
  create type tenant_status   as enum ('trial','active','past_due','suspended','cancelled');
  create type content_status  as enum ('draft','published','archived');
  create type enrol_status    as enum ('active','paused','completed','cancelled');
  create type order_status    as enum ('pending','paid','partially_refunded','refunded','failed','cancelled');
  create type pay_status      as enum ('created','authorized','captured','failed','refunded');
  create type booking_status  as enum ('pending_payment','confirmed','completed','cancelled','no_show','rescheduled');
  create type ticket_status   as enum ('open','in_progress','waiting_on_learner','resolved','closed');
  create type question_type   as enum ('mcq_single','mcq_multi','numeric','true_false','fill_blank','match','subjective');
  create type attempt_status  as enum ('in_progress','submitted','auto_submitted','graded');
  create type live_provider   as enum ('zoom','google_meet','youtube_live','other');
exception when duplicate_object then null;
 end $$;

-- ============================================================================
-- 2. PLATFORM TABLES  (D-Axis only — not tenant-scoped)
-- ============================================================================create table if not exists plans (  id              text primary key,                    
-- 'creator','starter','growth','pro','dedicated'  name            text not null,  price_minor     bigint not null default 0,  currency        char(3) not null default 'INR',  interval        text not null default 'month',        
-- 'month' | 'year' | 'one_time'  max_learners    int,  max_storage_gb  int,  ai_credits      int not null default 0,  flags           jsonb not null default '{}'::jsonb,  is_public       boolean not null default true,  created_at      timestamptz not null default now());
create table if not exists tenants (  id              uuid primary key default gen_random_uuid(),  slug            text unique not null,                 
-- subdomain  name            text not null,  pack            tenant_pack not null default 'exam_prep',  tier            tenant_tier not null default 'trial',  status          tenant_status not null default 'trial',  custom_domain   text unique,  branding        jsonb not null default '{}'::jsonb,   
-- {logo_url, primary, accent, favicon}  currency        char(3) not null default 'INR',  timezone        text not null default 'Asia/Kolkata',  locale          text not null default 'en',  gstin           text,  billing_email   text,  plan_id         text references plans(id),  quotas          jsonb not null default '{}'::jsonb,   
-- {learners, storage_gb, ai_credits, app_builds}  flags           jsonb not null default '{}'::jsonb,   
-- feature flags;
 overrides plan flags  trial_ends_at   timestamptz,  created_at      timestamptz not null default now());
create table if not exists super_admins (  user_id    uuid primary key references auth.users(id) on delete cascade,  created_at timestamptz not null default now());

-- ============================================================================
-- 3. IDENTITY
-- ============================================================================create table if not exists profiles (  id          uuid primary key references auth.users(id) on delete cascade,  full_name   text,  phone       text,  email       text,  avatar_url  text,  timezone    text default 'Asia/Kolkata',  locale      text default 'en',  created_at  timestamptz not null default now());
create table if not exists memberships (  id         uuid primary key default gen_random_uuid(),  tenant_id  uuid not null references tenants(id) on delete cascade,  user_id    uuid not null references auth.users(id) on delete cascade,  role       app_role not null,  is_active  boolean not null default true,  created_at timestamptz not null default now(),  unique (tenant_id, user_id, role));
create index if not exists idx_memberships_user on memberships(user_id);
create index if not exists idx_memberships_tenant on memberships(tenant_id);

-- ============================================================================
-- 4. HELPER FUNCTIONS  (used by every RLS policy)
-- ============================================================================create or replace function public.is_super_admin()returns boolean language sql stable security definer set search_path = public as $$  select exists (select 1 from super_admins where user_id = auth.uid());
$$;
create or replace function public.user_tenant_ids()returns setof uuid language sql stable security definer set search_path = public as $$  select tenant_id from memberships where user_id = auth.uid() and is_active;
$$;

-- true if the current user holds ANY of the given roles in that tenantcreate or replace function public.has_tenant_role(t uuid, roles app_role[])returns boolean language sql stable security definer set search_path = public as $$  select exists (    select 1 from memberships    where user_id = auth.uid() and tenant_id = t and is_active and role = any(roles)  );
$$;

-- staff = anyone who runs the institute (not learners/parents)create or replace function public.is_tenant_staff(t uuid)returns boolean language sql stable security definer set search_path = public as $$  select public.has_tenant_role(t, array['owner','admin','teacher','instructor','staff']::app_role[]);
$$;

-- ============================================================================
-- 5. ORGANIZATIONS  (schema now, features in Phase 2)
-- ============================================================================create table if not exists organizations (  id            uuid primary key default gen_random_uuid(),  tenant_id     uuid not null references tenants(id) on delete cascade,  name          text not null,  billing_email text,  gstin         text,  seats_total   int not null default 0,  created_at    timestamptz not null default now());
create table if not exists organization_members (  id              uuid primary key default gen_random_uuid(),  tenant_id       uuid not null references tenants(id) on delete cascade,  organization_id uuid not null references organizations(id) on delete cascade,  user_id         uuid not null references auth.users(id) on delete cascade,  is_manager      boolean not null default false,  seat_assigned_at timestamptz,  unique (organization_id, user_id));

-- ============================================================================
-- 6. CONTENT
-- ============================================================================create table if not exists courses (  id             uuid primary key default gen_random_uuid(),  tenant_id      uuid not null references tenants(id) on delete cascade,  title          text not null,  slug           text not null,  subtitle       text,  description    text,  thumbnail_url  text,  language       text default 'en',  status         content_status not null default 'draft',  price_minor    bigint not null default 0,  compare_at_minor bigint,  currency       char(3) not null default 'INR',  is_free        boolean not null default false,  seller_id      uuid references auth.users(id),   
-- instructor who owns/earns from it;
 null = tenant  seo            jsonb not null default '{}'::jsonb, 
-- {title, description, keywords, og_image, canonical}  created_at     timestamptz not null default now(),  unique (tenant_id, slug));
create index if not exists idx_courses_tenant on courses(tenant_id);
create table if not exists course_sections (  id         uuid primary key default gen_random_uuid(),  tenant_id  uuid not null references tenants(id) on delete cascade,  course_id  uuid not null references courses(id) on delete cascade,  title      text not null,  position   int not null default 0);
create table if not exists lessons (  id             uuid primary key default gen_random_uuid(),  tenant_id      uuid not null references tenants(id) on delete cascade,  course_id      uuid not null references courses(id) on delete cascade,  section_id     uuid references course_sections(id) on delete set null,  title          text not null,  kind           text not null default 'video',       
-- video|pdf|text|quiz|link|audio  video_asset_id text,                                 
-- Mux/Bunny asset id  duration_sec   int,  file_url       text,  body           text,  is_free_preview boolean not null default false,  drip_days      int,                                  
-- release N days after enrolment  drip_date      timestamptz,  position       int not null default 0,  status         content_status not null default 'draft',  created_at     timestamptz not null default now());
create index if not exists idx_lessons_course on lessons(course_id);
create table if not exists lesson_progress (  id           uuid primary key default gen_random_uuid(),  tenant_id    uuid not null references tenants(id) on delete cascade,  lesson_id    uuid not null references lessons(id) on delete cascade,  user_id      uuid not null references auth.users(id) on delete cascade,  seconds_watched int not null default 0,  completed_at timestamptz,  updated_at   timestamptz not null default now(),  unique (lesson_id, user_id));
create table if not exists bundles (  id          uuid primary key default gen_random_uuid(),  tenant_id   uuid not null references tenants(id) on delete cascade,  title       text not null,  slug        text not null,  description text,  price_minor bigint not null default 0,  currency    char(3) not null default 'INR',  status      content_status not null default 'draft',  seo         jsonb not null default '{}'::jsonb,  unique (tenant_id, slug));
create table if not exists bundle_items (  bundle_id uuid not null references bundles(id) on delete cascade,  course_id uuid not null references courses(id) on delete cascade,  primary key (bundle_id, course_id));

-- ============================================================================
-- 7. BATCHES & ENROLMENT
-- ============================================================================create table if not exists batches (  id          uuid primary key default gen_random_uuid(),  tenant_id   uuid not null references tenants(id) on delete cascade,  course_id   uuid references courses(id) on delete set null,  name        text not null,  starts_on   date,  ends_on     date,  capacity    int,  faculty_id  uuid references auth.users(id),  schedule    jsonb not null default '{}'::jsonb,  status      content_status not null default 'published',  created_at  timestamptz not null default now());
create table if not exists enrollments (  id              uuid primary key default gen_random_uuid(),  tenant_id       uuid not null references tenants(id) on delete cascade,  user_id         uuid not null references auth.users(id) on delete cascade,  course_id       uuid references courses(id) on delete cascade,  batch_id        uuid references batches(id) on delete set null,  organization_id uuid references organizations(id) on delete set null, 
-- corporate seat  source          text default 'manual',             
-- manual|checkout|csv|org_seat  status          enrol_status not null default 'active',  started_at      timestamptz not null default now(),  expires_at      timestamptz,  unique (user_id, course_id, batch_id));
create index if not exists idx_enrollments_user on enrollments(user_id);
create index if not exists idx_enrollments_tenant on enrollments(tenant_id);

-- ============================================================================
-- 8. LIVE CLASSES & ATTENDANCE
-- ============================================================================create table if not exists live_sessions (  id            uuid primary key default gen_random_uuid(),  tenant_id     uuid not null references tenants(id) on delete cascade,  batch_id      uuid references batches(id) on delete cascade,  course_id     uuid references courses(id) on delete set null,  title         text not null,  provider      live_provider not null default 'zoom',  external_id   text,  join_url      text,  host_url      text,  starts_at     timestamptz not null,  duration_min  int not null default 60,  recording_url text,  created_by    uuid references auth.users(id),  created_at    timestamptz not null default now());
create table if not exists attendance (  id              uuid primary key default gen_random_uuid(),  tenant_id       uuid not null references tenants(id) on delete cascade,  live_session_id uuid references live_sessions(id) on delete cascade,  user_id         uuid not null references auth.users(id) on delete cascade,  joined_at       timestamptz,  left_at         timestamptz,  minutes         int default 0,  marked_manually boolean not null default false,  unique (live_session_id, user_id));

-- ============================================================================
-- 9. CONSULTATIONS / 1:1 BOOKING
-- ============================================================================create table if not exists session_types (  id            uuid primary key default gen_random_uuid(),  tenant_id     uuid not null references tenants(id) on delete cascade,  host_id       uuid not null references auth.users(id) on delete cascade,  title         text not null,  description   text,  duration_min  int not null default 30,  price_minor   bigint not null default 0,  currency      char(3) not null default 'INR',  capacity      int not null default 1,            
-- 1 = one-to-one  buffer_min    int not null default 10,  is_active     boolean not null default true,  created_at    timestamptz not null default now());
create table if not exists availability_rules (  id          uuid primary key default gen_random_uuid(),  tenant_id   uuid not null references tenants(id) on delete cascade,  host_id     uuid not null references auth.users(id) on delete cascade,  weekday     int not null check (weekday between 0 and 6),   
-- 0 = Sunday  start_time  time not null,  end_time    time not null,  timezone    text not null default 'Asia/Kolkata',  valid_from  date,  valid_until date);
create table if not exists availability_blocks (          
-- holidays / one-off blocks  id         uuid primary key default gen_random_uuid(),  tenant_id  uuid not null references tenants(id) on delete cascade,  host_id    uuid not null references auth.users(id) on delete cascade,  starts_at  timestamptz not null,  ends_at    timestamptz not null,  reason     text);
create table if not exists bookings (  id              uuid primary key default gen_random_uuid(),  tenant_id       uuid not null references tenants(id) on delete cascade,  session_type_id uuid not null references session_types(id) on delete restrict,  host_id         uuid not null references auth.users(id),  learner_id      uuid not null references auth.users(id),  starts_at       timestamptz not null,  ends_at         timestamptz not null,  status          booking_status not null default 'pending_payment',  provider        live_provider not null default 'zoom',  join_url        text,  order_id        uuid,                               
-- set after payment  intake_answers  jsonb,  host_notes      text,  shared_summary  text,  cancelled_reason text,  created_at      timestamptz not null default now());

-- prevents double-booking the same host for the same slotcreate unique index if not exists uniq_booking_host_slot  on bookings(host_id, starts_at) where status in ('confirmed','pending_payment');
create index if not exists idx_bookings_learner on bookings(learner_id);

-- ============================================================================
-- 10. ASSESSMENT
-- ============================================================================create table if not exists questions (  id            uuid primary key default gen_random_uuid(),  tenant_id     uuid not null references tenants(id) on delete cascade,  kind          question_type not null default 'mcq_single',  body          text not null,  options       jsonb,                                
-- [{id,text,image_url}]  correct       jsonb,                                
-- ["a"] | {"min":1.2,"max":1.4}  explanation   text,  solution_video_url text,  marks         numeric(6,2) not null default 1,  negative_marks numeric(6,2) not null default 0,  difficulty    text default 'medium',                
-- easy|medium|hard  subject       text,  topic         text,  exam_tag      text,                                 
-- 'UPSC Prelims','NEET', ...  year          int,  language      text default 'en',  created_by    uuid references auth.users(id),  ai_generated  boolean not null default false,  reviewed      boolean not null default false,  created_at    timestamptz not null default now());
create index if not exists idx_questions_tenant_topic on questions(tenant_id, subject, topic);
create table if not exists tests (  id             uuid primary key default gen_random_uuid(),  tenant_id      uuid not null references tenants(id) on delete cascade,  course_id      uuid references courses(id) on delete set null,  batch_id       uuid references batches(id) on delete set null,  title          text not null,  instructions   text,  pattern        text,                                
-- 'UPSC_PRELIMS','NEET','CUSTOM'  total_minutes  int not null default 60,  opens_at       timestamptz,  closes_at      timestamptz,  max_attempts   int not null default 1,  shuffle        boolean not null default true,  show_results   text not null default 'immediate',   
-- immediate|after_close|manual  status         content_status not null default 'draft',  created_at     timestamptz not null default now());
create table if not exists test_sections (  id         uuid primary key default gen_random_uuid(),  tenant_id  uuid not null references tenants(id) on delete cascade,  test_id    uuid not null references tests(id) on delete cascade,  title      text not null,  minutes    int,  position   int not null default 0);
create table if not exists test_questions (  id          uuid primary key default gen_random_uuid(),  tenant_id   uuid not null references tenants(id) on delete cascade,  test_id     uuid not null references tests(id) on delete cascade,  section_id  uuid references test_sections(id) on delete set null,  question_id uuid not null references questions(id) on delete restrict,  position    int not null default 0,  marks_override numeric(6,2),  unique (test_id, question_id));
create table if not exists attempts (  id            uuid primary key default gen_random_uuid(),  tenant_id     uuid not null references tenants(id) on delete cascade,  test_id       uuid not null references tests(id) on delete cascade,  user_id       uuid not null references auth.users(id) on delete cascade,  status        attempt_status not null default 'in_progress',  started_at    timestamptz not null default now(),  submitted_at  timestamptz,  score         numeric(8,2),  max_score     numeric(8,2),  percentile    numeric(5,2),  rank          int,  time_spent_sec int,  tab_switches  int not null default 0);
create index if not exists idx_attempts_user_test on attempts(user_id, test_id);
create table if not exists attempt_answers (  id          uuid primary key default gen_random_uuid(),  tenant_id   uuid not null references tenants(id) on delete cascade,  attempt_id  uuid not null references attempts(id) on delete cascade,  question_id uuid not null references questions(id) on delete restrict,  response    jsonb,  is_correct  boolean,  marks_awarded numeric(6,2),  marked_for_review boolean not null default false,  time_spent_sec int default 0,  client_seq  bigint not null default 0,              
-- for idempotent autosave  updated_at  timestamptz not null default now(),  unique (attempt_id, question_id));

-- ============================================================================
-- 11. COMMERCE  —  APPEND-ONLY LEDGER
--  Amounts are INTEGER MINOR UNITS (paise / cents). Never float.
--  Never UPDATE or DELETE rows in payments, refunds, payouts, wallet_entries.
-- ============================================================================create table if not exists coupons (  id             uuid primary key default gen_random_uuid(),  tenant_id      uuid not null references tenants(id) on delete cascade,  code           text not null,  kind           text not null default 'percent',     
-- percent | fixed  value          numeric(8,2) not null,  max_redemptions int,  redeemed_count int not null default 0,  min_order_minor bigint default 0,  applies_to     jsonb,                               
-- {course_ids:[], bundle_ids:[], all:true}  starts_at      timestamptz,  ends_at        timestamptz,  is_active      boolean not null default true,  unique (tenant_id, code));
create table if not exists orders (  id            uuid primary key default gen_random_uuid(),  tenant_id     uuid not null references tenants(id) on delete cascade,  buyer_id      uuid references auth.users(id),  organization_id uuid references organizations(id),  
-- corporate purchase  status        order_status not null default 'pending',  subtotal_minor bigint not null default 0,  discount_minor bigint not null default 0,  tax_minor     bigint not null default 0,  total_minor   bigint not null default 0,  currency      char(3) not null default 'INR',  coupon_id     uuid references coupons(id),  invoice_no    text,  notes         jsonb not null default '{}'::jsonb,  created_at    timestamptz not null default now());
create index if not exists idx_orders_buyer on orders(buyer_id);

-- EVERY line carries seller_id and commission_rate, even at 100% to the tenant.
-- This is what makes the instructor marketplace additive in Phase 2.create table if not exists order_items (  id              uuid primary key default gen_random_uuid(),  tenant_id       uuid not null references tenants(id) on delete cascade,  order_id        uuid not null references orders(id) on delete cascade,  item_type       text not null,                      
-- course|bundle|booking|fee_installment|subscription  course_id       uuid references courses(id),  bundle_id       uuid references bundles(id),  booking_id      uuid references bookings(id),  title           text not null,  qty             int not null default 1,  unit_price_minor bigint not null,  total_minor     bigint not null,  seller_id       uuid references auth.users(id),     
-- null = the tenant itself  commission_rate numeric(5,2) not null default 0,    
-- % retained by the tenant/platform  commission_minor bigint not null default 0,  seller_earning_minor bigint not null default 0);
create table if not exists payments (  id                 uuid primary key default gen_random_uuid(),  tenant_id          uuid not null references tenants(id) on delete cascade,  order_id           uuid references orders(id) on delete set null,  gateway            text not null default 'razorpay',   
-- razorpay|stripe|offline  gateway_payment_id text,  gateway_order_id   text,  amount_minor       bigint not null,  currency           char(3) not null default 'INR',  status             pay_status not null default 'created',  method             text,  paid_at            timestamptz,  raw                jsonb,  created_at         timestamptz not null default now());

-- idempotency: a retried webhook cannot create a second payment rowcreate unique index if not exists uniq_payment_gateway_id  on payments(gateway, gateway_payment_id) where gateway_payment_id is not null;
create table if not exists refunds (  id            uuid primary key default gen_random_uuid(),  tenant_id     uuid not null references tenants(id) on delete cascade,  payment_id    uuid not null references payments(id) on delete restrict,  order_id      uuid references orders(id),  amount_minor  bigint not null,                      
-- positive number;
 it is a refund by type  reason        text,  to_wallet     boolean not null default false,  gateway_refund_id text,  created_by    uuid references auth.users(id),  created_at    timestamptz not null default now());
create table if not exists wallet_entries (  id           uuid primary key default gen_random_uuid(),  tenant_id    uuid not null references tenants(id) on delete cascade,  user_id      uuid not null references auth.users(id) on delete cascade,  amount_minor bigint not null,                       
-- signed: + credit, - debit  currency     char(3) not null default 'INR',  reason       text not null,  ref_type     text,  ref_id       uuid,  expires_at   timestamptz,  created_at   timestamptz not null default now());

-- Balance = select coalesce(sum(amount_minor),0) from wallet_entries where user_id=...
-- NEVER store a balance column.create table if not exists payouts (                   
-- Phase 2, schema now  id            uuid primary key default gen_random_uuid(),  tenant_id     uuid not null references tenants(id) on delete cascade,  seller_id     uuid not null references auth.users(id),  amount_minor  bigint not null,  currency      char(3) not null default 'INR',  status        text not null default 'requested',    
-- requested|approved|paid|failed  gateway_payout_id text,  period_start  date,  period_end    date,  created_at    timestamptz not null default now(),  paid_at       timestamptz);

-- 
--
-- Fees (instalment plans for institutes) 
--
--
--
--
--
--
--
--
--
--
--
--
--
--
---create table if not exists fee_plans (  id          uuid primary key default gen_random_uuid(),  tenant_id   uuid not null references tenants(id) on delete cascade,  name        text not null,  course_id   uuid references courses(id),  batch_id    uuid references batches(id),  total_minor bigint not null,  currency    char(3) not null default 'INR',  is_active   boolean not null default true);
create table if not exists fee_installments (  id            uuid primary key default gen_random_uuid(),  tenant_id     uuid not null references tenants(id) on delete cascade,  fee_plan_id   uuid not null references fee_plans(id) on delete cascade,  user_id       uuid references auth.users(id) on delete cascade,  label         text not null,  amount_minor  bigint not null,  due_on        date not null,  paid_order_id uuid references orders(id),  paid_at       timestamptz);
create index if not exists idx_fee_inst_user on fee_installments(user_id, due_on);

-- ============================================================================
-- 12. SUPPORT, COMMUNICATION, CERTIFICATES, AI, AUDIT
-- ============================================================================create table if not exists support_tickets (  id          uuid primary key default gen_random_uuid(),  tenant_id   uuid not null references tenants(id) on delete cascade,  raised_by   uuid not null references auth.users(id) on delete cascade,  assigned_to uuid references auth.users(id),  subject     text not null,  category    text,  priority    text not null default 'normal',  status      ticket_status not null default 'open',  first_response_at timestamptz,  resolved_at timestamptz,  created_at  timestamptz not null default now());
create table if not exists ticket_messages (  id         uuid primary key default gen_random_uuid(),  tenant_id  uuid not null references tenants(id) on delete cascade,  ticket_id  uuid not null references support_tickets(id) on delete cascade,  author_id  uuid not null references auth.users(id),  body       text not null,  is_internal boolean not null default false,  attachments jsonb,  created_at timestamptz not null default now());
create table if not exists doubts (  id         uuid primary key default gen_random_uuid(),  tenant_id  uuid not null references tenants(id) on delete cascade,  lesson_id  uuid references lessons(id) on delete cascade,  course_id  uuid references courses(id) on delete cascade,  asked_by   uuid not null references auth.users(id) on delete cascade,  body       text not null,  image_url  text,  ai_answer  text,  ai_confidence numeric(4,3),  ai_sources jsonb,  resolved   boolean not null default false,  created_at timestamptz not null default now());
create table if not exists doubt_replies (  id         uuid primary key default gen_random_uuid(),  tenant_id  uuid not null references tenants(id) on delete cascade,  doubt_id   uuid not null references doubts(id) on delete cascade,  author_id  uuid not null references auth.users(id),  body       text not null,  created_at timestamptz not null default now());
create table if not exists announcements (  id         uuid primary key default gen_random_uuid(),  tenant_id  uuid not null references tenants(id) on delete cascade,  batch_id   uuid references batches(id) on delete cascade,  title      text not null,  body       text not null,  attachments jsonb,  created_by uuid references auth.users(id),  created_at timestamptz not null default now());
create table if not exists notifications (  id         uuid primary key default gen_random_uuid(),  tenant_id  uuid not null references tenants(id) on delete cascade,  user_id    uuid not null references auth.users(id) on delete cascade,  title      text not null,  body       text,  deep_link  text,  read_at    timestamptz,  created_at timestamptz not null default now());
create index if not exists idx_notifications_user on notifications(user_id, read_at);
create table if not exists certificates (  id          uuid primary key default gen_random_uuid(),  tenant_id   uuid not null references tenants(id) on delete cascade,  user_id     uuid not null references auth.users(id) on delete cascade,  course_id   uuid references courses(id),  test_id     uuid references tests(id),  serial      text unique not null,  issued_at   timestamptz not null default now(),  expires_at  timestamptz,  pdf_url     text,  verify_code text unique not null);
create table if not exists ai_usage (  id           uuid primary key default gen_random_uuid(),  tenant_id    uuid not null references tenants(id) on delete cascade,  user_id      uuid references auth.users(id),  feature      text not null,                 
-- question_gen|doubt_solver|insights  provider     text,  model        text,  input_tokens int default 0,  output_tokens int default 0,  credits_used int not null default 1,  created_at   timestamptz not null default now());

-- vector store for the RAG doubt-solvercreate table if not exists content_embeddings (  id         uuid primary key default gen_random_uuid(),  tenant_id  uuid not null references tenants(id) on delete cascade,  lesson_id  uuid references lessons(id) on delete cascade,  chunk      text not null,  embedding  vector(1536),  created_at timestamptz not null default now());
create table if not exists audit_log (  id         uuid primary key default gen_random_uuid(),  tenant_id  uuid references tenants(id) on delete cascade,  actor_id   uuid references auth.users(id),  action     text not null,  entity     text,  entity_id  uuid,  diff       jsonb,  ip         inet,  created_at timestamptz not null default now());

-- ============================================================================
-- 13. ROW LEVEL SECURITY
--  Pattern A (staff data): visible to any member of the tenant;
 writable by staff.
--  Pattern B (personal data): learners see ONLY their own rows;
 staff see all.
-- ============================================================================
-- enable RLS everywheredo $$declare t text;
begin  foreach t in array array[    'tenants','super_admins','profiles','memberships','organizations','organization_members',    'courses','course_sections','lessons','lesson_progress','bundles','bundle_items',    'batches','enrollments','live_sessions','attendance',    'session_types','availability_rules','availability_blocks','bookings',    'questions','tests','test_sections','test_questions','attempts','attempt_answers',    'coupons','orders','order_items','payments','refunds','wallet_entries','payouts',    'fee_plans','fee_installments',    'support_tickets','ticket_messages','doubts','doubt_replies','announcements',    'notifications','certificates','ai_usage','content_embeddings','audit_log','plans'  ]  loop    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- 
--
-- platform 
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--drop policy if exists p_tenants_read on tenants;
create policy p_tenants_read on tenants for select  using (public.is_super_admin() or id in (select public.user_tenant_ids()));
drop policy if exists p_tenants_write on tenants;
create policy p_tenants_write on tenants for all  using (public.is_super_admin() or public.has_tenant_role(id, array['owner','admin']::app_role[]))  with check (public.is_super_admin() or public.has_tenant_role(id, array['owner','admin']::app_role[]));
drop policy if exists p_plans_read on plans;
create policy p_plans_read on plans for select using (true);
drop policy if exists p_super on super_admins;
create policy p_super on super_admins for select using (public.is_super_admin());

-- 
--
-- identity 
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--
--drop policy if exists p_profiles_self on profiles;
create policy p_profiles_self on profiles for all  using (id = auth.uid() or public.is_super_admin()         or exists (select 1 from memberships m1 join memberships m2 on m1.tenant_id = m2.tenant_id                    where m1.user_id = auth.uid() and m2.user_id = profiles.id                      and public.is_tenant_staff(m1.tenant_id)))  with check (id = auth.uid() or public.is_super_admin());
drop policy if exists p_memberships on memberships;
create policy p_memberships on memberships for select  using (user_id = auth.uid() or public.is_super_admin() or public.is_tenant_staff(tenant_id));
drop policy if exists p_memberships_write on memberships;
create policy p_memberships_write on memberships for all  using (public.is_super_admin() or public.has_tenant_role(tenant_id, array['owner','admin']::app_role[]))  with check (public.is_super_admin() or public.has_tenant_role(tenant_id, array['owner','admin']::app_role[]));

-- 
--
-- Pattern A: tenant-wide readable, staff-writable 
--
--
--
--
--
--
--
--
--
---do $$declare t text;
begin  foreach t in array array[    'organizations','courses','course_sections','lessons','bundles','batches',    'live_sessions','session_types','availability_rules','availability_blocks',    'questions','tests','test_sections','test_questions','coupons',    'fee_plans','announcements','content_embeddings'  ]  loop    execute format('drop policy if exists p_%1$s_read on %1$I', t);
    execute format(      'create policy p_%1$s_read on %1$I for select         using (public.is_super_admin() or tenant_id in (select public.user_tenant_ids()))', t);
    execute format('drop policy if exists p_%1$s_write on %1$I', t);
    execute format(      'create policy p_%1$s_write on %1$I for all         using (public.is_super_admin() or public.is_tenant_staff(tenant_id))         with check (public.is_super_admin() or public.is_tenant_staff(tenant_id))', t);
  end loop;
end $$;

-- bundle_items has no tenant_id of its owndrop policy if exists p_bundle_items on bundle_items;
create policy p_bundle_items on bundle_items for all  using (exists (select 1 from bundles b where b.id = bundle_id and b.tenant_id in (select public.user_tenant_ids())))  with check (exists (select 1 from bundles b where b.id = bundle_id and public.is_tenant_staff(b.tenant_id)));

-- 
--
-- Pattern B: learners see ONLY their own rows 
--
--
--
--
--
--
--
--
--
--
--
--
--- column holding the owning user differs per tabledo $$declare r record;
begin  for r in select * from (values      ('enrollments','user_id'),      ('lesson_progress','user_id'),      ('attendance','user_id'),       ('attempts','user_id'),      ('orders','buyer_id'),          ('wallet_entries','user_id'),      ('fee_installments','user_id'), ('notifications','user_id'),      ('certificates','user_id'),     ('organization_members','user_id'),      ('ai_usage','user_id')    ) as v(tbl, col)  loop    execute format('drop policy if exists p_%1$s_own on %1$I', r.tbl);
    execute format(      'create policy p_%1$s_own on %1$I for select         using (public.is_super_admin()                or %2$I = auth.uid()                or public.is_tenant_staff(tenant_id))', r.tbl, r.col);
    execute format('drop policy if exists p_%1$s_mod on %1$I', r.tbl);
    execute format(      'create policy p_%1$s_mod on %1$I for all         using (public.is_super_admin() or public.is_tenant_staff(tenant_id))         with check (public.is_super_admin() or public.is_tenant_staff(tenant_id))', r.tbl);
  end loop;
end $$;

-- bookings: learner OR host may see;
 learner may createdrop policy if exists p_bookings_read on bookings;
create policy p_bookings_read on bookings for select  using (public.is_super_admin() or learner_id = auth.uid() or host_id = auth.uid()         or public.is_tenant_staff(tenant_id));
drop policy if exists p_bookings_insert on bookings;
create policy p_bookings_insert on bookings for insert  with check (tenant_id in (select public.user_tenant_ids()) and learner_id = auth.uid());
drop policy if exists p_bookings_update on bookings;
create policy p_bookings_update on bookings for update  using (host_id = auth.uid() or public.is_tenant_staff(tenant_id))  with check (host_id = auth.uid() or public.is_tenant_staff(tenant_id));

-- attempt_answers: via the parent attemptdrop policy if exists p_attempt_answers on attempt_answers;
create policy p_attempt_answers on attempt_answers for all  using (exists (select 1 from attempts a where a.id = attempt_id                 and (a.user_id = auth.uid() or public.is_tenant_staff(a.tenant_id))))  with check (exists (select 1 from attempts a where a.id = attempt_id                 and (a.user_id = auth.uid() or public.is_tenant_staff(a.tenant_id))));

-- order_items: via the parent orderdrop policy if exists p_order_items on order_items;
create policy p_order_items on order_items for select  using (exists (select 1 from orders o where o.id = order_id                 and (o.buyer_id = auth.uid() or public.is_tenant_staff(o.tenant_id))));

-- payments / refunds / payouts: READ ONLY from the client. Writes happen
-- server-side with the service-role key inside Edge Functions.drop policy if exists p_payments_read on payments;
create policy p_payments_read on payments for select  using (public.is_super_admin() or public.is_tenant_staff(tenant_id)         or exists (select 1 from orders o where o.id = order_id and o.buyer_id = auth.uid()));
drop policy if exists p_refunds_read on refunds;
create policy p_refunds_read on refunds for select  using (public.is_super_admin() or public.is_tenant_staff(tenant_id));
drop policy if exists p_payouts_read on payouts;
create policy p_payouts_read on payouts for select  using (public.is_super_admin() or seller_id = auth.uid() or public.is_tenant_staff(tenant_id));

-- support & doubts: author or staffdrop policy if exists p_tickets on support_tickets;
create policy p_tickets on support_tickets for all  using (public.is_super_admin() or raised_by = auth.uid() or public.is_tenant_staff(tenant_id))  with check (tenant_id in (select public.user_tenant_ids()));
drop policy if exists p_ticket_msgs on ticket_messages;
create policy p_ticket_msgs on ticket_messages for all  using (exists (select 1 from support_tickets t where t.id = ticket_id                 and (t.raised_by = auth.uid() or public.is_tenant_staff(t.tenant_id)))         and (not is_internal or public.is_tenant_staff(tenant_id)))  with check (tenant_id in (select public.user_tenant_ids()));
drop policy if exists p_doubts on doubts;
create policy p_doubts on doubts for all  using (public.is_super_admin() or asked_by = auth.uid() or public.is_tenant_staff(tenant_id))  with check (tenant_id in (select public.user_tenant_ids()));
drop policy if exists p_doubt_replies on doubt_replies;
create policy p_doubt_replies on doubt_replies for all  using (tenant_id in (select public.user_tenant_ids()))  with check (tenant_id in (select public.user_tenant_ids()));
drop policy if exists p_audit on audit_log;
create policy p_audit on audit_log for select  using (public.is_super_admin() or public.has_tenant_role(tenant_id, array['owner','admin']::app_role[]));

-- ============================================================================
-- 14. GUARDS — enforce the append-only ledger at the database level
-- ============================================================================create or replace function public.block_mutation()returns trigger language plpgsql as $$begin  raise exception 'Table % is append-only. Create a new entry instead of modifying.', tg_table_name;
end $$;
drop trigger if exists t_payments_immutable on payments;
create trigger t_payments_immutable before delete on payments  for each row execute function public.block_mutation();
drop trigger if exists t_refunds_immutable on refunds;
create trigger t_refunds_immutable before update or delete on refunds  for each row execute function public.block_mutation();
drop trigger if exists t_wallet_immutable on wallet_entries;
create trigger t_wallet_immutable before update or delete on wallet_entries  for each row execute function public.block_mutation();

-- ============================================================================
-- 15. CONVENIENCE VIEWS
-- ============================================================================create or replace view v_wallet_balance as  select tenant_id, user_id, currency, sum(amount_minor) as balance_minor  from wallet_entries  where expires_at is null or expires_at > now()  group by tenant_id, user_id, currency;
create or replace view v_seller_earnings as  select oi.tenant_id, oi.seller_id, o.currency,         sum(oi.seller_earning_minor) as earned_minor,         count(*) as items_sold  from order_items oi  join orders o on o.id = oi.order_id  where o.status = 'paid' and oi.seller_id is not null  group by oi.tenant_id, oi.seller_id, o.currency;

-- ============================================================================
-- 16. SEED — one test tenant so you can build against real data
-- ============================================================================insert into plans (id,name,price_minor,interval,max_learners,max_storage_gb,ai_credits,flags) values ('creator','Creator',99900,'month',100,25,500,'{"storefront":true,"consultations":true,"batches":false,"branded_app":false}'), ('starter','Starter',249900,'month',200,50,1000,'{"storefront":true,"consultations":true,"batches":true,"branded_app":false}'), ('growth','Growth',599900,'month',1000,250,5000,'{"storefront":true,"consultations":true,"batches":true,"branded_app":true,"support_desk":true}'), ('pro','Pro',1199900,'month',3000,1000,20000,'{"storefront":true,"consultations":true,"batches":true,"branded_app":true,"support_desk":true,"organizations":true,"marketplace":true}')on conflict (id) do nothing;
insert into tenants (slug,name,pack,tier,status,plan_id,branding,flags) values ('demo-academy','Demo Academy','exam_prep','growth','active','growth',  '{"primary":"#1F3A5F","accent":"#0E7C7B","logo_url":null}',  '{"storefront":true,"consultations":true,"batches":true,"support_desk":true}')on conflict (slug) do nothing;

-- After creating your first user in Supabase Auth, run:
--   insert into profiles (id, full_name, email) values ('<auth-user-uuid>','Tajinder Siingh','you@example.com');

--   insert into memberships (tenant_id, user_id, role)
--     select id, '<auth-user-uuid>', 'owner' from tenants where slug='demo-academy';

--   insert into super_admins (user_id) values ('<auth-user-uuid>');

-- ============================================================================
-- END
-- ============================================================================6. MVP FEATURE SCOPEThis is everything the first sellable release contains. Nothing outside this list gets built now.6.1 Super Admin console (D-Axis only, at /admin)Tenant list with search and filter. Create a tenant: name, auto-generated unique slug, pack, plan, currency, timezone, billing email — applying the plan’s default flags on save. Tenant detail with tabs for overview, feature flags, quotas, branding (logo upload, colour pickers, custom domain), usage (learners, courses, storage, AI credits this month) and a danger zone for suspend and cancel requiring typed confirmation. Plans CRUD. Impersonation that logs to audit_log and shows a persistent banner. A global announcement broadcast to all tenant admins. An onboarding checklist template per pack.Every destructive action writes to audit_log.6.2 Tenant setup and brandingSelf-serve sign-up with a 14-day trial and a guided onboarding checklist. Branding: logo, colours, favicon, email sender name. Custom domain with automatic SSL. Institute profile, GSTIN, billing email, timezone, currency.6.3 Public storefront (unauthenticated, resolved by subdomain or custom domain)Home page with tenant branding, hero, featured courses, categories, call to action. Course catalogue with search, category and price filters, and sort. Course detail page: title, subtitle, description, curriculum preview with free lessons playable and the rest locked, instructor profile, price, enrol button, FAQ. Bundle detail pages. Instructor profile pages showing bio, credentials, courses and bookable session types. Blog with list and post pages. Standard pages generated per tenant: About, Contact, FAQ, Support, Privacy, Terms, Refund Policy, Cookie Policy. Site-wide search across courses, lesson titles and blog posts.SEO is a hard requirement here, not a nice-to-have. Course and bundle pages must be server-rendered with per-page title, meta description and keywords read from the seo JSONB column;
 Open Graph and Twitter card tags including the social image;
 JSON-LD structured data (Course on course pages, Person on instructor pages, Article on blog posts, Organization on home);
 canonical URLs;
 and a generated sitemap.xml and robots.txt per tenant. Only published courses and bundles appear publicly. For an independent expert selling their own course, this page is the sales page.6.4 Course and content managementCourse hierarchy: course, then sections, then lessons. Drag-and-drop reordering that persists the position column. Lesson kinds: video, PDF, text, link, audio. Per lesson: title, kind, file or video upload, duration, free-preview toggle, drip settings (release N days after enrolment, or on a fixed date), status.Video: upload, DRM-protected streaming, dynamic watermark carrying the learner’s name and masked phone number, screen-capture blocking. Signed, short-lived playback tokens minted server-side only after confirming the user has an active enrolment covering that lesson and that any drip rule has elapsed. Never expose a raw unsigned video URL anywhere, including in network responses. YouTube and Vimeo embeds for customers already hosting elsewhere. Watermarked PDF viewer with download control.Bulk upload: drop many files, map them to sections, create lessons in one action. A tenant-level content library reusable across courses. Course bundles: pick several courses, set a bundle price, landing page and SEO fields.Prices are entered in rupees in the form and stored as integer paise. Show the conversion in the form so there is no ambiguity.6.5 Learners, batches and admissionsLearner profiles with personal and guardian details, documents and photo. Batches with course, faculty, schedule, capacity and dates. Enrolment manually, by CSV bulk import, or through self-serve checkout. CSV import must handle 2,000 rows with column mapping, a validation preview and a per-row error report. A light enquiry-to-admission CRM: capture from the storefront form, stages (new, contacted, interested, converted, lost), follow-up notes, click-to-WhatsApp, convert to student. Online attendance from live-class events and lesson completion. Lifecycle status: active, paused, completed, alumni.Students list with search, filter and CSV export. Student detail showing profile, enrolments, attendance, test history, fee ledger, orders, support tickets and notes.6.6 Live classesConnect the tenant’s own Zoom account by OAuth, with tokens stored server-side only. Schedule a live class from a batch: title, date and time, duration, provider, recurring option — creating the meeting through the Zoom API and storing the external id, join URL and host URL. Calendar views (month, week, list) per batch, teacher and learner, rendered in each viewer’s own timezone, with ICS export. A join button that activates ten minutes before the start and is visible only to learners enrolled in that batch. Attendance captured from Zoom participant joined and left webhooks, with manual override. Recordings pulled in when ready and surfaced as a lesson. Reminders at 24 hours, 1 hour and 10 minutes before.Google Meet and YouTube Live accept a manually pasted link in this release.6.7 Consultations and 1:1 session bookingThis is a primary revenue feature, not an add-on. A doctor, an IELTS trainer or a UPSC mentor sells their time through it.Host side: session types with title, description, duration, price, currency, capacity and buffer minutes. Recurring weekly availability per weekday in the host’s timezone, plus one-off blocks for holidays. A bookings view showing upcoming and past sessions with learner details, join link, intake answers, private notes and a shared summary.Learner side: a public booking page per host, also reachable from the instructor profile. Slots computed from availability rules, minus blocks, minus existing bookings, plus buffer, respecting the session duration — rendered in the learner’s own timezone with the timezone named explicitly on screen. Pick a session type, pick a slot, pay through the normal checkout (an order line of type booking), receive confirmation. A free session type skips payment and confirms immediately.Server side: on payment confirmation set the booking to confirmed, generate a Zoom meeting for that slot, store the join URL, and notify both parties. Reschedule and cancellation rules per tenant (for example, free cancellation more than 24 hours ahead), with refund to wallet or forfeit per the tenant setting. No-show marking. Reminders at 24 hours and 1 hour before.Two correctness requirements. Double-booking must be impossible — the unique index on (host_id, starts_at) exists, so handle the conflict gracefully and tell the learner the slot was just taken. And confirmation must be idempotent: a repeated webhook must never create a second booking or a second Zoom meeting.6.8 Assessment and test seriesQuestion bank supporting single and multiple choice, numeric with a tolerance range, true/false, fill-in-the-blank, match and subjective upload. Each question tagged by exam, subject, topic, difficulty, year and language, with marks, negative marks, explanation and an optional solution video. Rich text with image upload and mathematical notation rendering for physics, chemistry and maths. Bulk import from Excel or CSV with a documented column template, validation preview, per-row errors and commit.Test builder: title, instructions, pattern, total minutes, open and close window, maximum attempts, shuffle, and when to show results. Sections with their own time limits. Add questions by picking from the bank or by rule, for example twenty random medium questions from a topic. Per-question marks override. A live preview showing total marks and expected duration. Exam-pattern presets that pre-fill sections, marks and negative marking for UPSC Prelims, NEET, JEE Main, SSC CGL, IELTS Reading and Custom.Learner test player — the highest-risk component in the product:One question at a time with a palette sidebar colour-coded for not-visited, answered, marked-for-review and answered-and-markedA countdown timer, per section where sections have their own limitsSave & Next, Mark for Review, Clear ResponseFull-screen mode and a tab-switch counterA calculator where the pattern permits itAutosave: every answer change writes to attempt_answers with an incrementing client_seq. Upserts are idempotent on (attempt_id, question_id), and a lower sequence number never overwrites a higher one. Writes queue while offline and flush on reconnect. On refresh or disconnect the learner resumes exactly where they left off. The timer expiring auto-submits.Scoring runs server-side only, in an Edge Function, on submit: per-question marks, negative marking, total, then rank and percentile across all submitted attempts. Never compute a score in the browser.Results: score, accuracy, rank, percentile, time per question, a topic-wise breakdown chart, and a question-by-question review honouring the test’s show-results setting. Staff see all attempts, a leaderboard, question difficulty analysis and export. A subjective grading queue where staff apply a rubric, add feedback and set marks.6.9 Commerce, fees and paymentsCart holding courses and bundles, persisted for signed-in users. Coupon validation against the coupons table: active, within the date window, under the redemption limit, meeting the minimum order value, and applicable to the items in the cart. Guest checkout that creates an account and profile, then proceeds.Checkout must call a server-side Edge Function that recalculates every price from the database, revalidates the coupon, creates the order and order lines (setting seller_id from the course and commission_rate to zero for now), and creates the gateway order. The browser never determines an amount, and course access is never granted from the browser.Payment webhook, server-side, with signature verification — rejecting anything unsigned. Idempotent insert into payments using the unique index, so a duplicate delivery is a no-op returning 200. On capture: mark the order paid, create enrolments for each course (expanding bundles), confirm any linked booking, generate a sequential invoice number per tenant, and write to audit_log.Invoices: GST-compliant for Indian tenants with GSTIN, HSN/SAC and tax breakup;
 a plain commercial invoice without GST for international tenants. Stored in Supabase Storage and linked from the order.Fee plans with instalment schedules, validated so instalments sum to the total, assignable to a student or a whole batch. A fees dashboard with collected against due and an ageing table (0–30, 31–60, 61–90 and 90+ days overdue). A learner fee view with a Pay Now button and receipt downloads. A daily scheduled job queueing reminders for instalments due in 7 days, due today, and overdue by 3, 7 and 15 days.Refunds: staff enter a full or partial amount and a reason, choosing refund-to-source or refund-to-wallet. The function calls the gateway, writes a refunds row — never editing the payment — and updates the order status. Offline payments recorded as cash, cheque or bank transfer with a receipt series. Payment links shareable over WhatsApp for any course, fee or session.6.10 Communication and supportAnnouncements and a notice board at institute and batch level with attachments. In-app and web push notifications with deep links. WhatsApp, SMS and email through a pluggable provider module — do not scatter provider-specific calls across the codebase. Per-lesson doubt threads with teacher replies.A tenant-level support desk: learners raise tickets with subject, category, priority, message and attachments;
 staff get a queue with filters, assignment, replies, internal notes learners never see, canned replies, status transitions and response timers. Internal notes must be absent from the learner’s API response, not merely hidden in the interface.6.11 ReportsInstitute dashboard: active students, enrolments this month, revenue this month, fees overdue, upcoming live classes, upcoming consultations, open tickets, plus a six-month revenue chart. Learner progress reports. Test analytics by topic. Teacher and instructor activity. Fee collection and ageing. Commerce analytics: conversion rate, best sellers, coupon performance, abandoned carts, consultation utilisation. Everything exportable to Excel and PDF.Every figure must come from a real query. No placeholder numbers anywhere.6.12 AI features — exactly threeAll three go through one gateway module that checks the tenant’s remaining credits, routes to a provider from a config map, records usage in ai_usage, caches identical requests per tenant, and returns structured output. All API keys live server-side only. Tenant admins see credits used and remaining, with a hard stop and a top-up path when exhausted.Question and test generator. A teacher selects a lesson, uploads a PDF or pastes text, chooses question count, types, difficulty mix and exam pattern. The system generates questions with options, correct answers, explanations and suggested tags. Results land in a review queue, not the bank — the teacher edits, approves or rejects each one, and only approved questions are written with ai_generated = true, reviewed = true. Near-duplicates against the existing bank are flagged. Target: 30 questions from a PDF in under two minutes.Doubt-solver grounded in the tenant’s own content. Lesson text and PDFs are chunked and embedded into content_embeddings by a background job. A learner asks in text or photographs a problem;
 the system retrieves the most relevant chunks for that tenant only — the tenant filter on vector search is mandatory and is a security control — and answers using only that content, showing which lessons the answer came from as clickable citations. Below a confidence threshold, or on “Ask a teacher”, it routes to the teacher’s queue. English, Hindi and Hinglish input must work. Teachers can reply and can mark an AI answer wrong, which removes it.Performance insights and study plan. A nightly job computes per learner: topic-wise accuracy, trend over the last five tests, weak topics, time management (fast-and-wrong versus slow-and-right) and a predicted score band. An AI-written summary and a week-by-week revision plan citing specific lessons from that institute’s own content. Learners see their weak areas with recommended lessons;
 teachers see a batch-level topic heatmap.6.13 Security and complianceRole-based access control with system roles per tenant. Row-level security on every table with an audit log. Device limits per learner and forced logout. Two-factor for admins, OTP login for learners. DRM, watermarking, screenshot and recording blocking. Consent capture at sign-up, guardian consent for learners recorded as under 18, data export and right to erasure. Daily backups with point-in-time recovery. Rate limiting on auth, checkout, booking and AI endpoints.7. BUILD ORDEROne stage per session. Let it finish, run the stage’s checks in Section 8, then move on. If a check fails, describe the symptom, not the fix: “When I sign in as a teacher of Institute A I can see Institute B’s courses. Fix the data access so this is impossible.”StageWhat to ask forDepends on1. FoundationSupabase client with the anon key only. Email/password and phone OTP auth, sign-up creating a profiles row. Tenant resolution from memberships with a picker when a user belongs to more than one, held in React context, not localStorage. A useRole() hook and <RequireRole> wrapper. A useFlag() hook reading tenants.flags. Role-based route shells: super_admin to /admin, owner/admin/staff to /console, teacher/instructor to /teach, student to /learn. App shell with tenant logo, user menu and a sidebar that collapses on mobile.Schema loaded2. Isolation testCreate a second tenant and a user belonging only to it. Seed data in both. Sign in as the second user and attempt to read courses, lessons, batches, enrollments, orders, payments, attempts, bookings and support_tickets from the first. Report a table of rows returned per table. All must be zero.13. Design systemSection 4.4 implemented as the single source of styling, with tenant branding injected as CSS variables at runtime, all shared components built, and a /styleguide route showing every component in every state.14. Super AdminSection 6.1.35. Institute consoleSidebar filtered by role and feature flag, dashboard per Section 6.11, settings and onboarding checklist per Section 6.2.36. Courses and contentSection 6.4, with video going to Supabase Storage for now and a clear TODO where signed DRM playback will replace it. Do not attempt DRM yet.57. StorefrontSection 6.3, server-rendered, SEO complete.68. Cart and checkoutSection 6.9 up to creating the order and gateway order. No enrolment granted yet.79. Payments server-sideThe webhook, invoices, refunds and offline payments from Section 6.9.810. Fees and support deskFee plans, instalments, ageing, reminders and the support desk from Sections 6.9 and 6.10.911. Learners and batchesSection 6.5 plus the learner home and course player.612. Question bank and test builderSection 6.8, staff side only.1113. Test playerSection 6.8, learner side. Build autosave and server-side scoring carefully — this is where the product is won or lost.1214. Live classesSection 6.6.1115. ConsultationsSection 6.7.14, 916. AI gateway and question generationSection 6.12, first feature.1217. Doubt-solver and insightsSection 6.12, remaining two features.16, 1318. Reports and notificationsSection 6.11 plus the notification channel layer.10, 1319. Secure videoReplace Storage with Bunny Stream or Mux: signed short-lived playback tokens minted only after an enrolment check, dynamic watermark, adaptive bitrate, resume from last position.620. Certificates and polishCertificate templates, auto-issue on completion or score threshold, a public verification page, wishlist, announcements, learner doubts tab.1321. PWA and performanceInstallable with tenant branding, code splitting, list virtualisation, Lighthouse above 85 on simulated 3G, keyboard navigation, WCAG AA contrast, error boundaries and empty states everywhere.1822. HardeningSecurity audit report, an automated cross-tenant test suite running in CI, a load test at 500 then 2,000 concurrent test-takers, account deletion and data export, backup restore tested once, monitoring and alerts. Produce a go-live checklist.21Stages 1 to 12 are what AI builders do well. From stage 13 onward — the test player, payments, the booking engine, the AI layer — expect more correction rounds and, at some point, an engineer reading the code. That is normal. The value of doing it in this order is that by the time you reach the hard parts, the foundations are correct and do not need rework.8. ACCEPTANCE CHECKSKeep two browser profiles signed in: User A, owner of the demo tenant, and User B, owner of the rival tenant created in stage 2.After every single stageIsolation. Signed in as User B, can you see any of User A’s data on the new screens? Must be no.Mobile. At 360px wide, is everything usable, with no horizontal scroll except inside tables?Console. Any red errors in developer tools?Secrets. Search the page source and network tab for service_role, sk_, rzp_live or any webhook secret. Must find nothing.The checks that matter mostStageCheck2Zero rows for all nine tables. Ask to see the policy SQL, confirming the fix is in the database and not in JavaScript.3Change branding.primary in SQL, reload — colours change with no code change. Money renders 249900 as ₹2,499.00 with Indian digit grouping.6Reorder eight lessons, reload — the order persisted. A price of 2499 stores as 249900. A drip of seven days shows the unlock date.7View page source, not the inspector. The title, meta description, OG tags and JSON-LD must be in the HTML. If they only appear in the inspector the page is not server-rendered and search visibility will fail. Paste a course URL into WhatsApp and check the preview card.8Tamper test: intercept the checkout request and change the amount to 1. The order must still be created at the correct price. If it is created at ₹0.01, pricing is being trusted from the browser — stop and fix.9Replay the same webhook payload three times. Exactly one payment row, one enrolment, one invoice. Then try update payments set amount_minor = 1 in SQL — the trigger must reject it.10As a learner, confirm internal notes are absent from the network response, not merely hidden on screen.13Answer ten questions, then hard-refresh. All ten answers and the remaining time restored. Go offline, answer five, reconnect — all saved. Block the scoring endpoint and confirm a learner cannot see or alter their score.15Two learners click the same slot simultaneously: one succeeds, the other gets a clear message. Never two bookings. A Delhi host’s 10:00–13:00 IST must show correctly for a learner whose browser is set to New York, with the timezone named — and still be correct for a date after a US clock change.16Generated questions land in the review queue, not the bank. Rejected ones are never written.17Ask a doubt in tenant B about content that exists only in tenant A. The answer must not contain it. This is the single most important AI check.19No unsigned video URL in the network tab. A copied playback URL opened in a private window is denied.22500 concurrent test-takers with zero lost answers. No secret anywhere in the client bundle.Red flags — stop everything and fixWhat you seeWhy it is seriousAny cross-tenant data visibleEvery customer can read every other customer’s content. Fatal.A price changeable from the browserAnyone can buy a ₹50,000 course for ₹1.A service-role key in client codeFull database access for anyone who opens developer tools.Lost answers in the test playerOne bad examination day and the institute leaves.Two bookings for the same slotThe customer’s own client is let down, publicly.Money stored as a floatRounding errors in invoices that cannot be reconciled.A webhook that is not idempotentDouble charges and duplicate enrolments.AI answering from another tenant’s contentA confidentiality breach between competing institutes.9. DELIBERATELY NOT IN THIS RELEASEListed so nobody thinks they were forgotten. The database schema already carries the columns these need, so each is additive later rather than a migration.Designed now, built in Phase 2: the instructor marketplace with earnings, revenue share and payouts (every order line already carries seller_id and commission_rate);
 organizations and corporate seat purchasing (the organizations tables exist);
 and the learner wallet (refunds already post to a ledger).Phase 2: offline DRM downloads in the app, parent portal, physical-classroom attendance, SCORM and xAPI import, single sign-on, learning paths, multi-branch, newsletter and subscriber lists, adaptive practice, OMR scanning, speaking assessment, AI auto-grading of subjective answers, lecture transcription, accounting exports, a public API.Phase 3: a built-in video classroom replacing Zoom, AI proctoring, a cross-tenant course marketplace, a reseller tier, follower and badge systems, verifiable credentials, a custom report builder.Never built by an AI app builder: the Expo mobile app and the per-tenant white-label build pipeline. That is roughly a third of the total MVP effort and needs a React Native developer. Do not ask Ideavo to produce a store-ready mobile app.10. THREE CORRECTIONS YOU WILL NEEDPaste these whenever you see the behaviour:“Do not change the database schema. The schema is fixed and provided. If you believe a column is missing, tell me instead of adding it.”“Do not create mock or sample data inside the application code. Read from the database.”“Do not remove the row-level security policies, and never use the service-role key in client-side code. Move that logic into a Supabase Edge Function.”If a session drifts badly, start a fresh one, re-paste Sections 1 to 4, and re-paste only the current stage.Prepared by Claude for D-Axis Digiweb Solutions LLP · Master Build Spec v1.0 · 6 November 2026. Derived from the D-Axis LMS Scope of Work v2.1. Where this spec and the full Scope of Work disagree, the Scope of Work is the authority — this is a build-ready translation of it, not a replacement.