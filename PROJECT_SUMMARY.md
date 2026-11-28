# D-Axis LMS — Project Summary

_As of 2026-11-28_

D-Axis LMS is a multi-tenant, white-label learning-management SaaS for Indian coaching institutes, live at daxislms.com. Each institute runs its own branded storefront to sell and deliver courses and collect fees, while D-Axis runs the whole platform from a single super-admin control panel.

## Business model & current state

The platform is launch-ready and runs as SaaS hosted by D-Axis.

- **Model:** Hosted multi-tenant SaaS. D-Axis hosts one platform; each coaching institute is a tenant with its own branded storefront, students and payment gateway, and subscribes on a plan (e.g. Growth — ₹5,999/month).
- **Target market:** a large number of small Indian coaching institutes, rather than a few large custom builds.
- **Current state:** live at daxislms.com with working multi-tenant storefronts, per-institute Razorpay payments, student and course management, polished dashboards, and subscription management for billing the institutes.

## Technology & architecture

A modern web stack with strict per-tenant data isolation.

- **Stack:** Next.js 16 (custom fork), React 19, TypeScript, Tailwind CSS, GSAP for animation, Supabase (Postgres + Auth + Storage + Row-Level Security), and Razorpay for payments; hosted on Vercel.
- **Multi-tenant isolation:** one database, every table scoped by tenant and protected by Row-Level Security. Two helper functions gate access — `is_tenant_staff()` for an institute's own staff and `is_super_admin()` for the platform owner.
- **Build & deploy pipeline:** features are built with Ideavo (AI coding) → pushed to GitHub (`daxisdigiweb-ops/daxis-lms`) → Vercel auto-deploys; database changes are run directly in Supabase.

The platform has four distinct surfaces:

| Surface | Who uses it | Path |
| --- | --- | --- |
| Super-admin Control Panel | D-Axis (platform owner) | /admin |
| Institute console | Institute owner, staff, teachers | /console |
| Teacher dashboard | Teachers | /teach |
| Student storefront & learning | Students | /store/[slug], /learn |

## What's built

The product spans three areas — the institute console, the student storefront, and the super-admin control panel.

| Area | Key features |
| --- | --- |
| **Institute console** (/console) | Dashboard, Courses, Bundles, Students, Batches, Live classes, Video, Consultations, Tests, Certificates, Fees & payments (Razorpay), Study material, Attendance, Reports, Billing, AI, Integrations (49-tool catalog), Support, Security, Settings, and member invites |
| **Student storefront** (/store/[slug], /learn) | Course catalog & cart checkout, fee-gated course access, Study material, Attendance self-view, Live classes, Tests, Certificates, Consultations, Doubts/Q&A |
| **Super-admin Control Panel** (/admin) | Overview (platform stats & charts), Institutes (list + detail with members and subscription management), Members (super admins + user directory), Billing, Plans, Subscriptions (platform-wide), Settings |

## Shipped this sprint

Recent features and fixes, newest first.

| Date | Shipped | What it does |
| --- | --- | --- |
| Nov 25 | Super-admin lockout resilience | Retry + token-refresh re-check so a transient database blip no longer bounces you out of /admin |
| Nov 25 | Subscriptions overview (platform-wide) | /admin/subscriptions — MRR, collected revenue, and status filters across every institute |
| Nov 25 | Subscription management (per institute) | Plan / trial / renewal controls, Record payment, and invoice history on each institute |
| Nov 25 | Admin members-list fix | Institute member lists now load with names (separate profiles lookup) |
| Nov 24 | Attendance | Staff mark present / absent / late per date; students see their own attendance |
| Nov 24 | Study material | Upload notes, PDFs, DPPs or links; secure 1-hour signed downloads for students |
| Earlier | Integrations catalog | 49 connectable-tool cards (Razorpay live, others "coming soon") |
| Earlier | Surfaced 5 built pages | Video, Certificates, AI, Billing, Security added to the console menu |
| Earlier | Dashboard animations | GSAP entrance animations across the console, control panel and teacher dashboards |

## Known gaps & limitations

- **Payments are Razorpay-only (India).** No Stripe yet, so an institute or teacher outside India (e.g. a Canada-based client) cannot collect from students.
- **Subscription billing is manual.** Institute payments are recorded by hand; there is no automated recurring charge to institutes yet.
- **No email service wired.** Invites are shared by link; there are no emailed receipts or newsletters.
- **Doubts/Q&A is half-built.** The student page and database tables exist, but there is no staff console page for teachers to answer doubts.
- **Test series with ranks** is not built.
- **Coupons, CMS/blog pages and custom domains** are not built; custom domains are deferred because of a Vercel edge-routing limitation.

## What's next

Recommended build order, highest-leverage first.

| # | What to build | Why it matters | Size |
| --- | --- | --- | --- |
| 1 | Doubts/Q&A staff page | Completes a half-built feature; high day-to-day engagement for students and teachers | Small |
| 2 | Transactional email service | Unlocks invites by email, payment receipts and newsletters | Medium |
| 3 | Test series with ranks | A core coaching differentiator students expect | Medium–Large |
| 4 | Automated subscription billing | Institutes auto-pay you via Razorpay subscriptions instead of manual recording | Medium |
| 5 | Stripe integration | Unlocks international teachers (e.g. Kuldeep in Canada) and every non-India institute | Medium |
| 6 | Coupons & CMS/blog pages | Marketing and conversion extras from client wishlists | Small–Medium |
| 7 | Custom domains (revisit) | Per-institute domains; needs a routing workaround for the Vercel edge limitation | Large |

**Recommended first pick:** the Doubts/Q&A staff page — it is small, finishes an existing feature, and adds daily engagement.
