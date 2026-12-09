import { NextRequest } from 'next/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Daily keep-alive for Supabase.
 *
 * The free-tier project is paused after 7 days of inactivity, which would
 * take the whole app offline. Vercel Cron calls this route once a day.
 *
 * Read-only: a single tiny SELECT, no writes.
 */
export async function GET(req: NextRequest) {
  try {
    const secret = (process.env.CRON_SECRET || '').trim()
    if (secret) {
      const header = req.headers.get('authorization') || ''
      const expected = `Bearer ${secret}`
      if (header !== expected) {
        return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 })
      }
    }

    const admin = getSupabaseAdminClient()
    const { error } = await admin.from('tenants').select('id').limit(1)
    if (error) {
      return Response.json({ ok: false, error: 'query_failed' }, { status: 500 })
    }

    return Response.json({ ok: true, at: new Date().toISOString() })
  } catch (e: any) {
    console.error('[cron/keepalive] failed', { error: e?.message || String(e) })
    return Response.json({ ok: false, error: 'internal_error' }, { status: 500 })
  }
}
