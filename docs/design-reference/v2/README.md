# D-Axis LMS: Design v2 (approved reference)

Approved premium light design from Design Arena (GPT-6.1 Terra), Nov 2026.
Live preview: https://d-axis-lms-6ouh.arcada.app

This folder is a REFERENCE ONLY. It is a Vite + React mock with sample data. It is not part of the app build.
Port its look and motion into the real Next.js app. Do not copy its data or its Supabase code.

## Files
- `src/premium.css`: design tokens (:root variables) and the premium light theme. **Source of truth for colours, radius and shadows.**
- `src/workspace.css`: layout for the course list, builder, drawer, admin, student home, auth and 404, plus the mobile rules.
- `src/dashboard.css`: base layout of the first version. Many colours here are overridden by premium.css (load order: dashboard, then premium, then workspace).
- `src/index.css`: import order plus final overrides (topbar glass, revenue pill, skeleton timing).
- `src/Workspace.tsx`: all screens, the hash router, GSAP motion (count-up, chart draw, stagger, drawer, toast).
- `src/SidebarView.tsx`: sidebar with the sliding GSAP pill (admin and student variants).
- `src/AuthView.tsx`: sign-in and sign-up screens (layout reference only; the real app keeps its own auth).
- `src/demo-data.js`: sample data. **Never port this into the app.**

## Screens and routes (mock to real app)
| Mock route | Real app route |
|---|---|
| `#/` dashboard | `/console` |
| `#/courses` | `/console/courses` |
| `#/courses/:id` (Details, Curriculum, Pricing, SEO, lesson drawer) | `/console/courses/[id]` |
| `#/admin` | `/admin` |
| `#/learn` (student sidebar) | `/learn` |
| `#/sign-in`, `#/sign-up` | `/auth/sign-in`, `/auth/sign-up` |
| other sections | existing "Coming soon" pages |
| unknown | not-found page |

## Motion (GSAP; the mock loads it from a CDN, the app should `bun add gsap`)
- Sidebar active pill slides to the active item: 300ms, power3.out. It syncs on load and on every route change.
- Tabs: sliding underline, same timing.
- Stat numbers count up (about 800ms, 80ms stagger). Money keeps Indian grouping while counting.
- Sparkline and chart lines draw in. Progress bars and rings fill.
- Page enter: skeleton shimmer, then content fades up 12px with a stagger (max 400ms).
- Table rows fade in with a 30ms stagger.
- Drawer slides in from the right (250ms) with a blurred backdrop. Esc and backdrop click close it.
- Toast slides in bottom-right; the checkmark draws.
- Everything is disabled under `prefers-reduced-motion`.

## Rules when porting
- Light theme; the navy sidebar is the only dark element.
- `--brand` and `--accent` stay runtime-overridable per tenant (TenantBranding). Never hard-code the red.
- Every number comes from real queries. Use designed empty states when data is zero.
- 360px wide with no horizontal scroll.
