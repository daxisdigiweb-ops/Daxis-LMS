'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ConsoleShell } from '@/components/ConsoleShell'
import { ConfirmButton, PageHeader } from '@/components/admin/bits'
import { useTenant } from '@/lib/tenant/TenantContext'
import { supabase } from '@/lib/supabase/client'
import { LIVE_STATUSES, rupees, withGst } from '@/lib/billing/shared'

type Plan = { id: string; name: string; price_minor: number; interval: string; max_learners: number | null; max_storage_gb: number | null }
type Tenant = { plan_id: string | null; status: string; current_period_end: string | null; trial_ends_at: string | null }
type Sub = { plan_id: string; status: string; mode: string; starts_at: string | null; current_end: string | null; cancel_at_period_end: boolean; base_minor: number; gst_minor: number }
type Payment = { id: string; plan_id: string | null; amount_minor: number; period_start: string | null; period_end: string | null; paid_at: string | null; status: string; mode: string }
type Data = { plans: Plan[]; tenant: Tenant; sub: Sub | null; payments: Payment[]; allowed: boolean }

const btn = 'inline-flex items-center justify-center h-10 px-4 rounded-[12px] text-sm font-medium transition disabled:opacity-60 disabled:cursor-not-allowed'
const day = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '–')

async function call(path: string, body: Record<string, unknown>) {
  const { data: { session } } = await supabase.auth.getSession()
  const res = await fetch(`/api/billing/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error || 'Something went wrong. Please try again.')
  return json
}

function loadCheckout(): Promise<void> {
  if ((window as any).Razorpay) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve()
    script.onerror = () => { script.remove(); reject(new Error("Couldn't open the payment window. Check your connection and try again.")) }
    document.body.appendChild(script)
  })
}

export default function BillingPage() {
  const { currentTenantId } = useTenant()
  return <ConsoleShell>{currentTenantId && <Billing key={currentTenantId} tenantId={currentTenantId} />}</ConsoleShell>
}

function Billing({ tenantId }: { tenantId: string }) {
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [online, setOnline] = useState<{ canPay: boolean; testMode: boolean } | null>(null)
  const [busy, setBusy] = useState('')

  /** Loads what we know. Returns true once auto-pay is set up. */
  const read = useCallback(async (): Promise<boolean> => {
    const { data: { user } } = await supabase.auth.getUser()
    const [plans, tenant, subs, payments, member] = await Promise.all([
      supabase.from('plans').select('id, name, price_minor, interval, max_learners, max_storage_gb').eq('is_public', true).eq('currency', 'INR').gt('price_minor', 0).order('price_minor'),
      supabase.from('tenants').select('plan_id, status, current_period_end, trial_ends_at').eq('id', tenantId).single(),
      supabase.from('platform_subscriptions').select('plan_id, status, mode, starts_at, current_end, cancel_at_period_end, base_minor, gst_minor').eq('tenant_id', tenantId).in('status', ['halted', ...LIVE_STATUSES]).order('created_at', { ascending: false }),
      supabase.from('institute_invoices').select('id, plan_id, amount_minor, period_start, period_end, paid_at, status, mode').eq('tenant_id', tenantId).order('created_at', { ascending: false }).limit(60),
      supabase.from('memberships').select('role').eq('tenant_id', tenantId).eq('user_id', user?.id || '').in('role', ['owner', 'admin']).limit(1),
    ])
    if (plans.error || tenant.error || subs.error || payments.error) { setFailed(true); return false }
    setFailed(false)
    const rows = (subs.data || []) as Sub[]
    // A plan waiting to start matters more than the one it replaces.
    const sub = rows.find((s) => !s.cancel_at_period_end) || rows[0] || null
    setData({
      plans: plans.data as Plan[], tenant: tenant.data as Tenant, payments: payments.data as Payment[], allowed: !!member.data?.length, sub,
    })
    return !!sub && LIVE_STATUSES.includes(sub.status) && !sub.cancel_at_period_end
  }, [tenantId])

  const refresh = useCallback(async () => {
    const status = await call('status', { tenantId }).catch(() => null)
    if (status) setOnline(status as { canPay: boolean; testMode: boolean })
    return read()
  }, [tenantId, read])

  useEffect(() => { read().then(refresh) }, [read, refresh])

  const subscribe = async (planId: string) => {
    setBusy(planId)
    try {
      const [started] = await Promise.all([call('subscribe', { tenantId, planId }), loadCheckout()])
      const checkout = new (window as any).Razorpay({
        key: started.keyId,
        subscription_id: started.subscriptionId,
        name: 'D-Axis LMS',
        description: `${started.planName} plan`,
        prefill: { email: started.email },
        theme: { color: '#D93C3C' },
        handler: async () => {
          setBusy(planId)
          // The gateway can take a few seconds to show a new payment.
          for (let i = 0; i < 5 && !(await refresh()); i++) await new Promise((r) => setTimeout(r, 2500))
          setBusy('')
          toast.success('Auto-pay is set up. If a payment is not listed yet, it will appear in a few minutes.')
        },
        modal: { ondismiss: () => setBusy('') },
      })
      checkout.open()
    } catch (e: any) {
      toast.error(e?.message || 'Something went wrong. Please try again.')
      setBusy('')
      refresh()
    }
  }
  const stop = async () => {
    setBusy('stop')
    try {
      await call('cancel', { tenantId })
      toast.success('Auto-pay is off. You will not be charged again.')
    } catch (e: any) {
      toast.error(e?.message || 'Something went wrong. Please try again.')
    }
    await refresh()
    setBusy('')
  }

  if (failed) return <p className="text-sm">Couldn&apos;t load your billing. <button className="underline" onClick={refresh}>Try again</button></p>
  if (!data) return <div className="space-y-4" aria-label="Loading">{[0, 1].map((i) => <div key={i} className="h-32 rounded-[16px] bg-[var(--surface-2)] animate-pulse" />)}</div>
  if (!data.allowed) return <><PageHeader title="Billing" subtitle="Your D-Axis LMS plan." /><p className="text-sm">Only the institute owner or an admin can see billing.</p></>

  const { plans, tenant, sub, payments } = data
  const name = (id: string | null) => plans.find((p) => p.id === id)?.name || id || 'No plan'
  const autoPayOn = !!sub && LIVE_STATUSES.includes(sub.status) && !sub.cancel_at_period_end
  const now = new Date()
  const paidUntil = tenant.current_period_end && new Date(tenant.current_period_end) > now ? tenant.current_period_end : null
  const trialUntil = tenant.status === 'trial' && tenant.trial_ends_at && new Date(tenant.trial_ends_at) > now ? tenant.trial_ends_at : null
  const until = [paidUntil, trialUntil].filter(Boolean).sort().pop() as string | undefined

  const line = !sub ? null
    : sub.status === 'halted' ? 'Your last payment failed after several tries, so auto-pay has stopped. Choose a plan below to pay again.'
    : sub.cancel_at_period_end ? `Auto-pay is off. Your plan runs until ${day(sub.current_end)}.`
    : sub.status === 'pending' ? 'Your last payment failed. The bank will be tried again automatically. Please check your account balance or card.'
    : sub.status === 'authenticated' ? `Auto-pay is set up. The first payment of ${rupees(sub.base_minor + sub.gst_minor)} for ${name(sub.plan_id)} is on ${day(sub.starts_at)}.`
    : `Auto-pay is on. The next payment of ${rupees(sub.base_minor + sub.gst_minor)} is on ${day(sub.current_end)}.`
  const bad = sub && (sub.status === 'halted' || sub.status === 'pending')

  return (
    <>
      <PageHeader title="Billing" subtitle="Your D-Axis LMS plan, auto-pay and payments." />
      {online?.testMode && <p className="mb-5 text-sm rounded-[12px] border border-[var(--warning)]/30 bg-[var(--warning-soft)] text-amber-900 p-3">Test mode: only D-Axis can use this checkout, and no real money moves.</p>}

      <section className="card p-5 mb-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="text-sm text-[var(--muted-foreground)]">Current plan</p>
            <p className="text-2xl font-bold">{name(tenant.plan_id)}</p>
            <p className="text-sm mt-1">
              {tenant.status === 'suspended' ? 'Suspended. Please contact D-Axis.' : tenant.status === 'past_due' ? 'Payment overdue. Your public store is hidden until you pay.' : paidUntil ? `Paid until ${day(paidUntil)}` : trialUntil ? `Free trial until ${day(trialUntil)}` : 'No payment recorded for the current period'}
            </p>
          </div>
          {autoPayOn && (
            <ConfirmButton title="Turn off auto-pay?" confirmLabel="Turn off auto-pay" onConfirm={stop}
              description={until ? `You won't be charged again. Your plan keeps working until ${day(until)}.` : "You won't be charged again."}>
              <button className={`${btn} border border-[var(--border)] hover:bg-[var(--surface-2)]`} disabled={!!busy}>{busy === 'stop' ? 'Turning off…' : 'Turn off auto-pay'}</button>
            </ConfirmButton>
          )}
        </div>
        {line && <p role="status" className={`mt-4 pt-4 border-t border-[var(--border)] text-sm ${bad ? 'text-[var(--danger)]' : ''}`}>{line}</p>}
      </section>

      <h2 className="text-lg font-semibold mb-1">Plans</h2>
      <p className="text-sm text-[var(--muted-foreground)] mb-4">
        {autoPayOn ? 'To change plan, turn off auto-pay and then choose the new one. It starts when your paid time ends. To upgrade sooner, contact D-Axis.'
          : online && !online.canPay ? 'Online payment opens soon. To pay now, contact D-Axis at info@daxisdigiweb.com.'
          : until ? `Pay by UPI or card. Your first payment will be on ${day(until)}, when your current time ends.` : 'Pay by UPI or card. It renews by itself, and you can turn it off at any time.'}
      </p>
      <ul className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        {plans.map((p) => {
          const price = withGst(p.price_minor)
          const current = autoPayOn && sub!.plan_id === p.id
          return (
            <li key={p.id} className="card p-5 flex flex-col">
              <h3 className="font-semibold">{p.name}</h3>
              <p className="text-2xl font-bold mt-2 tabular-nums">{rupees(p.price_minor)}<span className="text-sm font-normal text-[var(--muted-foreground)]"> / {p.interval}</span></p>
              <p className="text-xs text-[var(--muted-foreground)] tabular-nums">{rupees(price.totalMinor)} with 18% GST</p>
              <ul className="text-sm mt-4 mb-5 space-y-1">
                {p.max_learners != null && <li>Up to {p.max_learners.toLocaleString('en-IN')} students</li>}
                {p.max_storage_gb != null && <li>{p.max_storage_gb.toLocaleString('en-IN')} GB storage</li>}
              </ul>
              <button onClick={() => subscribe(p.id)} disabled={!!busy || autoPayOn || !online?.canPay || tenant.status === 'suspended'}
                className={`${btn} mt-auto bg-[var(--brand)] text-white hover:opacity-90`}>
                {busy === p.id ? 'Please wait…' : current ? 'Your plan' : `Choose ${p.name}`}
              </button>
            </li>
          )
        })}
      </ul>

      <h2 className="text-lg font-semibold mb-3">Payments</h2>
      {!payments.length ? <p className="text-sm text-[var(--muted-foreground)]">No payments yet.</p> : (
        <div className="card p-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-[var(--muted-foreground)] border-b border-[var(--border)]">
              <th className="py-2 pr-4 font-medium">Paid on</th><th className="py-2 pr-4 font-medium">Plan</th><th className="py-2 pr-4 font-medium">Period</th><th className="py-2 text-right font-medium">Amount</th>
            </tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-2.5 pr-4 whitespace-nowrap">{day(p.paid_at)}{p.mode === 'test' && ' (test)'}</td>
                  <td className="py-2.5 pr-4">{name(p.plan_id)}</td>
                  <td className="py-2.5 pr-4 whitespace-nowrap">{day(p.period_start)} to {day(p.period_end)}</td>
                  <td className="py-2.5 text-right tabular-nums">{rupees(p.amount_minor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
