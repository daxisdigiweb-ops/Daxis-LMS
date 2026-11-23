'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { AdminShell } from '@/components/admin/AdminShell'
import InstituteEditorPanel, { TenantRow } from '@/components/admin/institute-editor'
import { Stat, PageHeader, fmtPrice, timeAgo, fmtDate } from '@/components/admin/bits'
import { dashboardEntrance } from '@/lib/motion'
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { Building2, Users, BookOpen, GraduationCap, UserPlus, UserRound, IndianRupee, Plus, Layers, Sparkles, ArrowUpRight, CreditCard } from 'lucide-react'

type PlanRow = { id: string; name: string; price_minor: number | null; interval: string | null; currency: string | null }
type EnrollRow = { id: string; user_id: string; course_id: string; tenant_id: string; started_at: string | null; courses: { title: string } | null }
type PaymentRow = { id: string; amount_minor: number | null; status: string | null; method: string | null; currency: string | null; created_at: string; tenants: { name: string } | null }
type ProfileRow = { id: string; email: string | null; full_name: string | null; created_at: string }

type FeedItem = { type: 'institute' | 'enroll' | 'signup'; text: string; sub: string; at: number }

const SUCCESS_STATUSES = ['captured', 'paid', 'success', 'completed', 'settled']
const PIE_COLORS = ['#D93C3C', '#2E90FA', '#12B76A', '#F79009', '#8B5CF6', '#94A3B8']

function SkeletonOverview() {
  return (
    <div className="space-y-6">
      <div className="h-16 w-72 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {[...Array(5)].map((_, i) => <div key={i} className="h-[72px] bg-[var(--surface-2)] rounded-[16px] animate-pulse" />)}
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 h-64 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
        <div className="h-64 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
      </div>
      <div className="h-72 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
    </div>
  )
}

export default function AdminOverviewPage() {
  return (
    <AdminShell active="overview">
      <OverviewInner />
    </AdminShell>
  )
}

function OverviewInner() {
  const { isSuper } = useSuperAdmin()
  const [loading, setLoading] = useState(true)
  const [tenants, setTenants] = useState<TenantRow[]>([])
  const [plans, setPlans] = useState<PlanRow[]>([])
  const [stats, setStats] = useState({ students: 0, courses: 0, enrollments: 0 })
  const [enrollChart, setEnrollChart] = useState<{ day: string; count: number }[]>([])
  const [instChart, setInstChart] = useState<{ month: string; count: number }[]>([])
  const [planDist, setPlanDist] = useState<{ name: string; value: number }[]>([])
  const [feed, setFeed] = useState<FeedItem[]>([])
  const [payments, setPayments] = useState<PaymentRow[]>([])
  const [brand, setBrand] = useState('#D93C3C')
  const [editorOpen, setEditorOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const since30 = new Date(Date.now() - 29 * 864e5).toISOString()
    const [tenantsQ, plansQ, studentsQ, coursesQ, enrQ, enrRecentQ, enrSeriesQ, paymentsQ, signupsQ] = await Promise.all([
      supabase.from('tenants').select('*').order('created_at', { ascending: false }),
      supabase.from('plans').select('id, name, price_minor, interval, currency').order('price_minor', { ascending: true }),
      supabase.from('memberships').select('id', { count: 'exact', head: true }).eq('is_active', true).in('role', ['student', 'parent']),
      supabase.from('courses').select('id', { count: 'exact', head: true }),
      supabase.from('enrollments').select('id', { count: 'exact', head: true }),
      supabase.from('enrollments').select('id, user_id, course_id, tenant_id, started_at, courses(title)').order('started_at', { ascending: false }).limit(8),
      supabase.from('enrollments').select('started_at').gte('started_at', since30).order('started_at', { ascending: false }).limit(2000),
      supabase.from('payments').select('id, amount_minor, status, method, currency, created_at, tenants(name)').order('created_at', { ascending: false }).limit(8),
      supabase.from('profiles').select('id, email, full_name, created_at').order('created_at', { ascending: false }).limit(6),
    ])
    const tRows = (tenantsQ.data || []) as TenantRow[]
    const pRows = (plansQ.data || []) as PlanRow[]
    setTenants(tRows)
    setPlans(pRows)
    setStats({ students: studentsQ.count || 0, courses: coursesQ.count || 0, enrollments: enrQ.count || 0 })

    const growth = new Map<string, number>()
    const now = new Date()
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      growth.set(d.toISOString().slice(0, 7), 0)
    }
    tRows.forEach(t => {
      const key = (t.created_at || '').slice(0, 7)
      if (growth.has(key)) growth.set(key, (growth.get(key) || 0) + 1)
    })
    let cum = Math.max(0, tRows.length - Array.from(growth.values()).reduce((a, b) => a + b, 0))
    setInstChart(Array.from(growth.entries()).map(([month, count]) => {
      cum += count
      const [y, m] = month.split('-')
      return { month: new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }), count: cum }
    }))

    const buckets = new Map<string, number>()
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 864e5)
      buckets.set(d.toISOString().slice(0, 10), 0)
    }
    ;((enrSeriesQ.data || []) as { started_at: string }[]).forEach(e => {
      const key = (e.started_at || '').slice(0, 10)
      if (buckets.has(key)) buckets.set(key, (buckets.get(key) || 0) + 1)
    })
    setEnrollChart(Array.from(buckets.entries()).map(([day, count]) => ({ day: new Date(day + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), count })))

    const dist = new Map<string, number>()
    tRows.forEach(t => {
      const name = pRows.find(p => p.id === t.plan_id)?.name || t.plan_id || 'No plan'
      dist.set(name, (dist.get(name) || 0) + 1)
    })
    setPlanDist(Array.from(dist.entries()).map(([name, value]) => ({ name, value })))

    const enrRows = (enrRecentQ.data || []) as unknown as EnrollRow[]
    const tName: Record<string, string> = {}
    tRows.forEach(t => { tName[t.id] = t.name })
    const feedItems: FeedItem[] = [
      ...tRows.slice(0, 5).map(t => ({ type: 'institute' as const, text: `${t.name} joined the platform`, sub: `New institute · /${t.slug}`, at: new Date(t.created_at).getTime() })),
      ...enrRows.map(e => ({ type: 'enroll' as const, text: `New enrollment at ${tName[e.tenant_id] || 'an institute'}`, sub: e.courses?.title || 'A course', at: new Date(e.started_at || 0).getTime() })),
      ...(((signupsQ.data || []) as ProfileRow[]).map(p => ({ type: 'signup' as const, text: `${p.full_name || p.email?.split('@')[0] || 'Someone'} signed up`, sub: p.email || '', at: new Date(p.created_at).getTime() }))),
    ].sort((a, b) => b.at - a.at).slice(0, 10)
    setFeed(feedItems)

    setPayments((paymentsQ.data || []) as unknown as PaymentRow[])
    setLoading(false)
  }, [])

  useEffect(() => { if (isSuper) load() }, [isSuper, load])
  useEffect(() => {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim()
    if (v) setBrand(v)
  }, [])
  useEffect(() => {
    if (loading) return
    dashboardEntrance(
      { hero: '.dx-head', heroInner: '.dx-head .dx-head-line', stats: '.dx-tile', panels: '.dx-panel' },
      { panelsAt: 0.4, panelsStagger: 0.07 },
    )
  }, [loading])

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

  const activeCount = tenants.filter(t => t.status === 'active').length
  const trialCount = tenants.filter(t => t.status === 'trial').length
  const suspendedCount = tenants.filter(t => t.status === 'suspended').length

  const feedIcon = {
    institute: <Building2 className="w-4 h-4" />,
    enroll: <UserPlus className="w-4 h-4" />,
    signup: <UserRound className="w-4 h-4" />,
  }

  return (
    <div>
      {loading ? (
        <SkeletonOverview />
      ) : (
        <div className="space-y-6">
          <PageHeader
            title="Overview"
            subtitle="The whole platform at a glance."
            actions={
              <>
                <button
                  onClick={() => setEditorOpen(true)}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 transition"
                >
                  <Plus className="w-4 h-4" /> New institute
                </button>
                <Link href="/admin/plans" className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] text-white text-sm font-medium hover:opacity-90 transition" style={{ background: 'var(--accent,#1A1F2E)' }}>
                  <Layers className="w-4 h-4" /> Plans
                </Link>
                <Link href="/admin/members" className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-sm font-medium hover:bg-[var(--surface-2)] transition">
                  <Users className="w-4 h-4" /> Members
                </Link>
              </>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <div className="ov"><Stat icon={<Building2 className="w-5 h-5" />} value={tenants.length} label={`Institutes · ${activeCount} active, ${trialCount} trial, ${suspendedCount} suspended`} delay={0.15} /></div>
            <div className="ov"><Stat icon={<Users className="w-5 h-5" />} value={stats.students} label="Students platform-wide" delay={0.23} /></div>
            <div className="ov"><Stat icon={<BookOpen className="w-5 h-5" />} value={stats.courses} label="Courses across institutes" delay={0.31} /></div>
            <div className="ov"><Stat icon={<GraduationCap className="w-5 h-5" />} value={stats.enrollments} label="Enrollments" delay={0.39} /></div>
            <div className="ov"><Stat icon={<IndianRupee className="w-5 h-5" />} value={Math.round(mrr / 100)} label="Est. MRR · active + trial plans" delay={0.47} /></div>
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <div className="card stat-card p-5 lg:col-span-2 ov dx-panel">
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="w-4 h-4 text-[var(--brand)]" />
                <h2 className="font-semibold">Institutes growth</h2>
              </div>
              <p className="text-xs text-[var(--muted-foreground)] mb-4">Cumulative institutes · last 12 months</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={instChart} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="instFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={brand} stopOpacity={0.25} />
                        <stop offset="100%" stopColor={brand} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', fontSize: 12 }} labelStyle={{ color: 'var(--foreground)', fontWeight: 600 }} cursor={{ stroke: 'var(--border)' }} />
                    <Area type="monotone" dataKey="count" name="Institutes" stroke={brand} strokeWidth={2.5} fill="url(#instFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card stat-card p-5 ov dx-panel">
              <h2 className="font-semibold mb-1">Plan distribution</h2>
              <p className="text-xs text-[var(--muted-foreground)] mb-2">Institutes per plan</p>
              {planDist.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">No institutes yet.</p>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={planDist} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3} strokeWidth={0}>
                        {planDist.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex flex-wrap justify-center gap-2 -mt-3">
                    {planDist.map((p, i) => (
                      <span key={p.name} className="text-[11px] flex items-center gap-1.5 text-[var(--muted-foreground)]">
                        <span className="w-2 h-2 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                        {p.name} ({p.value})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <div className="card stat-card p-5 lg:col-span-2 ov dx-panel">
              <h2 className="font-semibold mb-1">Enrollments</h2>
              <p className="text-xs text-[var(--muted-foreground)] mb-4">Across all institutes · last 30 days</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={enrollChart} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', fontSize: 12 }} labelStyle={{ color: 'var(--foreground)', fontWeight: 600 }} cursor={{ fill: 'var(--surface-2)' }} />
                    <Bar dataKey="count" name="Enrollments" fill={brand} radius={[6, 6, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card stat-card p-5 ov dx-panel">
              <h2 className="font-semibold mb-4">Recent activity</h2>
              {feed.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">Nothing happening yet.</p>
              ) : (
                <ul className="space-y-3">
                  {feed.map((a, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <div className={`w-8 h-8 rounded-full grid place-items-center flex-none ${a.type === 'institute' ? 'bg-[var(--brand)]/10 text-[var(--brand)]' : a.type === 'enroll' ? 'bg-[var(--info-soft)] text-[var(--info)]' : 'bg-[var(--success-soft)] text-[var(--success)]'}`}>
                        {feedIcon[a.type]}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm leading-snug">{a.text}</div>
                        <div className="text-xs text-[var(--muted-foreground)] truncate">{a.sub} · {timeAgo(new Date(a.at).toISOString())}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="card p-5 ov dx-panel">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[var(--brand)]" />
                <h2 className="font-semibold">Recent payments</h2>
              </div>
              <Link href="/admin/billing" className="text-xs text-[var(--brand)] inline-flex items-center gap-1 hover:opacity-80 transition">
                View billing <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>
            {payments.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">No payments recorded yet — this fills in once online checkout goes live (payment gateway pending approval).</p>
            ) : (
              <div className="overflow-auto">
                <table className="w-full text-sm">
                  <thead className="text-[var(--muted-foreground)] text-xs uppercase tracking-wide">
                    <tr>
                      <th className="text-left p-2 font-medium">Date</th>
                      <th className="text-left p-2 font-medium">Institute</th>
                      <th className="text-left p-2 font-medium">Method</th>
                      <th className="text-left p-2 font-medium">Status</th>
                      <th className="text-right p-2 font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map(p => (
                      <tr key={p.id} className="border-t border-[var(--border)]">
                        <td className="p-2 whitespace-nowrap">{fmtDate(p.created_at)}</td>
                        <td className="p-2">{p.tenants?.name || '—'}</td>
                        <td className="p-2 capitalize">{p.method || '—'}</td>
                        <td className="p-2"><span className="text-xs capitalize">{p.status || '—'}</span></td>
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

      <InstituteEditorPanel open={editorOpen} tenant={null} onOpenChange={setEditorOpen} onSaved={load} />
    </div>
  )
}
