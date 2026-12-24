'use client'

import { useCallback, useEffect, useState, Suspense } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { AdminShell } from '@/components/admin/AdminShell'
import InstituteEditorPanel, { TenantRow } from '@/components/admin/institute-editor'
import { TenantStatusBadge, RoleBadge, ConfirmButton, fmtDate, fmtPrice, inputCls, labelCls } from '@/components/admin/bits'
import { InvitesPanel } from '@/components/shared/invites-panel'
import { fadeUp } from '@/lib/motion'
import { ArrowLeft, ExternalLink, Pencil, Ban, RotateCcw, Clock3, Globe, Palette, Users, CreditCard, Wallet, Receipt } from 'lucide-react'

type Member = {
  id: string
  user_id: string
  role: string | null
  is_active: boolean | null
  created_at: string
  profiles: { full_name: string | null; email: string | null; avatar_url: string | null } | null
}

type PlanRow = { id: string; name: string; price_minor: number | null; interval: string | null; currency: string | null }
type InvoiceRow = {
  note?: string | null
  mode?: string | null
  id: string
  amount_minor: number | null
  currency: string | null
  period_start: string | null
  period_end: string | null
  status: string | null
  created_at: string
}
type TenantBilling = TenantRow & { current_period_end: string | null }

function addInterval(from: Date, interval?: string | null) {
  const d = new Date(from.getTime())
  if (interval === 'year') d.setFullYear(d.getFullYear() + 1)
  else d.setMonth(d.getMonth() + 1)
  return d
}

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

function defaultTrialEnd() {
  const d = new Date()
  d.setDate(d.getDate() + 14)
  return d.toISOString().slice(0, 10)
}

function InvoiceStatusBadge({ status }: { status: string | null | undefined }) {
  const map: Record<string, string> = {
    paid: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    due: 'text-amber-700 bg-amber-50 border-amber-200',
    void: 'bg-[var(--surface-2)] text-[var(--muted-foreground)] border-[var(--border)]',
  }
  return (
    <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 border capitalize flex-none ${map[status || ''] || map.void}`}>
      {status || 'unknown'}
    </span>
  )
}

function SkeletonDetail() {
  return (
    <div className="space-y-6">
      <div className="h-16 w-80 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[...Array(4)].map((_, i) => <div key={i} className="h-36 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />)}
      </div>
      <div className="h-64 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
    </div>
  )
}

export default function InstituteDetailPage() {
  return (
    <AdminShell active="institutes">
      <Suspense fallback={<SkeletonDetail />}>
        <DetailInner />
      </Suspense>
    </AdminShell>
  )
}

function DetailInner() {
  const params = useParams()
  const id = (params?.id as string) || ''

  const [tenant, setTenant] = useState<TenantBilling | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [planName, setPlanName] = useState<string>('—')
  const [loading, setLoading] = useState(true)
  const [missing, setMissing] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [plans, setPlans] = useState<PlanRow[]>([])
  const [invoices, setInvoices] = useState<InvoiceRow[]>([])
  const [planChoice, setPlanChoice] = useState('')
  const [trialDate, setTrialDate] = useState('')
  const [savingPlan, setSavingPlan] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [payStart, setPayStart] = useState('')
  const [recording, setRecording] = useState(false)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    const [{ data: t }, { data: m }, { data: inv }] = await Promise.all([
      supabase.from('tenants').select('*').eq('id', id).maybeSingle(),
      supabase.from('memberships').select('id, user_id, role, is_active, created_at').eq('tenant_id', id).order('created_at', { ascending: true }),
      supabase.from('institute_invoices').select('*').eq('tenant_id', id).order('created_at', { ascending: false }),
    ])
    if (!t) { setMissing(true); setLoading(false); return }
    const row = t as TenantBilling
    setTenant(row)
    setPlanChoice(row.plan_id || '')
    setTrialDate(row.trial_ends_at ? String(row.trial_ends_at).slice(0, 10) : defaultTrialEnd())
    setInvoices((inv || []) as unknown as InvoiceRow[])
    const memberRows = (m || []) as unknown as { id: string; user_id: string; role: string | null; is_active: boolean | null; created_at: string }[]
    const userIds = Array.from(new Set(memberRows.map(r => r.user_id).filter(Boolean)))
    let profiles: { id: string; full_name: string | null; email: string | null; avatar_url: string | null }[] = []
    if (userIds.length) {
      const { data: profs } = await supabase.from('profiles').select('id, full_name, email, avatar_url').in('id', userIds)
      profiles = ((profs || []) as unknown as { id: string; full_name: string | null; email: string | null; avatar_url: string | null }[])
    }
    const byId = new Map(profiles.map(p => [p.id, p]))
    setMembers(memberRows.map(r => ({ ...r, profiles: byId.get(r.user_id) || null })))
    if (row.plan_id) {
      const { data: plan } = await supabase.from('plans').select('name').eq('id', row.plan_id).maybeSingle()
      setPlanName((plan as any)?.name || row.plan_id)
    } else {
      setPlanName('—')
    }
    setLoading(false)
  }, [id])

  useEffect(() => { load() }, [load])
  useEffect(() => { if (!loading) fadeUp('.dt-block', 0.06) }, [loading])

  const setStatus = async (status: string, message?: string) => {
    if (!tenant) return
    const { error } = await supabase.from('tenants').update({ status }).eq('id', tenant.id)
    if (error) { toast.error(error.message); return }
    setTenant(t => (t ? { ...t, status } : t))
    toast.success(message || (status === 'suspended' ? 'Institute suspended' : 'Institute activated'))
  }

  useEffect(() => {
    supabase.from('plans').select('id,name,price_minor,interval,currency').order('price_minor').then(({ data }) => setPlans((data || []) as unknown as PlanRow[]))
  }, [])

  const applyPlan = async () => {
    if (!tenant) return
    setSavingPlan(true)
    const { error } = await supabase.from('tenants').update({ plan_id: planChoice || null }).eq('id', tenant.id)
    setSavingPlan(false)
    if (error) { toast.error(error.message); return }
    toast.success('Plan updated')
    load()
  }

  const applyTrial = async () => {
    if (!tenant) return
    if (!trialDate) { toast.error('Pick a trial end date'); return }
    const { error } = await supabase.from('tenants').update({ status: 'trial', trial_ends_at: new Date(trialDate + 'T00:00:00Z').toISOString() }).eq('id', tenant.id)
    if (error) { toast.error(error.message); return }
    toast.success('Trial updated')
    load()
  }

  const markActive = async () => {
    if (!tenant) return
    const now = Date.now()
    const cpe = tenant.current_period_end ? new Date(tenant.current_period_end).getTime() : 0
    const patch: { status: string; current_period_end?: string } = { status: 'active' }
    if (!cpe || cpe < now) patch.current_period_end = addInterval(new Date(), currentPlan?.interval).toISOString()
    const { error } = await supabase.from('tenants').update(patch).eq('id', tenant.id)
    if (error) { toast.error(error.message); return }
    toast.success('Institute activated')
    load()
  }

  const openPayment = () => {
    if (!tenant) return
    setPayAmount(currentPlan?.price_minor != null ? String(currentPlan.price_minor / 100) : '')
    setPayStart(tenant.current_period_end ? String(tenant.current_period_end).slice(0, 10) : todayStr())
    setPayOpen(true)
  }

  const submitPayment = async () => {
    if (!tenant) return
    const amount = Number(payAmount)
    if (!payAmount.trim() || !Number.isFinite(amount) || amount <= 0) { toast.error('Enter a valid amount'); return }
    if (!payStart) { toast.error('Pick a period start date'); return }
    setRecording(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const periodEnd = addInterval(new Date(payStart + 'T00:00:00Z'), currentPlan?.interval).toISOString().slice(0, 10)
      const { error: insErr } = await supabase.from('institute_invoices').insert({
        tenant_id: tenant.id,
        plan_id: tenant.plan_id || null,
        amount_minor: Math.round(amount * 100),
        currency: tenant.currency || 'INR',
        period_start: payStart,
        period_end: periodEnd,
        status: 'paid',
        paid_at: new Date().toISOString(),
        created_by: user?.id ?? null,
      })
      if (insErr) throw insErr
      const cpe = tenant.current_period_end ? new Date(tenant.current_period_end).getTime() : 0
      const nextEnd = addInterval(new Date(Math.max(Date.now(), cpe)), currentPlan?.interval).toISOString()
      const { error: upErr } = await supabase.from('tenants').update({ status: 'active', current_period_end: nextEnd }).eq('id', tenant.id)
      if (upErr) throw upErr
      toast.success('Payment recorded')
      setPayOpen(false)
      load()
    } catch (e: any) {
      toast.error(e?.message || 'Could not record the payment.')
    } finally {
      setRecording(false)
    }
  }

  if (loading) return <SkeletonDetail />
  if (missing || !tenant) {
    return (
      <div className="card p-10 text-center">
        <p className="text-[var(--muted-foreground)]">Institute not found.</p>
        <Link href="/admin" className="text-sm text-[var(--brand)] mt-3 inline-block">Back to institutes</Link>
      </div>
    )
  }

  const currentPlan = plans.find(p => p.id === tenant.plan_id) || null
  const payEndPreview = payStart ? fmtDate(addInterval(new Date(payStart + 'T00:00:00Z'), currentPlan?.interval).toISOString().slice(0, 10)) : '—'
  const b = (tenant.branding || {}) as any
  const owners = members.filter(m => m.role === 'owner')
  const teachers = members.filter(m => ['teacher', 'instructor'].includes(m.role || ''))
  const students = members.filter(m => ['student', 'parent'].includes(m.role || ''))

  return (
    <div className="space-y-6">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition">
        <ArrowLeft className="w-4 h-4" /> All institutes
      </Link>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold">{tenant.name}</h1>
            <TenantStatusBadge status={tenant.status} />
          </div>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">/store/{tenant.slug} · created {fmtDate(tenant.created_at)}</p>
        </div>
        <div className="flex gap-2 flex-none">
          <a href={`/store/${tenant.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-sm font-medium hover:bg-[var(--surface-2)] transition">
            <ExternalLink className="w-4 h-4" /> Storefront
          </a>
          {tenant.status === 'suspended' ? (
            <button onClick={() => setStatus('active')} className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] text-white text-sm font-medium hover:opacity-90 transition" style={{ background: 'var(--accent,#1A1F2E)' }}>
              <RotateCcw className="w-4 h-4" /> Activate
            </button>
          ) : (
            <ConfirmButton title={`Suspend ${tenant.name}?`} description="The institute will lose access until reactivated." confirmLabel="Suspend" onConfirm={() => setStatus('suspended')}>
              <button className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] text-white text-sm font-medium hover:opacity-90 transition" style={{ background: 'var(--accent,#1A1F2E)' }}>
                <Ban className="w-4 h-4" /> Suspend
              </button>
            </ConfirmButton>
          )}
          <button onClick={() => setEditorOpen(true)} className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 transition">
            <Pencil className="w-4 h-4" /> Edit
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5 dt-block">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4"><CreditCard className="w-3.5 h-3.5" /> Subscription</div>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Plan</span><span className="font-medium">{planName}</span></div>
            <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Pack</span><span className="font-medium">{tenant.pack || '—'}</span></div>
            <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Status</span><span className="font-medium capitalize">{(tenant.status || '—').replace('_', ' ')}</span></div>
          </div>
        </div>
        <div className="card p-5 dt-block">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4"><Globe className="w-3.5 h-3.5" /> Localization & domain</div>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Currency</span><span className="font-medium">{tenant.currency || '—'}</span></div>
            <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Locale</span><span className="font-medium">{tenant.locale || '—'}</span></div>
            <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Timezone</span><span className="font-medium">{tenant.timezone || '—'}</span></div>
            <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Custom domain</span><span className="font-medium">{tenant.custom_domain || '—'}</span></div>
          </div>
        </div>
        <div className="card p-5 dt-block">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4"><Palette className="w-3.5 h-3.5" /> Branding</div>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[10px] border border-[var(--border)]" style={{ background: b.primary || '#D93C3C' }} title="Primary" />
            <div className="w-9 h-9 rounded-[10px] border border-[var(--border)]" style={{ background: b.accent || '#1A1F2E' }} title="Accent" />
            <div className="text-sm text-[var(--muted-foreground)]">{b.primary || '#D93C3C'} · {b.accent || '#1A1F2E'}</div>
          </div>
          {b.logo_url && <div className="mt-3"><img src={b.logo_url} alt="Logo" className="h-9 rounded-[8px] border border-[var(--border)]" /></div>}
        </div>
        <div className="card p-5 dt-block">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4"><Clock3 className="w-3.5 h-3.5" /> Timeline</div>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Created</span><span className="font-medium">{fmtDate(tenant.created_at)}</span></div>
            <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Trial ends</span><span className="font-medium">{fmtDate(tenant.trial_ends_at)}</span></div>
          </div>
        </div>
      </div>

      <div className="card p-5 dt-block">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)]"><Wallet className="w-3.5 h-3.5" /> Subscription management</div>
          <button onClick={openPayment} className="inline-flex items-center gap-2 h-9 px-3 rounded-[10px] bg-[var(--brand)] text-white text-xs font-medium hover:opacity-90 transition">
            <Receipt className="w-3.5 h-3.5" /> Record payment
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <div className="rounded-[12px] border border-[var(--border)] p-3 min-w-0">
            <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)]">Plan</div>
            <div className="text-sm font-medium mt-1 truncate">{currentPlan ? currentPlan.name : 'No plan'}</div>
            <div className="text-xs text-[var(--muted-foreground)]">{currentPlan ? `${fmtPrice(currentPlan.price_minor, currentPlan.currency)}${currentPlan.interval ? ` /${currentPlan.interval}` : ''}` : '—'}</div>
          </div>
          <div className="rounded-[12px] border border-[var(--border)] p-3">
            <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)]">Status</div>
            <div className="mt-2"><TenantStatusBadge status={tenant.status} /></div>
          </div>
          {tenant.status === 'trial' && (
            <div className="rounded-[12px] border border-[var(--border)] p-3">
              <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)]">Trial ends</div>
              <div className="text-sm font-medium mt-1">{fmtDate(tenant.trial_ends_at)}</div>
            </div>
          )}
          <div className="rounded-[12px] border border-[var(--border)] p-3">
            <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)]">Next renewal</div>
            <div className="text-sm font-medium mt-1">{fmtDate(tenant.current_period_end)}</div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-[220px]">
              <label className={labelCls}>Change plan</label>
              <select className={inputCls} value={planChoice} onChange={e => setPlanChoice(e.target.value)}>
                <option value="">No plan</option>
                {plans.map(p => <option key={p.id} value={p.id}>{p.name} — {fmtPrice(p.price_minor, p.currency)}{p.interval ? ` /${p.interval}` : ''}</option>)}
              </select>
            </div>
            <button onClick={applyPlan} disabled={savingPlan || planChoice === (tenant.plan_id || '')} className="h-11 px-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-sm font-medium hover:bg-[var(--surface-2)] transition disabled:opacity-50 flex-none">
              {savingPlan ? 'Saving…' : 'Apply plan'}
            </button>
          </div>

          <div className="flex flex-wrap gap-2 items-end">
            <div>
              <label className={labelCls}>Trial end date</label>
              <input type="date" className={inputCls} value={trialDate} onChange={e => setTrialDate(e.target.value)} />
            </div>
            <button onClick={applyTrial} className="h-11 px-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-sm font-medium hover:bg-[var(--surface-2)] transition flex-none">Start/extend trial</button>
            <button onClick={markActive} className="h-11 px-4 rounded-[12px] text-white text-sm font-medium hover:opacity-90 transition flex-none" style={{ background: 'var(--accent,#1A1F2E)' }}>Mark active</button>
            <button onClick={() => setStatus('past_due', 'Marked as past due')} className="h-11 px-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-sm font-medium hover:bg-[var(--surface-2)] transition flex-none">Mark past due</button>
          </div>

          <div className="flex flex-wrap gap-2">
            <ConfirmButton title={`Suspend ${tenant.name}?`} description="The institute will lose access until reactivated." confirmLabel="Suspend" onConfirm={() => setStatus('suspended')}>
              <button className="h-10 px-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-sm font-medium hover:bg-[var(--surface-2)] transition">Suspend</button>
            </ConfirmButton>
            <ConfirmButton title={`Cancel the subscription of ${tenant.name}?`} description="The subscription will be marked as cancelled." confirmLabel="Cancel subscription" onConfirm={() => setStatus('cancelled', 'Subscription cancelled')}>
              <button className="h-10 px-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-sm text-[var(--danger)] font-medium hover:bg-[var(--surface-2)] transition">Cancel subscription</button>
            </ConfirmButton>
          </div>
        </div>

        {payOpen && (
          <div className="mt-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Record a payment</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Amount ({tenant.currency || 'INR'})</label>
                <input type="number" min="0" step="0.01" className={inputCls} value={payAmount} onChange={e => setPayAmount(e.target.value)} placeholder="499" />
              </div>
              <div>
                <label className={labelCls}>Period start</label>
                <input type="date" className={inputCls} value={payStart} onChange={e => setPayStart(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Period end (auto)</label>
                <div className={inputCls + ' flex items-center'}>{payEndPreview}</div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setPayOpen(false)} className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">Close</button>
              <button onClick={submitPayment} disabled={recording} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 transition disabled:opacity-60 flex items-center gap-2">
                {recording && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                {recording ? 'Recording…' : 'Record payment'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="card p-5 dt-block">
        <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4"><Receipt className="w-3.5 h-3.5" /> Payment history</div>
        {invoices.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)] py-4">No payments recorded yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {invoices.map(inv => (
              <li key={inv.id} className="flex items-center gap-3 py-2.5">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium">{fmtDate(inv.created_at)}</div>
                  <div className="text-xs text-[var(--muted-foreground)] truncate">{fmtDate(inv.period_start)} – {fmtDate(inv.period_end)}{inv.note ? ` · ${inv.note}` : ''}{inv.mode === 'test' ? ' · test, no real money' : ''}</div>
                </div>
                <span className="text-sm font-semibold whitespace-nowrap">{fmtPrice(inv.amount_minor, inv.currency)}</span>
                <InvoiceStatusBadge status={inv.status} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <InvitesPanel tenantId={tenant.id} roles={['owner', 'admin', 'staff', 'teacher', 'instructor', 'student', 'parent']} />

      <div className="card p-5 dt-block">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)]"><Users className="w-3.5 h-3.5" /> Members</div>
          <div className="flex gap-2">
            <span className="text-xs px-2.5 py-1 rounded-full bg-[var(--brand)]/10 text-[var(--brand)] font-medium">{owners.length} owners</span>
            <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-medium">{teachers.length} teachers</span>
            <span className="text-xs px-2.5 py-1 rounded-full bg-[var(--surface-2)] text-[var(--muted-foreground)] font-medium">{students.length} students</span>
          </div>
        </div>
        {members.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)] py-4">No members yet. Create an owner invite below or when adding the institute.</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {members.map(m => {
              const p = (m.profiles || {}) as any
              const initials = (p.full_name || p.email || '?').slice(0, 1).toUpperCase()
              return (
                <li key={m.id} className="flex items-center gap-3 py-2.5">
                  {p.avatar_url
                    ? <img src={p.avatar_url} alt="" className="w-9 h-9 rounded-full object-cover flex-none" />
                    : <div className="w-9 h-9 rounded-full grid place-items-center text-xs font-semibold flex-none" style={{ background: 'var(--brand,#D93C3C)', color: 'white' }}>{initials}</div>}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{p.full_name || 'Unnamed'}</div>
                    <div className="text-xs text-[var(--muted-foreground)] truncate">{p.email || '—'}</div>
                  </div>
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full flex-none ${m.is_active === false ? 'bg-[var(--surface-2)] text-[var(--muted-foreground)]' : 'text-emerald-700 bg-emerald-50'}`}>
                    {m.is_active === false ? 'inactive' : 'active'}
                  </span>
                  <RoleBadge role={m.role} />
                  <span className="text-xs text-[var(--muted-foreground)] whitespace-nowrap flex-none hidden sm:block">joined {fmtDate(m.created_at)}</span>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <InstituteEditorPanel open={editorOpen} tenant={tenant} onOpenChange={setEditorOpen} onSaved={load} />
    </div>
  )
}
