import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { getAdapter } from '@/lib/payments'

export const runtime = 'nodejs'

type Body = { tenantId?: string; orderId?: string }

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Body
  const tenantId = body.tenantId || ''
  const orderId = body.orderId || ''
  if (!tenantId || !orderId) {
    return NextResponse.json({ error: 'tenantId and orderId are required.' }, { status: 400 })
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

  const { data: order } = await admin
    .from('orders')
    .select('id, tenant_id, buyer_id, status, subtotal_minor, total_minor, currency')
    .eq('id', orderId)
    .maybeSingle()
  if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 })
  if (order.tenant_id !== tenantId) return NextResponse.json({ error: 'Order does not belong to this institute.' }, { status: 400 })
  if (order.buyer_id !== user.id) return NextResponse.json({ error: 'This order belongs to another user.' }, { status: 403 })
  if (order.status !== 'pending') return NextResponse.json({ error: 'This order is not awaiting payment.' }, { status: 400 })

  const { data: items } = await admin
    .from('order_items')
    .select('course_id, item_type, qty, unit_price_minor, total_minor')
    .eq('order_id', orderId)
  const courseItems = (items || []).filter(i => i.item_type === 'course' && i.course_id)
  if (!courseItems.length) return NextResponse.json({ error: 'This order has no payable courses.' }, { status: 400 })

  const courseIds = courseItems.map(i => i.course_id as string)
  const { data: courses } = await admin
    .from('courses')
    .select('id, price_minor, is_free')
    .in('id', courseIds)
  const priceById = new Map((courses || []).map((c: any) => [c.id, c]))
  let expected = 0
  for (const it of courseItems) {
    const c = priceById.get(it.course_id as string)
    if (!c) return NextResponse.json({ error: 'A course in this order is no longer available.' }, { status: 400 })
    expected += c.is_free ? 0 : (c.price_minor || 0)
  }
  if (expected !== order.total_minor) {
    return NextResponse.json({ error: 'Order total does not match current course prices. Refresh your cart and try again.' }, { status: 400 })
  }

  const { data: settings } = await admin
    .from('tenant_payment_settings')
    .select('provider, key_id, is_active')
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!settings || !settings.is_active) {
    return NextResponse.json({ error: 'This institute has no payment gateway connected yet.' }, { status: 409 })
  }
  const adapter = getAdapter(settings.provider)
  if (!adapter) return NextResponse.json({ error: 'Unknown payment provider.' }, { status: 400 })

  const { data: secrets } = await admin
    .from('tenant_payment_secrets')
    .select('key_secret')
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!secrets?.key_secret) {
    return NextResponse.json({ error: 'Gateway credentials are missing on the server.' }, { status: 409 })
  }

  try {
    const gatewayOrder = await adapter.createGatewayOrder({
      amountMinor: order.total_minor,
      currency: order.currency || 'INR',
      receipt: order.id,
      notes: { tenant_id: tenantId, daxis_order_id: order.id },
      keyId: settings.key_id,
      keySecret: secrets.key_secret,
    })
    const { data: tenant } = await admin.from('tenants').select('name').eq('id', tenantId).maybeSingle()
    return NextResponse.json({
      ok: true,
      provider: settings.provider,
      orderId: order.id,
      gatewayOrderId: gatewayOrder.gatewayOrderId,
      keyId: settings.key_id,
      amountMinor: order.total_minor,
      currency: order.currency || 'INR',
      tenantName: tenant?.name || '',
    })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Could not create the gateway order.' }, { status: 502 })
  }
}
