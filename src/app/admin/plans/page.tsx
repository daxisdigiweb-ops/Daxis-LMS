'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { AdminShell } from '@/components/admin/AdminShell'
import PlansEditorPanel, { PlanRow } from '@/components/admin/plans-editor'
import { PageHeader, ConfirmButton, fmtPrice, fmtDate } from '@/components/admin/bits'
import { fadeUp } from '@/lib/motion'
import { CreditCard, Pencil, Trash2, Plus } from 'lucide-react'

const FLAG_LABELS: Record<string, string> = {
  batches: 'Batches',
  storefront: 'Storefront',
  branded_app: 'Branded app',
  consultations: 'Consultations',
}

function SkeletonPlans() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {[...Array(3)].map((_, i) => <div key={i} className="h-64 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />)}
    </div>
  )
}

export default function PlansPage() {
  const [plans, setPlans] = useState<PlanRow[]>([])
  const [loading, setLoading] = useState(true)
  const [editor, setEditor] = useState<{ open: boolean; plan: PlanRow | null }>({ open: false, plan: null })

  const load = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase.from('plans').select('*').order('price_minor', { ascending: true })
    setPlans((data || []) as PlanRow[])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => { if (!loading) fadeUp('.plan-card', 0.06) }, [loading])

  const deletePlan = async (p: PlanRow) => {
    const { error } = await supabase.from('plans').delete().eq('id', p.id)
    if (error) { toast.error(error.message); return }
    toast.success(`Plan "${p.name}" deleted`)
    load()
  }

  return (
    <AdminShell active="plans">
      <div className="space-y-6">
        <PageHeader
          title="Plans"
          subtitle="Subscription plans institutes can subscribe to."
          actions={
            <button
              onClick={() => setEditor({ open: true, plan: null })}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 transition"
            >
              <Plus className="w-4 h-4" /> New Plan
            </button>
          }
        />

        {loading ? (
          <SkeletonPlans />
        ) : plans.length === 0 ? (
          <div className="card p-10 text-center">
            <CreditCard className="w-8 h-8 text-[var(--muted-foreground)] mx-auto mb-3" />
            <p className="text-[var(--muted-foreground)]">No plans yet. Create the first one.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {plans.map(p => {
              const f = (p.flags || {}) as any
              return (
                <div key={p.id} className="card stat-card p-5 flex flex-col plan-card">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{p.name}</div>
                      <div className="text-xs text-[var(--muted-foreground)] font-mono">{p.id}</div>
                    </div>
                    <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 border flex-none ${p.is_public !== false ? 'text-emerald-700 bg-emerald-50 border-emerald-200' : 'text-[var(--muted-foreground)] bg-[var(--surface-2)] border-[var(--border)]'}`}>
                      {p.is_public !== false ? 'Public' : 'Hidden'}
                    </span>
                  </div>
                  <div className="text-2xl font-bold">
                    {fmtPrice(p.price_minor, p.currency)}
                    <span className="text-sm font-medium text-[var(--muted-foreground)]">/{p.interval === 'year' ? 'yr' : 'mo'}</span>
                  </div>
                  <div className="text-xs text-[var(--muted-foreground)] mt-2 space-y-0.5">
                    <div>{p.max_learners != null ? `${p.max_learners} learners` : 'Unlimited learners'} · {p.max_storage_gb != null ? `${p.max_storage_gb} GB` : '—'}</div>
                    <div>{p.ai_credits != null ? `${p.ai_credits} AI credits` : 'No AI credits'}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {Object.entries(FLAG_LABELS).map(([k, label]) => (
                      f[k] ? <span key={k} className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--info-soft)] text-[var(--info)] font-medium">{label}</span> : null
                    ))}
                  </div>
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-[var(--border)]">
                    <span className="text-xs text-[var(--muted-foreground)]">Added {fmtDate(p.created_at)}</span>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => setEditor({ open: true, plan: p })}
                        title="Edit plan"
                        className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] hover:bg-[var(--surface-2)] transition"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <ConfirmButton
                        title={`Delete ${p.name}?`}
                        description="Institutes on this plan will lose their plan reference. This cannot be undone."
                        confirmLabel="Delete plan"
                        onConfirm={() => deletePlan(p)}
                      >
                        <button title="Delete plan" className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] text-[var(--danger)] hover:bg-[var(--danger-bg)] transition">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </ConfirmButton>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <PlansEditorPanel open={editor.open} plan={editor.plan} onOpenChange={v => setEditor(s => ({ ...s, open: v }))} onSaved={load} />
    </AdminShell>
  )
}
