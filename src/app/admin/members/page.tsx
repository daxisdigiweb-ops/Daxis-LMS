'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { AdminShell } from '@/components/admin/AdminShell'
import { PageHeader, RoleBadge, ConfirmButton, fmtDate, inputCls, labelCls } from '@/components/admin/bits'
import { fadeUp } from '@/lib/motion'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Users, ShieldCheck, ShieldOff, UserPlus, Search, Building2 } from 'lucide-react'

type ProfileRow = { id: string; email: string | null; full_name: string | null; avatar_url: string | null; created_at: string }
type MembershipRow = { id: string; user_id: string; tenant_id: string; role: string | null; is_active: boolean | null; tenants: { name: string } | null }
type SuperRow = { user_id: string; created_at: string }

type MemberRow = {
  profile: ProfileRow
  isSuper: boolean
  superSince: string | null
  memberships: MembershipRow[]
}

function SkeletonMembers() {
  return (
    <div className="space-y-6">
      <div className="h-16 w-72 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => <div key={i} className="h-[72px] bg-[var(--surface-2)] rounded-[16px] animate-pulse" />)}
      </div>
      <div className="h-96 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
    </div>
  )
}

export default function MembersPage() {
  return (
    <AdminShell active="members">
      <MembersInner />
    </AdminShell>
  )
}

function MembersInner() {
  const { user: me } = useAuth()
  const { isSuper } = useSuperAdmin()
  const [rows, setRows] = useState<MemberRow[]>([])
  const [loading, setLoading] = useState(true)
  const [profilesError, setProfilesError] = useState(false)
  const [search, setSearch] = useState('')
  const [grantOpen, setGrantOpen] = useState(false)
  const [grantEmail, setGrantEmail] = useState('')
  const [grantError, setGrantError] = useState('')
  const [granting, setGranting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [profsQ, memsQ, supersQ] = await Promise.all([
      supabase.from('profiles').select('id, email, full_name, avatar_url, created_at').order('created_at', { ascending: false }),
      supabase.from('memberships').select('id, user_id, tenant_id, role, is_active, tenants(name)').order('created_at', { ascending: false }),
      supabase.from('super_admins').select('user_id, created_at'),
    ])
    if (profsQ.error) setProfilesError(true)
    const profs = (profsQ.data || []) as ProfileRow[]
    const mems = (memsQ.data || []) as unknown as MembershipRow[]
    const supers = (supersQ.data || []) as SuperRow[]
    const superMap = new Map(supers.map(s => [s.user_id, s.created_at]))
    const memMap = new Map<string, MembershipRow[]>()
    mems.forEach(m => {
      const list = memMap.get(m.user_id) || []
      list.push(m)
      memMap.set(m.user_id, list)
    })
    const byId = new Map<string, ProfileRow>()
    profs.forEach(p => byId.set(p.id, p))
    supers.forEach(s => {
      if (!byId.has(s.user_id)) byId.set(s.user_id, { id: s.user_id, email: null, full_name: null, avatar_url: null, created_at: s.created_at })
    })
    const all = Array.from(byId.values())
    setRows(all.map(p => ({
      profile: p,
      isSuper: superMap.has(p.id),
      superSince: superMap.get(p.id) || null,
      memberships: (memMap.get(p.id) || []),
    })))
    setLoading(false)
  }, [])

  useEffect(() => { if (isSuper) load() }, [isSuper, load])
  useEffect(() => { if (!loading) fadeUp('.mem-row', 0.03) }, [loading, search])

  const filtered = useMemo(() => rows.filter(r => {
    const q = search.toLowerCase()
    if (!q) return true
    const hay = `${r.profile.full_name || ''} ${r.profile.email || ''} ${r.memberships.map(m => m.tenants?.name || '').join(' ')}`.toLowerCase()
    return hay.includes(q)
  }), [rows, search])

  const superCount = rows.filter(r => r.isSuper).length

  const grant = async () => {
    setGrantError('')
    const email = grantEmail.trim().toLowerCase()
    if (!email) { setGrantError('Enter an email address.'); return }
    setGranting(true)
    const { data: prof } = await supabase.from('profiles').select('id').ilike('email', email).limit(1)
    const profile = (prof || [])[0]
    if (!profile) { setGrantError(`No account found with the email "${email}".`); setGranting(false); return }
    const { error } = await supabase.from('super_admins').insert({ user_id: profile.id })
    if (error) { setGrantError(error.message); setGranting(false); return }
    toast.success(`${email} is now a super admin`)
    setGrantOpen(false)
    setGrantEmail('')
    setGranting(false)
    load()
  }

  const revoke = async (r: MemberRow) => {
    const { error } = await supabase.from('super_admins').delete().eq('user_id', r.profile.id)
    if (error) { toast.error(error.message); return }
    toast.success('Super admin revoked')
    load()
  }

  return (
    <div>
      {loading ? (
        <SkeletonMembers />
      ) : (
        <div className="space-y-6">
          <PageHeader
            title="Members"
            subtitle="Everyone with a D-Axis account, across all institutes."
            actions={
              <button
                onClick={() => { setGrantError(''); setGrantOpen(true) }}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 transition"
              >
                <ShieldCheck className="w-4 h-4" /> Grant super admin
              </button>
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="mem-stat"><MemberStat icon={<Users className="w-5 h-5" />} value={rows.length} label="People" /></div>
            <div className="mem-stat"><MemberStat icon={<ShieldCheck className="w-5 h-5" />} value={superCount} label="Super admins" /></div>
            <div className="mem-stat"><MemberStat icon={<Building2 className="w-5 h-5" />} value={rows.reduce((a, r) => a + r.memberships.length, 0)} label="Institute memberships" /></div>
          </div>

          {profilesError && (
            <div className="card p-4 border-[var(--warning)]/30 bg-[var(--warning-soft)] text-sm text-amber-700">
              Couldn&apos;t load the full user directory — the database is missing a policy that lets super admins read profiles. The list below still shows everyone who holds an institute membership or super-admin role.
            </div>
          )}

          <div className="card p-4">
            <div className="relative mb-4">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, email or institute…" className="w-full h-11 border border-[var(--border)] rounded-[12px] pl-9 pr-3 bg-[var(--surface)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30" />
            </div>
            {filtered.length === 0 ? (
              <p className="p-10 text-center text-[var(--muted-foreground)]">No people match your search.</p>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {filtered.map(r => {
                  const p = r.profile
                  const initials = (p.full_name || p.email || '?').slice(0, 1).toUpperCase()
                  return (
                    <li key={p.id} className="mem-row flex items-center gap-3 py-3 px-1">
                      {p.avatar_url
                        ? <img src={p.avatar_url} alt="" className="w-9 h-9 rounded-full object-cover flex-none" />
                        : <div className="w-9 h-9 rounded-full grid place-items-center text-xs font-semibold flex-none" style={{ background: 'var(--brand,#D93C3C)', color: 'white' }}>{initials}</div>}
                      <div className="min-w-0 w-56">
                        <div className="text-sm font-medium truncate flex items-center gap-2">
                          {p.full_name || 'Unnamed'}
                          {r.isSuper && (
                            <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-[var(--brand)]/10 text-[var(--brand)] flex-none">Super admin</span>
                          )}
                          {me?.id === p.id && <span className="text-[10px] text-[var(--muted-foreground)] flex-none">(you)</span>}
                        </div>
                        <div className="text-xs text-[var(--muted-foreground)] truncate">{p.email || '—'}</div>
                      </div>
                      <div className="flex-1 min-w-0 flex flex-wrap gap-1.5">
                        {r.memberships.length === 0 && <span className="text-xs text-[var(--muted-foreground)]">No institute memberships</span>}
                        {r.memberships.map(m => (
                          <span key={m.id} className="inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)] max-w-full">
                            <span className="font-medium truncate max-w-[160px]">{m.tenants?.name || 'Institute'}</span>
                            {m.is_active === false && <span className="text-[var(--muted-foreground)]">· inactive</span>}
                            <RoleBadge role={m.role} />
                          </span>
                        ))}
                      </div>
                      <div className="text-xs text-[var(--muted-foreground)] whitespace-nowrap hidden md:block flex-none">
                        {r.isSuper && r.superSince ? `super since ${fmtDate(r.superSince)}` : `joined ${fmtDate(p.created_at)}`}
                      </div>
                      {r.isSuper && (
                        <ConfirmButton
                          title="Revoke super admin?"
                          description={p.email ? `${p.email} will lose access to the control panel.` : 'This user will lose access to the control panel.'}
                          confirmLabel="Revoke"
                          onConfirm={() => revoke(r)}
                        >
                          <button
                            title="Revoke super admin"
                            className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] text-[var(--danger)] hover:bg-[var(--danger-bg)] transition flex-none"
                          >
                            <ShieldOff className="w-3.5 h-3.5" />
                          </button>
                        </ConfirmButton>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      <Dialog open={grantOpen} onOpenChange={setGrantOpen}>
        <DialogContent className="rounded-[16px] max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><UserPlus className="w-4 h-4 text-[var(--brand)]" /> Grant super admin</DialogTitle>
          </DialogHeader>
          <div>
            <label className={labelCls}>Email of an existing account</label>
            <input
              className={inputCls}
              type="email"
              value={grantEmail}
              onChange={e => { setGrantEmail(e.target.value); setGrantError('') }}
              placeholder="founder@daxis.in"
              autoFocus
            />
            {grantError && <p className="text-xs text-[var(--danger)] mt-2">{grantError}</p>}
          </div>
          <div className="flex justify-end gap-3 mt-2">
            <button onClick={() => setGrantOpen(false)} className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">Cancel</button>
            <button onClick={grant} disabled={granting} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2">
              {granting && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              {granting ? 'Granting…' : 'Grant access'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function MemberStat({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className="card stat-card p-4 flex items-center gap-3">
      <div className="w-10 h-10 rounded-[12px] grid place-items-center bg-[var(--brand)]/10 text-[var(--brand)] flex-none">{icon}</div>
      <div className="min-w-0">
        <div className="text-2xl font-bold leading-none">{value}</div>
        <div className="text-xs text-[var(--muted-foreground)] mt-1">{label}</div>
      </div>
    </div>
  )
}
