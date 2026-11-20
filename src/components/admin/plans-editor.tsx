'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { inputCls, labelCls, slugify } from './bits'

export type PlanRow = {
  id: string
  name: string
  price_minor: number | null
  currency: string | null
  interval: string | null
  max_learners: number | null
  max_storage_gb: number | null
  ai_credits: number | null
  flags: any
  is_public: boolean | null
  created_at: string
}

type Draft = {
  id: string
  name: string
  price_rupees: string
  currency: string
  interval: string
  max_learners: string
  max_storage_gb: string
  ai_credits: string
  is_public: boolean
  batches: boolean
  storefront: boolean
  branded_app: boolean
  consultations: boolean
  white_label: boolean
}

const empty: Draft = {
  id: '', name: '', price_rupees: '', currency: 'INR', interval: 'month',
  max_learners: '', max_storage_gb: '', ai_credits: '',
  is_public: true, batches: false, storefront: true, branded_app: false, consultations: false, white_label: false,
}

const FLAG_KEYS = ['batches', 'storefront', 'branded_app', 'consultations', 'white_label'] as const

const num = (v: string) => {
  const n = parseFloat(v)
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null
}

export default function PlansEditorPanel({
  open, onOpenChange, plan, onSaved,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  plan?: PlanRow | null
  onSaved: () => void
}) {
  const [form, setForm] = useState<Draft>(empty)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [idEdited, setIdEdited] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setIdEdited(false)
    if (plan) {
      const f = (plan.flags || {}) as any
      setForm({
        id: plan.id || '',
        name: plan.name || '',
        price_rupees: plan.price_minor != null ? String(plan.price_minor / 100) : '',
        currency: plan.currency || 'INR',
        interval: plan.interval || 'month',
        max_learners: plan.max_learners != null ? String(plan.max_learners) : '',
        max_storage_gb: plan.max_storage_gb != null ? String(plan.max_storage_gb) : '',
        ai_credits: plan.ai_credits != null ? String(plan.ai_credits) : '',
        is_public: plan.is_public !== false,
        batches: !!f.batches,
        storefront: !!f.storefront,
        branded_app: !!f.branded_app,
        consultations: !!f.consultations,
        white_label: !!f.white_label,
      })
    } else {
      setForm(empty)
    }
  }, [open, plan])

  const set = (k: keyof Draft, v: string | boolean) => setForm(f => ({ ...f, [k]: v }))

  const save = async () => {
    setError('')
    if (!form.name.trim()) { setError('Plan name is required.'); return }
    setSaving(true)
    try {
      if (plan) {
        const { error: upErr } = await supabase.from('plans').update({
          name: form.name.trim(),
          price_minor: form.price_rupees === '' ? null : Math.round(parseFloat(form.price_rupees || '0') * 100),
          currency: form.currency,
          interval: form.interval,
          max_learners: num(form.max_learners),
          max_storage_gb: num(form.max_storage_gb),
          ai_credits: num(form.ai_credits),
          is_public: form.is_public,
          flags: Object.fromEntries(FLAG_KEYS.map(k => [k, form[k]])),
        }).eq('id', plan.id)
        if (upErr) throw upErr
        toast.success('Plan updated')
      } else {
        const id = slugify(form.id || form.name)
        if (!id) { setError('Plan key is required.'); setSaving(false); return }
        const { data: existing } = await supabase.from('plans').select('id').eq('id', id)
        if ((existing || []).length) {
          setError(`A plan with the key "${id}" already exists. Pick another key.`)
          setSaving(false)
          return
        }
        const { error: insErr } = await supabase.from('plans').insert({
          id,
          name: form.name.trim(),
          price_minor: form.price_rupees === '' ? null : Math.round(parseFloat(form.price_rupees || '0') * 100),
          currency: form.currency,
          interval: form.interval,
          max_learners: num(form.max_learners),
          max_storage_gb: num(form.max_storage_gb),
          ai_credits: num(form.ai_credits),
          is_public: form.is_public,
          flags: Object.fromEntries(FLAG_KEYS.map(k => [k, form[k]])),
        })
        if (insErr) throw insErr
        toast.success('Plan created')
      }
      onSaved()
      onOpenChange(false)
    } catch (e: any) {
      setError(e?.message || 'Could not save the plan.')
    } finally {
      setSaving(false)
    }
  }

  const limitField = (key: 'max_learners' | 'max_storage_gb' | 'ai_credits', label: string, placeholder: string) => (
    <div>
      <label className={labelCls}>{label}</label>
      <input className={inputCls} type="number" min="0" value={form[key]} onChange={e => set(key, e.target.value)} placeholder={placeholder} />
    </div>
  )

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl p-0 gap-0">
        <div className="flex flex-col h-full">
          <div className="px-6 py-5 border-b border-[var(--border)]">
            <SheetHeader className="p-0 text-left">
              <SheetTitle>{plan ? 'Edit plan' : 'New plan'}</SheetTitle>
            </SheetHeader>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">
              {plan ? 'Update pricing, limits and feature flags.' : 'Define a subscription plan institutes can pick.'}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            <div>
              <label className={labelCls}>Plan name *</label>
              <input className={inputCls} value={form.name} onChange={e => { set('name', e.target.value); if (!idEdited && !plan) setForm(f => ({ ...f, name: e.target.value, id: slugify(e.target.value) })) }} placeholder="e.g. Growth" />
            </div>
            {!plan && (
              <div>
                <label className={labelCls}>Plan key (immutable)</label>
                <input className={inputCls} value={form.id} onChange={e => { set('id', e.target.value); setIdEdited(true) }} placeholder="growth" />
                <p className="text-xs text-[var(--muted-foreground)] mt-1.5">Tenants reference this key via plan_id.</p>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Price (₹)</label>
                <input className={inputCls} type="number" min="0" step="0.01" value={form.price_rupees} onChange={e => set('price_rupees', e.target.value)} placeholder="999" />
              </div>
              <div>
                <label className={labelCls}>Currency</label>
                <select className={inputCls} value={form.currency} onChange={e => set('currency', e.target.value)}>
                  {['INR', 'USD', 'EUR', 'GBP'].map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Billing</label>
                <select className={inputCls} value={form.interval} onChange={e => set('interval', e.target.value)}>
                  <option value="month">Monthly</option>
                  <option value="year">Yearly</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {limitField('max_learners', 'Max learners', '200')}
              {limitField('max_storage_gb', 'Storage (GB)', '50')}
              {limitField('ai_credits', 'AI credits', '1000')}
            </div>

            <div className="flex items-center justify-between rounded-[12px] border border-[var(--border)] p-3">
              <div>
                <div className="text-sm">Visible on pricing page</div>
                <div className="text-xs text-[var(--muted-foreground)]">Public plans are readable without signing in.</div>
              </div>
              <Switch checked={form.is_public} onCheckedChange={v => set('is_public', v)} />
            </div>

            <div className="rounded-[12px] border border-[var(--border)] p-3 space-y-2.5">
              <div className="text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">Feature flags</div>
              {[
                ['batches', 'Batches'],
                ['storefront', 'Storefront'],
                ['branded_app', 'Branded app'],
                ['consultations', 'Consultations'],
                ['white_label', 'White-label (remove “Powered by D-Axis”)'],
              ].map(([k, label]) => (
                <div key={k} className="flex items-center justify-between">
                  <span className="text-sm">{label}</span>
                  <Switch checked={form[k as keyof Draft] as boolean} onCheckedChange={v => set(k as keyof Draft, v)} />
                </div>
              ))}
            </div>

            {error && <div className="text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-[12px] p-3">{error}</div>}
          </div>

          <div className="border-t border-[var(--border)] px-6 py-4 flex justify-end gap-3 bg-[var(--surface)]">
            <button onClick={() => onOpenChange(false)} className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">Cancel</button>
            <button onClick={save} disabled={saving} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2">
              {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              {saving ? 'Saving…' : plan ? 'Save changes' : 'Create plan'}
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
