# D-Axis LMS

**An open-source, multi-tenant, white-label learning management system for coaching institutes.**

D-Axis LMS lets one platform host many institutes. Each institute gets its own branded storefront to sell courses, deliver video lessons, run tests, take attendance and collect fees, while the platform owner manages everything from a single super-admin panel.

It powers [daxislms.com](https://www.daxislms.com), built by [D-Axis Digiweb Solutions](https://daxisdigiweb.com).

---

## Features

**Institute console** (`/console`)
- Courses, bundles, batches and video lessons
- Students, member invites and roles (owner, staff, teacher)
- Live classes, consultations and doubts / Q&A
- Tests, certificates and attendance
- Study material with secure, time-limited downloads
- Fees and payments through each institute's own Razorpay account
- Reports, billing, AI content tools and an integrations catalog

**Student storefront** (`/store/[slug]`, `/learn`)
- Course catalog, cart and checkout
- Fee-gated course access
- Learning area with videos, tests, certificates, study material and attendance

**Teacher dashboard** (`/teach`)

**Super-admin control panel** (`/admin`)
- Platform stats, institutes, members, plans and subscriptions (MRR, revenue, status)

## Tech stack

- [Next.js](https://nextjs.org) (App Router), React 19, TypeScript
- Tailwind CSS, Radix UI / shadcn, GSAP and Framer Motion
- [Supabase](https://supabase.com): Postgres, Auth, Storage and Row-Level Security
- Razorpay for payments, Resend for email
- Deployed on Vercel

## How multi-tenancy works

All institutes share one database. Every table is scoped by tenant and protected by Postgres Row-Level Security, so an institute can only ever read its own data. Two helper functions gate access:

- `is_tenant_staff()`: staff of the current institute
- `is_super_admin()`: the platform owner

## Getting started

### Requirements

- [Bun](https://bun.sh)
- A [Supabase](https://supabase.com) project
- (Optional) A Razorpay account for payments and a Resend account for email

### 1. Clone and install

```bash
git clone https://github.com/daxisdigiweb-ops/Daxis-LMS.git
cd Daxis-LMS
bun install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
```

| Variable | Where it's used | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser and server | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server | Supabase publishable / anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Needed for payment routes. Never expose it to the browser. |
| `NEXT_PUBLIC_APP_URL`, `APP_BASE_URL` | Links and redirects | e.g. `http://localhost:3000` |
| `RESEND_API_KEY`, `EMAIL_FROM_ADDRESS` | Transactional email | Optional |
| `PLATFORM_RAZORPAY_KEY_ID`, `PLATFORM_RAZORPAY_KEY_SECRET`, `PLATFORM_RAZORPAY_WEBHOOK_SECRET` | Institutes paying D-Axis by auto-pay | D-Axis's own Razorpay account |
| `CRON_SECRET` | `/api/cron/keepalive`, `/api/cron/class-reminders` (reminders do not run without it) | Any long random string |
| `NEXT_PUBLIC_DEMO_WHATSAPP`, `NEXT_PUBLIC_DEMO_EMAIL` | Landing page "Book a demo" | Optional |

### 3. Set up the database

In a **new, empty** Supabase project, run these in the SQL editor (or with `psql`), in this order:

1. `supabase/schema.sql`: all tables, functions, Row-Level Security policies, views, triggers and the `course-media` storage bucket.
2. Every file in `supabase/migrations/`, oldest first.

Then sign up in the app once and make that account the platform owner:

```sql
insert into public.super_admins (user_id)
select id from auth.users where email = 'you@example.com';
```

### 4. Run it

```bash
bun run dev
```

Open http://localhost:3000.

### Checks

```bash
bun run typecheck
```

## Project structure

```
src/app/admin      Super-admin control panel
src/app/console    Institute console
src/app/teach      Teacher dashboard
src/app/store      Institute storefronts
src/app/learn      Student learning area
src/app/api        Payments, webhooks, AI, email and cron routes
src/lib            Supabase clients, payments and email helpers
supabase/          schema.sql (full database setup) and migrations/
```

## Roadmap

- Demo seed data for easy self-hosting
- Test series with ranks
- Automated subscription billing
- Stripe support for institutes outside India
- Coupons, CMS / blog pages and custom domains

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security

Please don't report security problems in public issues. See [SECURITY.md](SECURITY.md).

## License

D-Axis LMS is released under the [GNU Affero General Public License v3.0 or later](LICENSE). You can use, modify and self-host it freely. If you run a modified version as a service for others, you must publish your changes under the same license.

© D-Axis Digiweb Solutions LLP
