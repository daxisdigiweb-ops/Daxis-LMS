# LMS QA Checklist

## Stage 1-5 Foundation
- [ ] Supabase connection works
- [ ] Auth sign up / sign in
- [ ] Profile auto creation
- [ ] Tenant picker loads memberships
- [ ] Role resolution works
- [ ] Branding CSS variables apply
- [ ] Super admin access to /admin

## Stage 6 Courses
- [ ] Create course
- [ ] Publish toggle
- [ ] Module create
- [ ] Lesson create with video upload
- [ ] RLS tenant isolation

## Stage 7 Onboarding
- [ ] Onboarding wizard completes
- [ ] Sample course seeding works

## Stage 8 Learner
- [ ] Enrolment filters courses
- [ ] Video player loads
- [ ] Progress tracking upserts
- [ ] Progress bar accurate
- [ ] Certificate banner at 100%

## Stage 9 Payments
- [ ] Create order API
- [ ] Institute auto-pay checkout (Razorpay) opens from Console > Billing
- [ ] Webhook updates invoice & tenant pack

## Stage 11 AI
- [ ] AI generate endpoint reachable

## Stage 12 Reports
- [ ] Stat cards render
- [ ] Data matches DB

## Stage 13 Settings
- [ ] Tenant settings save

## Stage 14 Security
- [ ] Audit logs visible
- [ ] RLS enforced

## SEO
- [ ] sitemap.xml generated
- [ ] robots.txt served

## Build
- [ ] `bun run build` succeeds
- [ ] Typecheck passes
