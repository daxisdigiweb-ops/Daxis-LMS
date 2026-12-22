import { NextRequest } from 'next/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { appBaseUrl, emailEnabled, loadInstitute, sendEmail } from '@/lib/email/send'
import { runClassReminders } from '@/lib/email/classReminders'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

/**
 * Daily "Your classes today" emails, called by Vercel Cron (see vercel.json).
 *
 * Unlike the keep-alive route this one sends email, so it refuses to run
 * until CRON_SECRET is configured. The response holds counts only.
 */
export async function GET(req: NextRequest) {
  const secret = (process.env.CRON_SECRET || '').trim()
  if (!secret) {
    return Response.json({ ok: false, error: 'cron_secret_missing' }, { status: 503 })
  }
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  }
  if (!(process.env.RESEND_API_KEY || '').trim()) {
    return Response.json({ ok: true, skipped: 'email_not_configured' })
  }

  try {
    const summary = await runClassReminders({
      admin: getSupabaseAdminClient(),
      send: sendEmail,
      loadInstitute,
      isEnabled: (tenantId) => emailEnabled(tenantId, 'class_reminder'),
      baseUrl: appBaseUrl(),
    })
    console.info('[cron/class-reminders] done', summary)
    const ok = summary.errors === 0 && summary.remaining === 0
    return Response.json({ ok, ...summary }, { status: ok ? 200 : 500 })
  } catch (e: any) {
    console.error('[cron/class-reminders] failed', { error: e?.message || String(e) })
    return Response.json({ ok: false, error: 'internal_error' }, { status: 500 })
  }
}
