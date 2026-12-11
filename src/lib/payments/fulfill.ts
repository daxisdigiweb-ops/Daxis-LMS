import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { appBaseUrl, loadInstitute, sendEmail } from '@/lib/email/send'
import { paymentReceiptTemplate, welcomeTemplate } from '@/lib/email/templates'

function formatMinor(amountMinor: number, currency: string): string {
  const minor = Number.isFinite(amountMinor) ? amountMinor : 0
  const major = minor / 100
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(major)
  } catch {
    return `${major.toFixed(2)} ${currency || 'INR'}`
  }
}

function formatDate(value: string | null | undefined): string {
  if (!value) return new Date().toISOString()
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return new Date().toISOString()
  return d.toISOString()
}

/**
 * Sends the payment receipt and the welcome email for a paid order.
 *
 * Never throws: an email problem must never fail the fulfilment.
 */
export async function sendOrderEmails(orderId: string, isFirstEnrolment = false): Promise<void> {
  try {
    const admin = getSupabaseAdminClient()

    const { data: order } = await admin
      .from('orders')
      .select('id, tenant_id, buyer_id, total_minor, currency, created_at')
      .eq('id', orderId)
      .maybeSingle()
    if (!order || !order.buyer_id) return

    const { data: buyer } = await admin
      .from('profiles')
      .select('email, full_name')
      .eq('id', order.buyer_id)
      .maybeSingle()
    const to = buyer?.email
    if (!to) {
      console.warn('[email] order has no buyer email — receipt skipped', { orderId })
      return
    }

    const { data: items } = await admin
      .from('order_items')
      .select('course_id, item_type')
      .eq('order_id', orderId)
    const courseIds = (items || [])
      .filter((i: any) => i.item_type === 'course' && i.course_id)
      .map((i: any) => i.course_id as string)

    let courseNames: string[] = []
    if (courseIds.length) {
      const { data: courses } = await admin.from('courses').select('id, title').in('id', courseIds)
      courseNames = (courses || []).map((c: any) => c.title as string).filter(Boolean)
    }

    const institute = await loadInstitute(order.tenant_id)
    const currency = order.currency || 'INR'
    const amount = formatMinor(order.total_minor ?? 0, currency)
    const paidAt = formatDate(order.created_at)
    const base = appBaseUrl()

    const receipt = paymentReceiptTemplate({
      institute,
      orderId: order.id,
      courseNames,
      amount,
      currency,
      paidAt,
      receiptUrl: `${base}/cart/success?order_id=${encodeURIComponent(order.id)}`,
    })
    await sendEmail({
      to,
      subject: receipt.subject,
      html: receipt.html,
      text: receipt.text,
      tenantId: order.tenant_id,
      kind: 'payment_receipt',
      dedupeKey: `receipt:${order.id}`,
    })

    if (isFirstEnrolment) {
      const welcome = welcomeTemplate({
        institute,
        learnerName: buyer?.full_name || null,
        courseNames,
        learnUrl: `${base}/learn`,
      })
      await sendEmail({
        to,
        subject: welcome.subject,
        html: welcome.html,
        text: welcome.text,
        tenantId: order.tenant_id,
        kind: 'welcome',
        dedupeKey: `welcome:${order.id}`,
      })
    }
  } catch (e: any) {
    console.warn('[email] order emails failed (fulfilment unaffected)', { orderId, error: e?.message || String(e) })
  }
}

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

  // Was this the buyer's very first enrolment in this institute?
  let priorEnrolments = 0
  if (order.buyer_id) {
    const { count } = await admin
      .from('enrollments')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', order.buyer_id)
      .eq('tenant_id', order.tenant_id)
    priorEnrolments = count || 0
  }

  let createdEnrolment = false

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
    createdEnrolment = true
  }

  // Emails are best-effort: they must never fail the fulfilment.
  try {
    await sendOrderEmails(orderId, priorEnrolments === 0 && createdEnrolment)
  } catch {
    /* already logged inside sendOrderEmails */
  }

  return { ok: true }
}
