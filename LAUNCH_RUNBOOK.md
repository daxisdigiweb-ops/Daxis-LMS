# LMS Launch Runbook

## Pre-Launch
- [ ] Verify `.env` vars set in production
- [ ] Run `bun run build` locally, confirm 0 errors
- [ ] Run QA checklist
- [ ] Create Supabase storage bucket `lms-videos`
- [ ] Set up D-Axis's Razorpay webhook (all `subscription.*` events): `https://www.daxislms.com/api/webhooks/platform/razorpay`

## Deploy
- `bun install`
- `bun run build`
- Deploy artifacts

## Post-Launch Smoke Tests
1. Sign in as your super-admin account → /admin
2. Switch tenant to demo-academy → /console
3. Create course → publish
4. Enroll test learner → /learn → play video
5. Upgrade plan via /console/billing → verify invoice paid
6. Complete course → certificate banner appears

## Rollback
Revert to previous git tag and redeploy.

## Support
Monitor `audit_logs` and Supabase logs for errors.
