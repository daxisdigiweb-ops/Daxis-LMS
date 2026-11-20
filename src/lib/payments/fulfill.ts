import { getSupabaseAdminClient } from '@/lib/supabase/admin'

export async function fulfillPaidOrder(orderId: string): Promise<{ ok: boolean; error?: string }> {
  let admin
  try {
    admin = getSupabaseAdminClient()
  } catch (e: any) {
    return { ok: false, error: e?.message || 'service_role_missing' }
  }

  const { data: order, error: oErr } = await admin
    .from('orders')
    .select('id, tenant_id, buyer_id, status')
    .eq('id', orderId)
    .maybeSingle()
  if (oErr) return { ok: false, error: oErr.message }
  if (!order) return { ok: false, error: 'order_not_found' }

  if (order.status !== 'paid') {
    const { error } = await admin.from('orders').update({ status: 'paid' }).eq('id', orderId).eq('status', 'pending')
    if (error) return { ok: false, error: error.message }
  }

  const { data: items, error: iErr } = await admin.from('order_items').select('course_id').eq('order_id', orderId)
  if (iErr) return { ok: false, error: iErr.message }

  for (const it of items || []) {
    if (!it.course_id || !order.buyer_id) continue
    const { data: existing } = await admin
      .from('enrollments')
      .select('id')
      .eq('user_id', order.buyer_id)
      .eq('course_id', it.course_id)
      .limit(1)
    if (existing && existing.length) continue
    const { error: eErr } = await admin
      .from('enrollments')
      .insert({ user_id: order.buyer_id, course_id: it.course_id, tenant_id: order.tenant_id })
    if (eErr) return { ok: false, error: eErr.message }
  }

  return { ok: true }
}
