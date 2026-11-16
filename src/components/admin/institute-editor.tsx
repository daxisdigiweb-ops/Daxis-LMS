'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { inputCls, labelCls, slugify, uniqueSlug } from './bits'

export type TenantRow = {
  id: string
  name: string
  slug: string
  status: string | null
  pack: string | null
  plan_id: string | null
  currency: string | null
  locale: string | null
  timezone: string | null
  branding: any
  custom_domain: string | null
  trial_ends_at: string | null
  flags: any
  created_at: string
}

type Draft = {
  name: string
  slug: string
  status: string
  pack: string
  plan_id: string
  currency: string
  locale: string
  timezone: string
  primary: string
  accent: string
  logo_url: string
  favicon: string
  custom_domain: string
  trial_ends_at: string
  owner_email: string
}

const STATUSES = ['trial', 'active', 'suspended', 'past_due', 'cancelled']
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP']
const PACKS = ['corporate', 'creator', 'exam_prep', 'healthcare', 'language']
const DEFAULT_PACK = 'exam_prep'

type FieldErrors = Partial<Record<'name' | 'slug' | 'pack', string>>

const empty: Draft = {
  name: '', slug: '', status: 'trial', pack: DEFAULT_PACK, plan_id: '', currency: 'INR',
  locale: 'en-IN', timezone: 'Asia/Kolkata', primary: '#D93C3C', accent: '#1A1F2E',
  logo_url: '', favicon: '', custom_domain: '', trial_ends_at: '', owner_email: '',
}

export default function InstituteEditorPanel({
  open, onOpenChange, tenant, onSaved,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  tenant?: TenantRow | null
  onSaved: () => void
}) {
  const [form, setForm] = useState<Draft>(empty)
  const [plans, setPlans] = useState<{ id: string; name: string }[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [showMore, setShowMore] = useState(false)
  const [slugEdited, setSlugEdited] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setFieldErrors({})
    setShowMore(false)
    setSlugEdited(false)
    supabase.from('plans').select('id, name, is_public').order('created_at', { ascending: true }).then(({ data }) => {
      setPlans(((data || []) as any[]).filter(p => p.is_public !== false).map(p => ({ id: p.id, name: p.name })))
    })
    if (tenant) {
      const b = (tenant.branding || {}) as any
      setForm({
        name: tenant.name || '',
        slug: tenant.slug || '',
        status: tenant.status || 'trial',
        pack: tenant.pack || DEFAULT_PACK,
        plan_id: tenant.plan_id || '',
        currency: tenant.currency || 'INR',
        locale: tenant.locale || 'en-IN',
        timezone: tenant.timezone || 'Asia/Kolkata',
        primary: b.primary || '#D93C3C',
        accent: b.accent || '#1A1F2E',
        logo_url: b.logo_url || '',
        favicon: b.favicon || '',
        custom_domain: tenant.custom_domain || '',
        trial_ends_at: tenant.trial_ends_at ? String(tenant.trial_ends_at).slice(0, 10) : '',
        owner_email: '',
      })
    } else {
      setForm(empty)
    }
  }, [open, tenant])

  const set = (k: keyof Draft, v: string) => {
    setForm(f => ({ ...f, [k]: v }))
    setFieldErrors(fe => { const n = { ...fe }; delete n[k as 'name' | 'slug' | 'pack']; return n })
  }

  const packOptions = form.pack && !PACKS.includes(form.pack) ? [...PACKS, form.pack] : PACKS

  const checkSlugTaken = async (slug: string, selfId?: string) => {
    const { data } = await supabase.from('tenants').select('id, slug').eq('slug', slug)
    return (data || []).some((r: any) => r.id !== selfId)
  }

  const provisionOwner = async (tenantId: string, existingFlags: any) => {
    const email = form.owner_email.trim().toLowerCase()
    if (!email) return { warnings: [] as string[] }
    const { data: prof } = await supabase.from('profiles').select('id').ilike('email', email).limit(1)
    const profile = (prof || [])[0]
    if (profile) {
      const { error: mErr } = await supabase.from('memberships').insert({ tenant_id: tenantId, user_id: profile.id, role: 'owner', is_active: true })
      if (mErr) return { warnings: [`Tenant created, but the owner membership failed: ${mErr.message}`] }
      return { warnings: [] }
    }
    const { error: fErr } = await supabase.from('tenants').update({ flags: { ...(existingFlags || {}), pending_owner_email: email } }).eq('id', tenantId)
    if (fErr) return { warnings: [`No account found for ${email}, and it could not be flagged as a pending owner: ${fErr.message}`] }
    return { warnings: [`No D-Axis account found for ${email} yet — flagged as pending owner on the institute. Once they sign up, attach them from the institute page.`] }
  }

  const save = async () => {
    setError('')
    const errs: FieldErrors = {}
    if (!form.name.trim()) errs.name = 'Institute name is required.'
    if (!form.slug.trim()) errs.slug = 'Slug is required.'
    if (!form.pack) errs.pack = 'Pack is required.'
    if (Object.keys(errs).length) { setFieldErrors(errs); return }
    const slug = slugify(form.slug)
    setSaving(true)
    try {
      if (tenant) {
        if (slug !== tenant.slug && (await checkSlugTaken(slug, tenant.id))) {
          setError(`The slug "${slug}" is already taken by another institute.`)
          setSaving(false)
          return
        }
        const prevBranding = (tenant.branding || {}) as any
        const { error: upErr } = await supabase.from('tenants').update({
          name: form.name.trim(),
          slug,
          status: form.status,
          pack: form.pack.trim() || null,
          plan_id: form.plan_id || null,
          currency: form.currency || null,
          locale: form.locale.trim() || null,
          timezone: form.timezone.trim() || null,
          custom_domain: form.custom_domain.trim() || null,
          trial_ends_at: form.trial_ends_at ? new Date(form.trial_ends_at + 'T00:00:00Z').toISOString() : null,
          branding: { ...prevBranding, primary: form.primary, accent: form.accent, logo_url: form.logo_url.trim() || null, favicon: form.favicon.trim() || null },
        }).eq('id', tenant.id)
        if (upErr) throw upErr
        toast.success('Institute updated')
        onSaved()
        onOpenChange(false)
      } else {
        const { data: existing } = await supabase.from('tenants').select('slug')
        const taken = (existing || []).map((r: any) => r.slug as string)
        const finalSlug = slugEdited && taken.includes(slug) ? null : uniqueSlug(slug, taken)
        if (!finalSlug) {
          setError(`The slug "${slug}" is already taken. Pick another one.`)
          setSaving(false)
          return
        }
        const branding: any = { primary: form.primary, accent: form.accent }
        if (form.logo_url.trim()) branding.logo_url = form.logo_url.trim()
        if (form.favicon.trim()) branding.favicon = form.favicon.trim()
        const { data: created, error: insErr } = await supabase.from('tenants').insert({
          name: form.name.trim(),
          slug: finalSlug,
          status: form.status,
          pack: form.pack.trim() || null,
          plan_id: form.plan_id || null,
          currency: form.currency || 'INR',
          locale: form.locale.trim() || 'en-IN',
          timezone: form.timezone.trim() || 'Asia/Kolkata',
          custom_domain: form.custom_domain.trim() || null,
          trial_ends_at: form.trial_ends_at ? new Date(form.trial_ends_at + 'T00:00:00Z').toISOString() : null,
          branding,
        }).select('id').single()
        if (insErr) throw insErr
        const newId = (created as any).id as string
        const { warnings } = await provisionOwner(newId, null)
        if (warnings.length) toast.warning(warnings.join(' '))
        else if (form.owner_email.trim()) toast.success('Institute created and owner added')
        else toast.success('Institute created')
        onSaved()
        onOpenChange(false)
      }
    } catch (e: any) {
      setError(e?.message || 'Could not save the institute.')
    } finally {
      setSaving(false)
    }
  }

  const colorField = (key: 'primary' | 'accent', label: string) => (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="flex gap-2 mt-1.5">
        <input
          type="color"
          value={form[key]}
          onChange={e => set(key, e.target.value)}
          className="w-11 h-11 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-1 cursor-pointer flex-none"
          aria-label={`${label} color`}
        />
        <input className={inputCls + ' mt-0'} value={form[key]} onChange={e => set(key, e.target.value)} placeholder="#D93C3C" />
      </div>
    </div>
  )

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl p-0 gap-0">
        <div className="flex flex-col h-full">
          <div className="px-6 py-5 border-b border-[var(--border)]">
            <SheetHeader className="p-0 text-left">
              <SheetTitle>{tenant ? 'Edit institute' : 'New institute'}</SheetTitle>
            </SheetHeader>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">
              {tenant ? 'Update the institute profile, branding and access.' : 'Set up a new institute on the platform.'}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            <div>
              <label className={labelCls}>Institute name *</label>
              <input className={inputCls} value={form.name} onChange={e => { set('name', e.target.value); if (!slugEdited) setForm(f => ({ ...f, name: e.target.value, slug: slugify(e.target.value) })) }} placeholder="e.g. Axon Physics Academy" />
              {fieldErrors.name && <p className="text-xs text-[var(--danger)] mt-1">{fieldErrors.name}</p>}
            </div>
            <div>
              <label className={labelCls}>Slug *</label>
              <input className={inputCls} value={form.slug} onChange={e => { set('slug', e.target.value); setSlugEdited(true) }} placeholder="axon-physics" />
              {fieldErrors.slug ? <p className="text-xs text-[var(--danger)] mt-1">{fieldErrors.slug}</p> : <p className="text-xs text-[var(--muted-foreground)] mt-1.5">Storefront lives at /store/{form.slug || 'slug'}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Status</label>
                <select className={inputCls} value={form.status} onChange={e => set('status', e.target.value)}>
                  {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Pack *</label>
                <select className={inputCls} value={form.pack} onChange={e => set('pack', e.target.value)}>
                  {packOptions.map(p => <option key={p} value={p}>{p.replace(/_/g, ' ')}</option>)}
                </select>
                {fieldErrors.pack && <p className="text-xs text-[var(--danger)] mt-1">{fieldErrors.pack}</p>}
              </div>
            </div>

            <div>
              <label className={labelCls}>Plan</label>
              <select className={inputCls} value={form.plan_id} onChange={e => set('plan_id', e.target.value)}>
                <option value="">No plan</option>
                {plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Currency</label>
                <select className={inputCls} value={form.currency} onChange={e => set('currency', e.target.value)}>
                  {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Locale</label>
                <input className={inputCls} value={form.locale} onChange={e => set('locale', e.target.value)} placeholder="en-IN" />
              </div>
              <div>
                <label className={labelCls}>Timezone</label>
                <input className={inputCls} value={form.timezone} onChange={e => set('timezone', e.target.value)} placeholder="Asia/Kolkata" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {colorField('primary', 'Brand color')}
              {colorField('accent', 'Accent color')}
            </div>

            {!tenant && (
              <div className="rounded-[12px] border border-[var(--border)] p-3">
                <label className={labelCls}>Provision owner by email</label>
                <input className={inputCls} type="email" value={form.owner_email} onChange={e => set('owner_email', e.target.value)} placeholder="owner@institute.edu" />
                <p className="text-xs text-[var(--muted-foreground)] mt-1.5">If an account with this email exists, they become the institute owner. If not, they are flagged as a pending owner.</p>
              </div>
            )}

            <button type="button" onClick={() => setShowMore(s => !s)} className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition">
              {showMore ? 'Hide more details' : 'More details (logo, domain, trial end)'}
            </button>
            {showMore && (
              <div className="space-y-3 rounded-[12px] border border-[var(--border)] p-3">
                <div>
                  <label className={labelCls}>Logo URL</label>
                  <input className={inputCls} value={form.logo_url} onChange={e => set('logo_url', e.target.value)} placeholder="https://…" />
                </div>
                <div>
                  <label className={labelCls}>Favicon URL</label>
                  <input className={inputCls} value={form.favicon} onChange={e => set('favicon', e.target.value)} placeholder="https://…" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Custom domain</label>
                    <input className={inputCls} value={form.custom_domain} onChange={e => set('custom_domain', e.target.value)} placeholder="learn.institute.edu" />
                  </div>
                  <div>
                    <label className={labelCls}>Trial ends</label>
                    <input className={inputCls} type="date" value={form.trial_ends_at} onChange={e => set('trial_ends_at', e.target.value)} />
                  </div>
                </div>
              </div>
            )}

            {error && <div className="text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-[12px] p-3">{error}</div>}
          </div>

          <div className="border-t border-[var(--border)] px-6 py-4 flex justify-end gap-3 bg-[var(--surface)]">
            <button onClick={() => onOpenChange(false)} className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">Cancel</button>
            <button onClick={save} disabled={saving} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2">
              {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              {saving ? 'Saving…' : tenant ? 'Save changes' : 'Create institute'}
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
