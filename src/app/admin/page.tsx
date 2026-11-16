'use client'

import { useCallback, useEffect, useMemo, useState, Suspense } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { AdminShell } from '@/components/admin/AdminShell'
import InstituteEditorPanel, { TenantRow } from '@/components/admin/institute-editor'
import { Stat, PageHeader, TenantStatusBadge, ConfirmButton, fmtDate } from '@/components/admin/bits'
import { fadeUp } from '@/lib/motion'
import { Building2, CheckCircle2, CreditCard, Users, Plus, ExternalLink, Pencil, Ban, RotateCcw } from 'lucide-react'

function SkeletonAdmin() {
  return (
    <div className="space-y-6">
      <div className="h-16 w-72 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <div key={i} className="h-[72px] bg-[var(--surface-2)] rounded-[16px] animate-pulse" />)}
      </div>
      <div className="h-96 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
    </div>
  )
}

export default function AdminPage() {
  return (
    <AdminShell active="institutes">
      <Suspense fallback={<SkeletonAdmin />}>
        <InstitutesInner />
      </Suspense>
    </AdminShell>
  )
}

function InstitutesInner() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { isSuper, loading: superLoading } = useSuperAdmin()
  const [tenants, setTenants] = useState<TenantRow[]>([])
  const [plans, setPlans] = useState<{ id: string; name: string }[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [stats, setStats] = useState({ institutes: 0, active: 0, plans: 0, students: 0 })
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [editor, setEditor] = useState<{ open: boolean; tenant: TenantRow | null }>({ open: false, tenant: null })

  useEffect(() => {
    if (!authLoading && !user) { router.replace('/auth/sign-in'); return }
    if (!superLoading && !isSuper) { router.replace('/console'); return }
  }, [authLoading, user, superLoading, isSuper, router])

  const load = useCallback(async () => {
    setLoading(true)
    const [inst, act, pls, studs, tenantRows, planRows] = await Promise.all([
      supabase.from('tenants').select('id', { count: 'exact', head: true }),
      supabase.from('tenants').select('id', { count: 'exact', head: true }).eq('status', 'active'),
      supabase.from('plans').select('id', { count: 'exact', head: true }),
      supabase.from('memberships').select('id', { count: 'exact', head: true }).eq('role', 'student').eq('is_active', true),
      supabase.from('tenants').select('*').order('created_at', { ascending: false }),
      supabase.from('plans').select('id, name').order('created_at', { ascending: true }),
    ])
    setStats({ institutes: inst.count || 0, active: act.count || 0, plans: pls.count || 0, students: studs.count || 0 })
    const rows = (tenantRows.data || []) as TenantRow[]
    setTenants(rows)
    setPlans((planRows.data || []) as { id: string; name: string }[])
    const entries = await Promise.all(rows.map(async t => {
      const { count } = await supabase.from('memberships').select('id', { count: 'exact', head: true }).eq('tenant_id', t.id).eq('is_active', true)
      return [t.id, count || 0] as const
    }))
    setCounts(Object.fromEntries(entries))
    setLoading(false)
  }, [])

  useEffect(() => { if (isSuper) load() }, [isSuper, load])

  useEffect(() => { if (!loading) fadeUp('.inst-row', 0.04) }, [loading, search, statusFilter])

  const filtered = useMemo(() => tenants.filter(t => {
    const q = search.toLowerCase()
    const matchesSearch = !q || t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q)
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter
    return matchesSearch && matchesStatus
  }), [tenants, search, statusFilter])

  const planName = (id: string | null) => plans.find(p => p.id === id)?.name || id || '—'

  const setStatus = async (t: TenantRow, status: string) => {
    const { error } = await supabase.from('tenants').update({ status }).eq('id', t.id)
    if (error) { toast.error(error.message); return }
    setTenants(rows => rows.map(r => (r.id === t.id ? { ...r, status } : r)))
    setStats(s => ({ ...s, active: s.active + (status === 'active' ? 1 : 0) - (t.status === 'active' ? 1 : 0) }))
    toast.success(status === 'suspended' ? `${t.name} suspended` : `${t.name} activated`)
  }

  return (
    <div>
      {loading ? (
        <SkeletonAdmin />
      ) : (
        <div className="space-y-6">
          <PageHeader
            title="Institutes"
            subtitle="Every institute on your D-Axis platform."
            actions={
              <button
                onClick={() => setEditor({ open: true, tenant: null })}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 transition"
              >
                <Plus className="w-4 h-4" /> New Institute
              </button>
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Stat icon={<Building2 className="w-5 h-5" />} value={stats.institutes} label="Institutes" />
            <Stat icon={<CheckCircle2 className="w-5 h-5" />} value={stats.active} label="Active institutes" />
            <Stat icon={<CreditCard className="w-5 h-5" />} value={stats.plans} label="Plans" />
            <Stat icon={<Users className="w-5 h-5" />} value={stats.students} label="Total students" />
          </div>

          <div className="card p-4">
            <div className="flex gap-3 mb-4">
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search institutes…" className="flex-1 h-11 border border-[var(--border)] rounded-[12px] px-3 bg-[var(--surface)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30" />
              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="h-11 border border-[var(--border)] rounded-[12px] px-3 bg-[var(--surface)] text-sm">
                <option value="all">All status</option>
                <option value="active">active</option>
                <option value="trial">trial</option>
                <option value="suspended">suspended</option>
                <option value="past_due">past_due</option>
                <option value="cancelled">cancelled</option>
              </select>
            </div>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="text-[var(--muted-foreground)] text-xs uppercase tracking-wide">
                  <tr>
                    <th className="text-left p-2 font-medium">Institute</th>
                    <th className="text-left p-2 font-medium">Status</th>
                    <th className="text-left p-2 font-medium">Plan</th>
                    <th className="text-left p-2 font-medium">Members</th>
                    <th className="text-left p-2 font-medium">Created</th>
                    <th className="text-right p-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(t => (
                    <tr key={t.id} className="border-t border-[var(--border)] inst-row hover:bg-[var(--surface-2)]/60 transition">
                      <td className="p-2">
                        <Link href={`/admin/institutes/${t.id}`} className="font-medium hover:text-[var(--brand)] transition">{t.name}</Link>
                        <div className="text-xs text-[var(--muted-foreground)]">/{t.slug}</div>
                      </td>
                      <td className="p-2"><TenantStatusBadge status={t.status} /></td>
                      <td className="p-2">{planName(t.plan_id)}</td>
                      <td className="p-2">{counts[t.id] ?? '…'}</td>
                      <td className="p-2 whitespace-nowrap">{fmtDate(t.created_at)}</td>
                      <td className="p-2">
                        <div className="flex justify-end gap-1.5">
                          <a
                            href={`/store/${t.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            title="Open storefront"
                            className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] hover:bg-[var(--surface-2)] transition"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          <button
                            onClick={() => setEditor({ open: true, tenant: t })}
                            title="Edit institute"
                            className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] hover:bg-[var(--surface-2)] transition"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {t.status === 'suspended' ? (
                            <button
                              onClick={() => setStatus(t, 'active')}
                              title="Activate"
                              className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] text-emerald-600 hover:bg-emerald-50 transition"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <ConfirmButton
                              title={`Suspend ${t.name}?`}
                              description="The institute will lose access until reactivated."
                              confirmLabel="Suspend"
                              onConfirm={() => setStatus(t, 'suspended')}
                            >
                              <button title="Suspend" className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] text-[var(--danger)] hover:bg-[var(--danger-bg)] transition">
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            </ConfirmButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <div className="p-10 text-center">
                  <p className="text-[var(--muted-foreground)]">No institutes match your filters.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <InstituteEditorPanel
        open={editor.open}
        tenant={editor.tenant}
        onOpenChange={v => setEditor(s => ({ ...s, open: v }))}
        onSaved={load}
      />
    </div>
  )
}
