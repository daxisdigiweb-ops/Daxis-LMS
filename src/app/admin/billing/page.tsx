'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { AdminShell } from '@/components/admin/AdminShell'
import { Stat, PageHeader, fmtPrice, fmtDate } from '@/components/admin/bits'
import { fadeUp } from '@/lib/motion'
import { IndianRupee, Wallet, ReceiptText, ShoppingBag, Info } from 'lucide-react'

type PlanRow = { id: string; name: string; price_minor: number | null; interval: string | null; currency: string | null }
type TenantRow = { id: string; plan_id: string | null; status: string | null }
type PaymentRow = { id: string; order_id: string | null; amount_minor: number | null; status: string | null; method: string | null; currency: string | null; created_at: string; tenants: { name: string } | null }

const SUCCESS_STATUSES = ['captured', 'paid', 'success', 'completed', 'settled']

function statusCls(status: string | null) {
  const s = (status || '').toLowerCase()
  if (SUCCESS_STATUSES.includes(s)) return 'text-emerald-700 bg-emerald-50 border-emerald-200'
  if (['failed', 'refunded', 'cancelled'].includes(s)) return 'text-[var(--danger)] bg-[var(--danger-bg)] border-[var(--danger)]/20'
  if (['pending', 'created', 'authorized', 'initiated'].includes(s)) return 'text-amber-700 bg-amber-50 border-amber-200'
  return 'text-[var(--muted-foreground)] bg-[var(--surface-2)] border-[var(--border)]'
}

function SkeletonBilling() {
  return (
    <div className="space-y-6">
      <div className="h-16 w-72 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <div key={i} className="h-[72px] bg-[var(--surface-2)] rounded-[16px] animate-pulse" />)}
      </div>
      <div className="h-72 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
    </div>
  )
}

export default function BillingPage() {
  return (
    <AdminShell active="billing">
      <BillingInner />
    </AdminShell>
  )
}

function BillingInner() {
  const { isSuper } = useSuperAdmin()
  const [plans, setPlans] = useState<PlanRow[]>([])
  const [tenants, setTenants] = useState<TenantRow[]>([])
  const [payments, setPayments] = useState<PaymentRow[]>([])
  const [orderCount, setOrderCount] = useState(0)
  const [paymentCount, setPaymentCount] = useState(0)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const [plansQ, tenantsQ, paymentsQ, pCount, oCount] = await Promise.all([
      supabase.from('plans').select('id, name, price_minor, interval, currency').order('price_minor', { ascending: true }),
      supabase.from('tenants').select('id, plan_id, status'),
      supabase.from('payments').select('id, order_id, amount_minor, status, method, currency, created_at, tenants(name)').order('created_at', { ascending: false }).limit(200),
      supabase.from('payments').select('id', { count: 'exact', head: true }),
      supabase.from('orders').select('id', { count: 'exact', head: true }),
    ])
    setPlans((plansQ.data || []) as PlanRow[])
    setTenants((tenantsQ.data || []) as TenantRow[])
    setPayments((paymentsQ.data || []) as unknown as PaymentRow[])
    setPaymentCount(pCount.count || 0)
    setOrderCount(oCount.count || 0)
    setLoading(false)
  }, [])

  useEffect(() => { if (isSuper) load() }, [isSuper, load])
  useEffect(() => { if (!loading) fadeUp('.bl', 0.06) }, [loading])

  const mrr = useMemo(() => {
    let sum = 0
    tenants.forEach(t => {
      if (!t.plan_id || !['active', 'trial'].includes(t.status || '')) return
      const plan = plans.find(p => p.id === t.plan_id)
      if (!plan || plan.price_minor == null) return
      sum += plan.interval === 'year' ? Math.round(plan.price_minor / 12) : plan.price_minor
    })
    return sum
  }, [tenants, plans])

  const collected = useMemo(
    () => payments.filter(p => SUCCESS_STATUSES.includes((p.status || '').toLowerCase())).reduce((a, p) => a + (p.amount_minor || 0), 0),
    [payments]
  )

  const planBars = useMemo(() => plans.map(p => {
    const subs = tenants.filter(t => t.plan_id === p.id && ['active', 'trial'].includes(t.status || '')).length
    const monthly = p.price_minor == null ? 0 : (p.interval === 'year' ? Math.round(p.price_minor / 12) : p.price_minor)
    return { ...p, subs, monthly, revenue: subs * monthly }
  }), [plans, tenants])

  const maxPlanRevenue = Math.max(1, ...planBars.map(b => b.revenue))

  return (
    <div>
      {loading ? (
        <SkeletonBilling />
      ) : (
        <div className="space-y-6">
          <PageHeader title="Billing" subtitle="Subscription revenue and payments across the platform." />

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bl"><Stat icon={<IndianRupee className="w-5 h-5" />} value={Math.round(mrr / 100)} label="Est. MRR · active + trial plans" /></div>
            <div className="bl"><Stat icon={<Wallet className="w-5 h-5" />} value={Math.round(collected / 100)} label="Collected · recorded payments" /></div>
            <div className="bl"><Stat icon={<ReceiptText className="w-5 h-5" />} value={paymentCount} label="Payments recorded" /></div>
            <div className="bl"><Stat icon={<ShoppingBag className="w-5 h-5" />} value={orderCount} label="Storefront orders" /></div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <div className="card p-5 bl">
              <h2 className="font-semibold mb-1">Recurring revenue by plan</h2>
              <p className="text-xs text-[var(--muted-foreground)] mb-4">Active + trial institutes × plan price</p>
              {planBars.every(b => b.subs === 0) ? (
                <p className="text-sm text-[var(--muted-foreground)] py-4">No institutes are on a paid plan yet.</p>
              ) : (
                <div className="space-y-3">
                  {planBars.filter(b => b.subs > 0).map(b => (
                    <div key={b.id}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium">{b.name} <span className="text-xs text-[var(--muted-foreground)]">· {b.subs} institute{b.subs > 1 ? 's' : ''}</span></span>
                        <span className="font-medium">{fmtPrice(b.revenue, b.currency || 'INR')}/mo</span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--surface-2)] overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${Math.max(6, (b.revenue / maxPlanRevenue) * 100)}%`, background: 'var(--brand,#D93C3C)' }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-5 bl">
              <div className="flex items-center gap-2 mb-1">
                <Info className="w-4 h-4 text-[var(--info)]" />
                <h2 className="font-semibold">What&apos;s wired today</h2>
              </div>
              <ul className="text-sm space-y-2.5 mt-3">
                <li className="flex items-start gap-2"><span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-500 flex-none" /><span><b>Online payments are coming soon</b> — the payment gateway (PayGlocal) is pending approval. Storefront orders are recorded as pending until checkout goes live.</span></li>
                <li className="flex items-start gap-2"><span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-500 flex-none" /><span><b>Subscription invoices aren&apos;t tracked yet</b> — there is no invoices table in the database, so renewals and plan invoices won&apos;t show until one is created.</span></li>
                <li className="flex items-start gap-2"><span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-500 flex-none" /><span><b>MRR is estimated</b> from active institutes × their plan price — actual collections may differ.</span></li>
              </ul>
            </div>
          </div>

          <div className="card p-5 bl">
            <h2 className="font-semibold mb-4">Recent payments</h2>
            {payments.length === 0 ? (
              <div className="py-10 text-center">
                <Wallet className="w-8 h-8 text-[var(--muted-foreground)] mx-auto mb-3" />
                <p className="font-medium mb-1">Ready when payments go live</p>
                <p className="text-sm text-[var(--muted-foreground)] max-w-md mx-auto">Online checkout isn&apos;t live yet — the payment gateway (PayGlocal) is pending approval. Once it goes live, every payment lands here with its institute, method and status — no fake numbers until then.</p>
              </div>
            ) : (
              <div className="overflow-auto">
                <table className="w-full text-sm">
                  <thead className="text-[var(--muted-foreground)] text-xs uppercase tracking-wide">
                    <tr>
                      <th className="text-left p-2 font-medium">Date</th>
                      <th className="text-left p-2 font-medium">Institute</th>
                      <th className="text-left p-2 font-medium">Method</th>
                      <th className="text-left p-2 font-medium">Status</th>
                      <th className="text-left p-2 font-medium">Order</th>
                      <th className="text-right p-2 font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map(p => (
                      <tr key={p.id} className="border-t border-[var(--border)]">
                        <td className="p-2 whitespace-nowrap">{fmtDate(p.created_at)}</td>
                        <td className="p-2">{p.tenants?.name || '—'}</td>
                        <td className="p-2 capitalize">{p.method || '—'}</td>
                        <td className="p-2"><span className={`text-xs font-semibold rounded-full px-2 py-0.5 border capitalize ${statusCls(p.status)}`}>{p.status || '—'}</span></td>
                        <td className="p-2 font-mono text-xs text-[var(--muted-foreground)]">{p.order_id ? `${p.order_id.slice(0, 8)}…` : '—'}</td>
                        <td className="p-2 text-right font-medium">{fmtPrice(p.amount_minor, p.currency || 'INR')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
