import 'server-only'

import { createHmac, timingSafeEqual } from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getRequestUser } from '@/lib/supabase/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { LIVE_STATUSES, withGst } from './shared'

/**
 * Institutes paying D-Axis for their plan, through D-Axis's OWN Razorpay
 * account. Never mix this with the institutes' accounts in src/lib/payments,
 * which collect student fees.
 *
 * What an institute has paid is only ever taken from Razorpay's API. Webhooks
 * and the browser merely say "look again", so a lost, repeated, late or
 * forged message cannot change anything by itself.
 */

const API = 'https://api.razorpay.com/v1'

export type Mode = 'test' | 'live'

export class BillingError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message)
  }
}

function keys() {
  const id = (process.env.PLATFORM_RAZORPAY_KEY_ID || '').trim()
  const secret = (process.env.PLATFORM_RAZORPAY_KEY_SECRET || '').trim()
  return id && secret ? { id, secret } : null
}

export function billingMode(): Mode | null {
  const k = keys()
  if (!k) return null
  return k.id.startsWith('rzp_live_') ? 'live' : 'test'
}

export function publicKeyId(): string {
  return keys()?.id || ''
}

type Subscription = { id: string; status: string; current_end: number | null }
type Invoice = {
  status: string; payment_id: string | null; amount_paid: number | null; currency: string
  billing_start: number | null; billing_end: number | null; paid_at: number | null
}

async function razorpay<T>(path: string, body?: unknown): Promise<T> {
  const k = keys()
  if (!k) throw new BillingError('Online billing is not set up yet.', 503)
  const res = await fetch(`${API}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${k.id}:${k.secret}`).toString('base64'),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  const json: any = await res.json().catch(() => null)
  if (!res.ok || !json) {
    const reason = json?.error?.description || `HTTP ${res.status}`
    console.error('[billing] razorpay refused', { path: path.split('?')[0], status: res.status, reason })
    throw new BillingError(`The payment gateway refused the request: ${reason}`, 502)
  }
  return json as T
}

/** Signature check for D-Axis's own webhook, over the exact raw body. */
export function validWebhook(rawBody: string, signature: string | null): boolean {
  const secret = (process.env.PLATFORM_RAZORPAY_WEBHOOK_SECRET || '').trim()
  if (!secret || !signature) return false
  const expected = Buffer.from(createHmac('sha256', secret).update(rawBody).digest('hex'))
  const given = Buffer.from(signature)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

/** The signed-in user must own or administer this institute, or be a super admin. */
export async function requireBillingAdmin(req: Request, tenantId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(tenantId)) throw new BillingError('Choose an institute.')
  const user = await getRequestUser(req)
  if (!user) throw new BillingError('Please sign in again.', 401)
  const admin = getSupabaseAdminClient()
  const [member, superRow] = await Promise.all([
    admin.from('memberships').select('role').eq('user_id', user.id).eq('tenant_id', tenantId).eq('is_active', true).in('role', ['owner', 'admin']).limit(1),
    admin.from('super_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
  ])
  const isSuper = !!superRow.data
  if (!isSuper && !member.data?.length) throw new BillingError('Only the institute owner or an admin can manage billing.', 403)
  return { user, admin, isSuper }
}

/** Test keys accept fake cards, so with them only D-Axis itself may check out. */
export function canPay(mode: Mode | null, isSuper: boolean): boolean {
  return mode === 'live' || (mode === 'test' && isSuper)
}

/** Copies the gateway's current state of one subscription into our database. */
export async function syncSubscription(admin: SupabaseClient, gatewayId: string): Promise<string> {
  const id = encodeURIComponent(gatewayId)
  const sub = await razorpay<Subscription>(`/subscriptions/${id}`)
  const { items } = await razorpay<{ items: Invoice[] }>(`/invoices?subscription_id=${id}&count=100`)
  const paid = (items || [])
    .filter((i) => i.status === 'paid' && i.payment_id && i.currency === 'INR')
    .map((i) => ({
      payment_id: i.payment_id, amount_minor: i.amount_paid,
      period_start: i.billing_start, period_end: i.billing_end, paid_at: i.paid_at,
    }))
  const { error } = await admin.rpc('sync_platform_subscription', {
    p_gateway_id: gatewayId, p_status: sub.status, p_current_end: sub.current_end, p_invoices: paid,
  })
  if (error) throw new Error(error.message)
  return sub.status
}

type Row = {
  gateway_subscription_id: string; plan_id: string; status: string; starts_at: string | null; current_end: string | null
  cancel_at_period_end: boolean; base_minor: number
}

async function openRows(admin: SupabaseClient, tenantId: string, mode: Mode): Promise<Row[]> {
  const { data, error } = await admin
    .from('platform_subscriptions')
    .select('gateway_subscription_id, plan_id, status, starts_at, current_end, cancel_at_period_end, base_minor')
    .eq('tenant_id', tenantId).eq('mode', mode)
    .in('status', ['created', 'halted', 'paused', ...LIVE_STATUSES])
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data as Row[]
}

export async function syncTenant(admin: SupabaseClient, tenantId: string): Promise<void> {
  const mode = billingMode()
  if (!mode) return
  for (const row of await openRows(admin, tenantId, mode)) await syncSubscription(admin, row.gateway_subscription_id)
}

async function gatewayPlan(admin: SupabaseClient, mode: Mode, plan: { id: string; name: string; interval: string }, amountMinor: number) {
  const key = { plan_id: plan.id, mode, interval: plan.interval, amount_minor: amountMinor }
  const { data: known } = await admin.from('platform_gateway_plans').select('gateway_plan_id').match(key).maybeSingle()
  if (known) return (known as { gateway_plan_id: string }).gateway_plan_id
  const created = await razorpay<{ id: string }>('/plans', {
    period: plan.interval === 'year' ? 'yearly' : 'monthly',
    interval: 1,
    item: { name: `D-Axis LMS ${plan.name}`, amount: amountMinor, currency: 'INR', description: 'Includes 18% GST' },
  })
  await admin.from('platform_gateway_plans').upsert({ ...key, gateway_plan_id: created.id }, { onConflict: 'plan_id,mode,interval,amount_minor', ignoreDuplicates: true })
  return created.id
}

/** Starts (or resumes) an auto-pay checkout and returns the subscription id. */
export async function startSubscription(admin: SupabaseClient, mode: Mode, tenantId: string, planId: string, userId: string) {
  const [{ data: tenant }, { data: plan }] = await Promise.all([
    admin.from('tenants').select('id, name, status, current_period_end, trial_ends_at').eq('id', tenantId).maybeSingle(),
    admin.from('plans').select('id, name, price_minor, currency, interval, is_public').eq('id', planId).maybeSingle(),
  ])
  if (!tenant) throw new BillingError('Institute not found.', 404)
  if (tenant.status === 'suspended') throw new BillingError('This institute is suspended. Please contact D-Axis.', 403)
  if (!plan || !plan.is_public || plan.currency !== 'INR' || !(plan.price_minor > 0)) throw new BillingError('This plan is not available.')

  await syncTenant(admin, tenantId) // never start a second auto-pay on stale data
  const rows = await openRows(admin, tenantId, mode)
  const live = rows.filter((r) => LIVE_STATUSES.includes(r.status))
  if (live.some((r) => !r.cancel_at_period_end)) {
    throw new BillingError('Auto-pay is already on. Turn it off first, then choose the new plan.', 409)
  }

  // Time already paid for, or left in the trial, is never charged again.
  const free = [tenant.current_period_end, tenant.status === 'trial' ? tenant.trial_ends_at : null, ...live.map((r) => r.current_end)]
    .map((d) => (d ? Math.floor(new Date(d).getTime() / 1000) : 0))
  const paidUntil = Math.max(...free)
  const startAt = paidUntil > Date.now() / 1000 + 3600 ? paidUntil : null
  const price = withGst(plan.price_minor)

  for (const r of rows.filter((x) => x.status === 'created')) {
    const sameStart = startAt === null ? r.starts_at === null : r.starts_at !== null && Math.floor(new Date(r.starts_at).getTime() / 1000) === startAt
    if (r.plan_id === planId && r.base_minor === price.baseMinor && sameStart) return { subscriptionId: r.gateway_subscription_id, planName: plan.name }
  }
  // Anything else unfinished or failed is replaced.
  for (const r of rows.filter((x) => !LIVE_STATUSES.includes(x.status))) await cancelNow(admin, r.gateway_subscription_id)

  const sub = await razorpay<Subscription>('/subscriptions', {
    plan_id: await gatewayPlan(admin, mode, plan, price.totalMinor),
    total_count: plan.interval === 'year' ? 10 : 120,
    customer_notify: true,
    ...(startAt ? { start_at: startAt } : {}),
    notes: { purpose: 'platform_subscription', tenant_id: tenantId, plan_id: planId },
  })
  const { error } = await admin.from('platform_subscriptions').insert({
    tenant_id: tenantId, plan_id: planId, mode, gateway_subscription_id: sub.id, status: 'created',
    base_minor: price.baseMinor, gst_minor: price.gstMinor, starts_at: startAt ? new Date(startAt * 1000).toISOString() : null, created_by: userId,
  })
  if (error) {
    // Not recorded means nobody may pay it.
    await razorpay(`/subscriptions/${sub.id}/cancel`, { cancel_at_cycle_end: false }).catch(() => {})
    if (error.code === '23505') throw new BillingError('Another payment window was just opened. Please try again.', 409)
    throw new Error(error.message)
  }
  return { subscriptionId: sub.id, planName: plan.name }
}

async function cancelNow(admin: SupabaseClient, gatewayId: string) {
  await razorpay(`/subscriptions/${encodeURIComponent(gatewayId)}/cancel`, { cancel_at_cycle_end: false })
  await syncSubscription(admin, gatewayId)
}

/** Stops future charges. The institute keeps the time it has already paid for. */
export async function stopAutoPay(admin: SupabaseClient, mode: Mode, tenantId: string): Promise<void> {
  await syncTenant(admin, tenantId)
  const rows = (await openRows(admin, tenantId, mode)).filter((r) => r.status !== 'created' && !r.cancel_at_period_end)
  if (!rows.length) throw new BillingError('Auto-pay is not on.', 409)
  for (const r of rows) {
    if (r.status !== 'active') {
      await cancelNow(admin, r.gateway_subscription_id) // nothing running to finish
      continue
    }
    await razorpay(`/subscriptions/${encodeURIComponent(r.gateway_subscription_id)}/cancel`, { cancel_at_cycle_end: true })
    const { error } = await admin.from('platform_subscriptions').update({ cancel_at_period_end: true }).eq('gateway_subscription_id', r.gateway_subscription_id)
    if (error) throw new Error(error.message)
  }
}

/** Runs a route and turns errors into safe JSON answers. */
export async function answer(work: () => Promise<Record<string, unknown>>): Promise<Response> {
  try {
    return Response.json(await work())
  } catch (e: any) {
    if (e instanceof BillingError) return Response.json({ error: e.message }, { status: e.status })
    console.error('[billing] failed', { error: e?.message || String(e) })
    return Response.json({ error: 'Something went wrong. Please try again in a minute.' }, { status: 500 })
  }
}
