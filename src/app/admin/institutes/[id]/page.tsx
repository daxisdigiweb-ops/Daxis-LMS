'use client'

import { useCallback, useEffect, useState, Suspense } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { AdminShell } from '@/components/admin/AdminShell'
import InstituteEditorPanel, { TenantRow } from '@/components/admin/institute-editor'
import { TenantStatusBadge, RoleBadge, ConfirmButton, fmtDate } from '@/components/admin/bits'
import { fadeUp } from '@/lib/motion'
import { ArrowLeft, ExternalLink, Pencil, Ban, RotateCcw, Clock3, Globe, Palette, Users, CreditCard, Mail } from 'lucide-react'

type Member = {
  id: string
  user_id: string
  role: string | null
  is_active: boolean | null
  created_at: string
  profiles: { full_name: string | null; email: string | null; avatar_url: string | null } | null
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

  const [tenant, setTenant] = useState<TenantRow | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [planName, setPlanName] = useState<string>('—')
  const [loading, setLoading] = useState(true)
  const [missing, setMissing] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [attaching, setAttaching] = useState(false)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    const [{ data: t }, { data: m }] = await Promise.all([
      supabase.from('tenants').select('*').eq('id', id).maybeSingle(),
      supabase.from('memberships').select('id, user_id, role, is_active, created_at, profiles(full_name, email, avatar_url)').eq('tenant_id', id).order('created_at', { ascending: true }),
    ])
    if (!t) { setMissing(true); setLoading(false); return }
    const row = t as TenantRow
    setTenant(row)
    setMembers((m || []) as unknown as Member[])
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

  const setStatus = async (status: string) => {
    if (!tenant) return
    const { error } = await supabase.from('tenants').update({ status }).eq('id', tenant.id)
    if (error) { toast.error(error.message); return }
    setTenant(t => (t ? { ...t, status } : t))
    toast.success(status === 'suspended' ? 'Institute suspended' : 'Institute activated')
  }

  const pendingEmail = ((tenant?.flags || {}) as any).pending_owner_email as string | undefined
  const hasOwner = members.some(m => m.role === 'owner' && m.is_active !== false)

  const attachPending = async () => {
    if (!tenant || !pendingEmail) return
    setAttaching(true)
    const { data: prof } = await supabase.from('profiles').select('id').ilike('email', pendingEmail).limit(1)
    const profile = (prof || [])[0]
    if (!profile) { toast.warning(`No account found for ${pendingEmail} yet — they need to sign up first.`); setAttaching(false); return }
    const { error } = await supabase.from('memberships').insert({ tenant_id: tenant.id, user_id: profile.id, role: 'owner', is_active: true })
    if (error) { toast.error(error.message); setAttaching(false); return }
    const flags = { ...((tenant.flags || {}) as any) }
    delete flags.pending_owner_email
    await supabase.from('tenants').update({ flags }).eq('id', tenant.id)
    toast.success('Owner attached to this institute')
    setAttaching(false)
    load()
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

      {pendingEmail && (
        <div className="card p-4 dt-block flex items-center justify-between gap-3 flex-wrap border-[var(--warning)]/30 bg-[var(--warning-soft)]">
          <div className="flex items-center gap-2.5 text-sm">
            <Mail className="w-4 h-4 text-[var(--warning)]" />
            <span><span className="font-medium">Pending owner:</span> {pendingEmail} — no D-Axis account yet. Attach them here once they sign up.</span>
          </div>
          <button onClick={attachPending} disabled={attaching} className="h-9 px-3.5 rounded-[10px] bg-[var(--brand)] text-white text-xs font-medium disabled:opacity-60">
            {attaching ? 'Checking…' : 'Attach now'}
          </button>
        </div>
      )}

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
          <p className="text-sm text-[var(--muted-foreground)] py-4">No members yet. Provision an owner when creating an institute, or edit it to add one.</p>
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
