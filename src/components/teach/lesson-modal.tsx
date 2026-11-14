'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { inputCls, labelCls, textareaCls } from './bits'

export type LessonDraft = {
  section_id: string
  title: string
  kind: string
  file_url: string
  body: string
  duration_min: string
  is_free_preview: boolean
  status: string
}

const empty = (sectionId: string): LessonDraft => ({
  section_id: sectionId,
  title: '',
  kind: 'video',
  file_url: '',
  body: '',
  duration_min: '',
  is_free_preview: false,
  status: 'draft',
})

export default function LessonModal({
  open, onOpenChange, tenantId, courseId, sections, lessons, lesson, defaultSectionId, onSaved,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  tenantId: string
  courseId: string
  sections: { id: string; title: string }[]
  lessons?: { id: string; section_id: string | null; position: number | null }[]
  lesson?: {
    id: string
    section_id: string | null
    title: string
    kind: string | null
    video_asset_id: string | null
    file_url: string | null
    body: string | null
    duration_sec: number | null
    is_free_preview: boolean | null
    status: string | null
  } | null
  defaultSectionId?: string | null
  onSaved: () => void
}) {
  const [form, setForm] = useState<LessonDraft>(empty(defaultSectionId || ''))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    if (lesson) {
      setForm({
        section_id: lesson.section_id || '',
        title: lesson.title || '',
        kind: lesson.kind || 'video',
        file_url: lesson.file_url || '',
        body: lesson.body || '',
        duration_min: lesson.duration_sec ? String(lesson.duration_sec / 60) : '',
        is_free_preview: !!lesson.is_free_preview,
        status: lesson.status || 'draft',
      })
    } else {
      setForm(empty(defaultSectionId || ''))
    }
  }, [open, lesson, defaultSectionId])

  const set = (k: keyof LessonDraft, v: string | boolean) => setForm(f => ({ ...f, [k]: v }))

  const save = async () => {
    setError('')
    if (!form.title.trim()) { setError('Title is required.'); return }
    setSaving(true)
    const kind = form.kind
    const payload: Record<string, unknown> = {
      section_id: form.section_id || null,
      title: form.title.trim(),
      kind,
      file_url: kind === 'text' ? null : (form.file_url.trim() || null),
      body: kind === 'text' ? (form.body.trim() || null) : null,
      duration_sec: form.duration_min ? Math.round(parseFloat(form.duration_min) * 60) : null,
      is_free_preview: form.is_free_preview,
      status: form.status,
    }
    try {
      if (lesson) {
        payload.video_asset_id = kind === 'video' ? (lesson.video_asset_id ?? null) : null
        const { error: upErr } = await supabase.from('lessons').update(payload).eq('id', lesson.id)
        if (upErr) throw upErr
      } else {
        const scope = lessons || []
        const maxInGroup = Math.max(0, ...scope.filter(l => (l.section_id || '') === (form.section_id || '')).map(l => l.position || 0))
        payload.tenant_id = tenantId
        payload.course_id = courseId
        payload.video_asset_id = null
        payload.position = maxInGroup + 1
        const { error: insErr } = await supabase.from('lessons').insert(payload)
        if (insErr) throw insErr
      }
      onSaved()
      onOpenChange(false)
    } catch (e: any) {
      setError(e?.message || 'Could not save the lesson.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-[16px]">
        <DialogHeader>
          <DialogTitle>{lesson ? 'Edit lesson' : 'New lesson'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 mt-1">
          <div>
            <label className={labelCls}>Title *</label>
            <input className={inputCls} value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Welcome & course roadmap" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Section</label>
              <select className={inputCls} value={form.section_id} onChange={e => set('section_id', e.target.value)}>
                <option value="">No section</option>
                {sections.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Type</label>
              <select className={inputCls} value={form.kind} onChange={e => set('kind', e.target.value)}>
                <option value="video">Video</option>
                <option value="pdf">PDF</option>
                <option value="text">Text</option>
              </select>
            </div>
          </div>
          {form.kind !== 'text' && (
            <div>
              <label className={labelCls}>{form.kind === 'pdf' ? 'PDF URL' : 'Video URL (direct .mp4/.webm link)'}</label>
              <input className={inputCls} value={form.file_url} onChange={e => set('file_url', e.target.value)} placeholder="https://…" />
            </div>
          )}
          {form.kind === 'text' && (
            <div>
              <label className={labelCls}>Content</label>
              <textarea className={textareaCls} value={form.body} onChange={e => set('body', e.target.value)} placeholder="Lesson text shown to students…" />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Duration (minutes)</label>
              <input className={inputCls} type="number" min="0" step="1" value={form.duration_min} onChange={e => set('duration_min', e.target.value)} placeholder="8" />
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select className={inputCls} value={form.status} onChange={e => set('status', e.target.value)}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between rounded-[12px] border border-[var(--border)] p-3">
            <div>
              <div className="text-sm">Free preview</div>
              <div className="text-xs text-[var(--muted-foreground)]">Students can watch this lesson without enrolling.</div>
            </div>
            <Switch checked={form.is_free_preview} onCheckedChange={v => set('is_free_preview', v)} />
          </div>
          {error && <div className="text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-[12px] p-3">{error}</div>}
        </div>
        <div className="flex justify-end gap-3 mt-2">
          <button onClick={() => onOpenChange(false)} className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">Cancel</button>
          <button onClick={save} disabled={saving} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2">
            {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
            {saving ? 'Saving…' : lesson ? 'Save changes' : 'Add lesson'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
