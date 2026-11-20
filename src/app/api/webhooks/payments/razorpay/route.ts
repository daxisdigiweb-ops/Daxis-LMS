import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { getAdapter } from '@/lib/payments'
import { fulfillPaidOrder } from '@/lib/payments/fulfill'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  let admin
  try {
    admin = getSupabaseAdminClient()
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Server configuration missing.' }, { status: 503 })
  }

  const rawBody = await req.text()
  const signature = req.headers.get('x-razorpay-signature')

  let parsed: any = null
  try {
    parsed = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 })
  }

  const notes = parsed?.payload?.payment?.entity?.notes || {}
  const tenantId = notes.tenant_id || ''
  if (!tenantId) {
    return NextResponse.json({ error: 'Webhook payload has no tenant reference.' }, { status: 400 })
  }

  const { data: secrets } = await admin
    .from('tenant_payment_secrets')
    .select('key_secret, webhook_secret')
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!secrets?.webhook_secret) {
    return NextResponse.json({ error: 'No webhook secret registered for this institute.' }, { status: 400 })
  }

  const adapter = getAdapter('razorpay')
  if (!adapter) return NextResponse.json({ error: 'Unknown provider.' }, { status: 400 })

  const result = adapter.verifyWebhook(rawBody, signature, secrets.webhook_secret)
  if (!result.valid) {
    return NextResponse.json({ error: 'Webhook signature verification failed.' }, { status: 400 })
  }

  if (result.event === 'payment.captured' || result.event === 'order.paid') {
    const ourOrderId = result.notes?.daxis_order_id || ''
    if (ourOrderId) {
      const fulfill = await fulfillPaidOrder(ourOrderId)
      if (!fulfill.ok) {
        return NextResponse.json({ received: true, warning: fulfill.error }, { status: 200 })
      }
    }
  }

  return NextResponse.json({ received: true })
}
