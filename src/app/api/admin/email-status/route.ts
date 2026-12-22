import { getRequestUser } from '@/lib/supabase/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Tells super admins whether email is set up, and how many emails went out in
 * the last 7 days. Only ever says whether a key exists, never its value.
 */
export async function GET(req: Request) {
  const user = await getRequestUser(req)
  if (!user) return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 })

  try {
    const admin = getSupabaseAdminClient()
    const { data: superRow } = await admin.from('super_admins').select('user_id').eq('user_id', user.id).maybeSingle()
    if (!superRow) return Response.json({ ok: false, error: 'forbidden' }, { status: 403 })

    const since = new Date(Date.now() - 7 * 86_400_000).toISOString()
    const countOf = async (status: string) => {
      const { count, error } = await admin
        .from('email_log')
        .select('id', { count: 'exact', head: true })
        .eq('status', status)
        .gte('created_at', since)
      if (error) throw new Error(error.message)
      return count || 0
    }
    const [sent, failed] = await Promise.all([countOf('sent'), countOf('failed')])

    return Response.json({
      ok: true,
      resendKey: !!(process.env.RESEND_API_KEY || '').trim(),
      fromAddress: !!(process.env.EMAIL_FROM_ADDRESS || '').trim(),
      cronSecret: !!(process.env.CRON_SECRET || '').trim(),
      sent,
      failed,
    })
  } catch (e: any) {
    console.error('[admin/email-status] failed', { error: e?.message || String(e) })
    return Response.json({ ok: false, error: 'internal_error' }, { status: 500 })
  }
}
