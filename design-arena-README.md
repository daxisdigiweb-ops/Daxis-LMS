# D-Axis LMS — Clickable UI Prototype

A static, fully clickable UI prototype for **D-Axis LMS**, a white-label learning
platform for Indian coaching institutes (UPSC, NEET/JEE, SSC, IELTS) and
independent experts. **Sample data only — no backend, no login.**

## Run it

Open `index.html` in any modern browser (double-click or `File → Open`).
Everything is local: self-hosted Inter font in `fonts/`, hand-written SVG
charts/icons, vanilla JS. No build step, no server, no network needed.

## Navigating

A dark prototype bar at the top has three groups — **ADMIN**, **STUDENT** and
**PUBLIC** — and a pill for every screen. URLs are hash-routed
(e.g. `#/admin/courses`, `#/student/test-player`), so every screen is
deep-linkable and the browser back button works.

## Screens

**Admin** (dark navy sidebar `#1A1F2E`, institute switcher on top, user at bottom):
1. Dashboard — greeting, 4 stat cards, 6-month revenue chart, Coming up, open tickets
2. Courses — search, status filter, New course, table with thumbnails/status/price, row menus, pagination
3. Students — search, batch + fee-status filters, fee badges, Import CSV
4. Student detail — profile header + tabs (Enrolments, Attendance, Test history, Fees, Support), fee ledger with instalments, "Send payment link on WhatsApp"
5. Live classes — November 2026 calendar + list toggle, "Schedule live class" side drawer (Zoom/Meet, recurring)
6. Consultations — host session types, weekly availability grid, upcoming bookings
7. Test builder — pattern presets (UPSC Prelims / NEET / JEE Main / SSC CGL / Custom) that live-update sections and the summary card
8. Fees & payments — collected vs due, ageing table (0–30/31–60/61–90/90+), recent payments with Razorpay/Cash/UPI badges, refund drawer
9. Batches, Support, Reports, Settings — full secondary screens

**Student** (simple top navigation):
- Home — welcome, continue-learning ring, live class Join, next test, announcements
- My courses, Course player (watermarked video, drip-locked lessons "Unlocks in 3 days", Notes/Doubts tabs)
- Tests, Test player (NTA/UPSC exam mode: countdown, +2/−0.66 chips, big radio options, 1–100 colour-coded palette — bottom sheet on mobile)
- Test result (score, rank, percentile, accuracy, topic bars, question review with explanations)
- Live classes, Doubts (empty state), Profile

**Public** (institute branding):
- Course sales page — hero, Rs 4,999 vs Rs 7,999, sticky mobile enrol bar, curriculum accordion with free previews, instructor bio, FAQ, reviews, footer (About/Contact/Privacy/Terms/Refund Policy)
- Consultation booking — session cards, date picker, IST time-slot grid, live booking summary → Pay and confirm
- Checkout — cart, coupon (PREP500 applied), GST line, UPI/card pay buttons

## Responsive

Fully responsive down to **360 px**: the admin sidebar becomes a hamburger
overlay, tables collapse into labelled cards, the test palette becomes a bottom
sheet, and grids stack. Empty states are included (Doubts, Support tab).

## Files

- `index.html` — all screens (semantic, hand-written sample data)
- `styles.css` — design system (tokens: `#1A1F2E` navy, `#D93C3C` red, `#F7F8FA` bg, 10px radius, soft shadows)
- `app.js` — routing + interactions (drawers, tabs, accordions, palette logic, presets, coupon, booking flow, countdown, charts)
- `fonts/` — self-hosted Inter (woff2, 400–800)
