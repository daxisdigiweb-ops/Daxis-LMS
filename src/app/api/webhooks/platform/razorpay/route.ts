import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { syncSubscription, validWebhook } from '@/lib/billing/platform'

export const runtime = 'nodejs'

/**
 * Razorpay webhook for D-Axis's own account (institute subscriptions).
 * The message only tells us which subscription to look up again. Any failure
 * answers 500, so Razorpay sends it again later.
 */
export async function POST(req: Request) {
  const raw = await req.text()
  if (!validWebhook(raw, req.headers.get('x-razorpay-signature'))) {
    return Response.json({ error: 'Invalid signature.' }, { status: 400 })
  }
  try {
    const id = JSON.parse(raw)?.payload?.subscription?.entity?.id
    if (typeof id !== 'string' || !id) return Response.json({ received: true })
    const admin = getSupabaseAdminClient()
    const { data, error } = await admin.from('platform_subscriptions').select('id').eq('gateway_subscription_id', id).maybeSingle()
    if (error) throw new Error(error.message)
    if (data) await syncSubscription(admin, id)
    return Response.json({ received: true })
  } catch (e: any) {
    console.error('[billing] webhook failed', { error: e?.message || String(e) })
    return Response.json({ error: 'Try again.' }, { status: 500 })
  }
}
