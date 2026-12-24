'use client'

import { useCallback, useEffect, useMemo, useState, Suspense } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { AdminShell } from '@/components/admin/AdminShell'
import { Stat, PageHeader, TenantStatusBadge, fmtDate } from '@/components/admin/bits'
import { fadeUp } from '@/lib/motion'
import { IndianRupee, Wallet, CheckCircle2, Clock3, AlertTriangle } from 'lucide-react'

type SubTenant = {
  id: string
  name: string
  slug: string
  plan_id: string | null
  status: string | null
  trial_ends_at: string | null
  current_period_end: string | null
}

type PlanRow = { id: string; name: string; price_minor: number | null; interval: string | null; currency: string | null }

type Filter = 'all' | 'trial' | 'active' | 'past_due' | 'soon'

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'trial', label: 'Trialing' },
  { key: 'active', label: 'Active' },
  { key: 'past_due', label: 'Past due' },
  { key: 'soon', label: 'Expiring soon' },
]

function SkeletonSubs() {
  return (
    <div className="space-y-6">
      <div className="h-16 w-72 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[...Array(5)].map((_, i) => <div key={i} className="h-[72px] bg-[var(--surface-2)] rounded-[16px] animate-pulse" />)}
      </div>
      <div className="h-96 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
    </div>
  )
}

export default function SubscriptionsPage() {
  return (
    <AdminShell active="subscriptions">
      <Suspense fallback={<SkeletonSubs />}>
        <SubsInner />
      </Suspense>
    </AdminShell>
  )
}

function SubsInner() {
  const { isSuper } = useSuperAdmin()
  const [tenants, setTenants] = useState<SubTenant[]>([])
  const [plans, setPlans] = useState<PlanRow[]>([])
  const [collectedMinor, setCollectedMinor] = useState(0)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<Filter>('all')

  const load = useCallback(async () => {
    setLoading(true)
    const [tenantQ, planQ, invoiceQ] = await Promise.all([
      supabase.from('tenants').select('id, name, slug, plan_id, status, trial_ends_at, current_period_end').order('created_at', { ascending: false }),
      supabase.from('plans').select('id, name, price_minor, interval, currency'),
      supabase.from('institute_invoices').select('amount_minor, status, paid_at').neq('mode', 'test'),
    ])
    setTenants((tenantQ.data || []) as unknown as SubTenant[])
    setPlans((planQ.data || []) as unknown as PlanRow[])
    const invoices = (invoiceQ.data || []) as unknown as { amount_minor: number | null; status: string | null }[]
    setCollectedMinor(invoices.filter(i => i.status === 'paid').reduce((s, i) => s + (i.amount_minor || 0), 0))
    setLoading(false)
  }, [])

  useEffect(() => { if (isSuper) load() }, [isSuper, load])
  useEffect(() => { if (!loading) fadeUp('.dt-block', 0.06) }, [loading])
  useEffect(() => { if (!loading) fadeUp('.sub-row', 0.03) }, [loading, filter])

  const plansById = useMemo(() => new Map(plans.map(p => [p.id, p])), [plans])

  const stats = useMemo(() => {
    let mrrMinor = 0
    let active = 0
    let trialing = 0
    let pastDue = 0
    for (const t of tenants) {
      if (t.status === 'active') {
        active++
        const p = t.plan_id ? plansById.get(t.plan_id) : undefined
        if (p?.price_minor != null) mrrMinor += p.interval === 'year' ? Math.round(p.price_minor / 12) : p.price_minor
      }
      if (t.status === 'trial') trialing++
      if (t.status === 'past_due') pastDue++
    }
    return { mrrMinor, active, trialing, pastDue }
  }, [tenants, plansById])

  const filtered = useMemo(() => {
    if (filter === 'all') return tenants
    if (filter === 'soon') {
      const cutoff = Date.now() + 7 * 24 * 3600 * 1000
      return tenants.filter(t => [t.trial_ends_at, t.current_period_end].some(d => {
        if (!d) return false
        const ts = new Date(d).getTime()
        return ts >= Date.now() && ts <= cutoff
      }))
    }
    return tenants.filter(t => t.status === filter)
  }, [tenants, filter])

  const planName = (id: string | null) => (id ? plansById.get(id)?.name || '—' : '—')

  return (
    <div>
      {loading ? (
        <SkeletonSubs />
      ) : (
        <div className="space-y-6">
          <PageHeader
            title="Subscriptions"
            subtitle="Revenue and subscription health across every institute."
          />

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 dt-block">
            <Stat icon={<IndianRupee className="w-5 h-5" />} value={stats.mrrMinor} label="MRR" money />
            <Stat icon={<Wallet className="w-5 h-5" />} value={collectedMinor} label="Collected revenue" money />
            <Stat icon={<CheckCircle2 className="w-5 h-5" />} value={stats.active} label="Active" />
            <Stat icon={<Clock3 className="w-5 h-5" />} value={stats.trialing} label="Trialing" />
            <Stat icon={<AlertTriangle className="w-5 h-5" />} value={stats.pastDue} label="Past due" />
          </div>

          <div className="card p-4 dt-block">
            <div className="flex gap-1.5 flex-wrap mb-4">
              {FILTERS.map(f => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${filter === f.key ? 'text-white' : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}
                  style={filter === f.key ? { background: 'var(--brand,#D93C3C)' } : undefined}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="text-[var(--muted-foreground)] text-xs uppercase tracking-wide">
                  <tr>
                    <th className="text-left p-2 font-medium">Institute</th>
                    <th className="text-left p-2 font-medium">Plan</th>
                    <th className="text-left p-2 font-medium">Status</th>
                    <th className="text-left p-2 font-medium">Trial ends</th>
                    <th className="text-left p-2 font-medium">Next renewal</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(t => (
                    <tr key={t.id} className="border-t border-[var(--border)] sub-row hover:bg-[var(--surface-2)]/60 transition">
                      <td className="p-2">
                        <Link href={`/admin/institutes/${t.id}`} className="font-medium hover:text-[var(--brand)] transition">{t.name}</Link>
                        <div className="text-xs text-[var(--muted-foreground)]">/{t.slug}</div>
                      </td>
                      <td className="p-2">{planName(t.plan_id)}</td>
                      <td className="p-2"><TenantStatusBadge status={t.status} /></td>
                      <td className="p-2 whitespace-nowrap">{fmtDate(t.trial_ends_at)}</td>
                      <td className="p-2 whitespace-nowrap">{fmtDate(t.current_period_end)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <div className="p-10 text-center">
                  <p className="text-[var(--muted-foreground)]">No institutes match this filter.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
