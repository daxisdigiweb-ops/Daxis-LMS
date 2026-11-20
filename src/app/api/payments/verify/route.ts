import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { getAdapter } from '@/lib/payments'
import { fulfillPaidOrder } from '@/lib/payments/fulfill'

export const runtime = 'nodejs'

type Body = {
  tenantId?: string
  provider?: string
  gatewayOrderId?: string
  gatewayPaymentId?: string
  signature?: string
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Body
  const tenantId = body.tenantId || ''
  const provider = body.provider || 'razorpay'
  const gatewayOrderId = body.gatewayOrderId || ''
  const gatewayPaymentId = body.gatewayPaymentId || ''
  const signature = body.signature || ''
  if (!tenantId || !gatewayOrderId || !gatewayPaymentId || !signature) {
    return NextResponse.json({ error: 'Missing payment verification fields.' }, { status: 400 })
  }

  const supabase = await getSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })

  let admin
  try {
    admin = getSupabaseAdminClient()
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Server configuration missing.' }, { status: 503 })
  }

  const adapter = getAdapter(provider)
  if (!adapter) return NextResponse.json({ error: 'Unknown payment provider.' }, { status: 400 })

  const { data: settings } = await admin
    .from('tenant_payment_settings')
    .select('key_id')
    .eq('tenant_id', tenantId)
    .maybeSingle()
  const { data: secrets } = await admin
    .from('tenant_payment_secrets')
    .select('key_secret')
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!settings?.key_id || !secrets?.key_secret) {
    return NextResponse.json({ error: 'Gateway credentials are missing on the server.' }, { status: 409 })
  }

  const signatureValid = await adapter.verifyCallback({
    gatewayOrderId,
    gatewayPaymentId,
    signature,
    keyId: settings.key_id,
    keySecret: secrets.key_secret,
  })
  if (!signatureValid) return NextResponse.json({ error: 'Payment signature verification failed.' }, { status: 400 })

  const info = await adapter.fetchGatewayOrder(settings.key_id, secrets.key_secret, gatewayOrderId)
  const ourOrderId = info?.notes?.daxis_order_id || info?.receipt || ''
  if (!ourOrderId) return NextResponse.json({ error: 'Could not match this payment to an order.' }, { status: 400 })

  const { data: order } = await admin
    .from('orders')
    .select('id, tenant_id, buyer_id, status')
    .eq('id', ourOrderId)
    .maybeSingle()
  if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 })
  if (order.tenant_id !== tenantId) return NextResponse.json({ error: 'Payment does not belong to this institute.' }, { status: 400 })
  if (order.buyer_id !== user.id) return NextResponse.json({ error: 'This order belongs to another user.' }, { status: 403 })

  const result = await fulfillPaidOrder(order.id)
  if (!result.ok) return NextResponse.json({ error: result.error || 'Could not record the payment.' }, { status: 500 })

  return NextResponse.json({ ok: true, orderId: order.id })
}
