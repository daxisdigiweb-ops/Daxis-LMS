'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { inputCls, labelCls, textareaCls, slugify, uniqueSlug } from './bits'

export type CourseDraft = {
  id?: string
  title: string
  subtitle: string
  description: string
  thumbnail_url: string
  language: string
  price_rupees: string
  is_free: boolean
}

const empty: CourseDraft = { title: '', subtitle: '', description: '', thumbnail_url: '', language: 'English', price_rupees: '', is_free: false }

export default function CourseModal({
  open, onOpenChange, tenantId, course, onSaved,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  tenantId: string
  course?: { id: string; title: string; subtitle: string | null; description: string | null; thumbnail_url: string | null; language: string | null; price_minor: number | null; is_free: boolean | null } | null
  onSaved: () => void
}) {
  const [form, setForm] = useState<CourseDraft>(empty)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    if (course) {
      setForm({
        title: course.title || '',
        subtitle: course.subtitle || '',
        description: course.description || '',
        thumbnail_url: course.thumbnail_url || '',
        language: course.language || 'English',
        price_rupees: course.price_minor != null ? String(course.price_minor / 100) : '',
        is_free: !!course.is_free || course.price_minor == null,
      })
    } else {
      setForm(empty)
    }
  }, [open, course])

  const set = (k: keyof CourseDraft, v: string | boolean) => setForm(f => ({ ...f, [k]: v }))

  const save = async () => {
    setError('')
    if (!form.title.trim()) { setError('Title is required.'); return }
    setSaving(true)
    try {
      if (course) {
        const { error: upErr } = await supabase.from('courses').update({
          title: form.title.trim(),
          subtitle: form.subtitle.trim() || null,
          description: form.description.trim() || null,
          thumbnail_url: form.thumbnail_url.trim() || null,
          language: form.language.trim() || null,
          price_minor: form.is_free ? 0 : Math.round(parseFloat(form.price_rupees || '0') * 100),
          is_free: form.is_free,
        }).eq('id', course.id)
        if (upErr) throw upErr
      } else {
        const { data: existing } = await supabase.from('courses').select('slug')
        const taken = (existing || []).map((r: any) => r.slug as string)
        const slug = uniqueSlug(slugify(form.title), taken)
        const { error: insErr } = await supabase.from('courses').insert({
          tenant_id: tenantId,
          title: form.title.trim(),
          slug,
          subtitle: form.subtitle.trim() || null,
          description: form.description.trim() || null,
          thumbnail_url: form.thumbnail_url.trim() || null,
          language: form.language.trim() || 'English',
          price_minor: form.is_free ? 0 : Math.round(parseFloat(form.price_rupees || '0') * 100),
          compare_at_minor: null,
          is_free: form.is_free,
          currency: 'INR',
          status: 'draft',
        })
        if (insErr) throw insErr
      }
      onSaved()
      onOpenChange(false)
    } catch (e: any) {
      setError(e?.message || 'Could not save the course.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-[16px]">
        <DialogHeader>
          <DialogTitle>{course ? 'Edit course' : 'New course'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 mt-1">
          <div>
            <label className={labelCls}>Title *</label>
            <input className={inputCls} value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Foundations of UI/UX Design" />
          </div>
          <div>
            <label className={labelCls}>Subtitle</label>
            <input className={inputCls} value={form.subtitle} onChange={e => set('subtitle', e.target.value)} placeholder="One line that sells the course" />
          </div>
          <div>
            <label className={labelCls}>Description</label>
            <textarea className={textareaCls} value={form.description} onChange={e => set('description', e.target.value)} placeholder="What students will learn…" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Thumbnail URL</label>
              <input className={inputCls} value={form.thumbnail_url} onChange={e => set('thumbnail_url', e.target.value)} placeholder="https://…" />
            </div>
            <div>
              <label className={labelCls}>Language</label>
              <input className={inputCls} value={form.language} onChange={e => set('language', e.target.value)} />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-[12px] border border-[var(--border)] p-3">
            <span className="text-sm">Free course</span>
            <Switch checked={form.is_free} onCheckedChange={v => set('is_free', v)} />
          </div>
          {!form.is_free && (
            <div>
              <label className={labelCls}>Price (₹)</label>
              <input className={inputCls} type="number" min="0" step="0.01" value={form.price_rupees} onChange={e => set('price_rupees', e.target.value)} placeholder="4999" />
            </div>
          )}
          {error && <div className="text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-[12px] p-3">{error}</div>}
        </div>
        <div className="flex justify-end gap-3 mt-2">
          <button onClick={() => onOpenChange(false)} className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">Cancel</button>
          <button onClick={save} disabled={saving} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2">
            {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
            {saving ? 'Saving…' : course ? 'Save changes' : 'Create course'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
