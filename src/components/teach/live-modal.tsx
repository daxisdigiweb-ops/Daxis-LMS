'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { inputCls, labelCls } from './bits'

export type LiveDraft = {
  title: string
  starts_at: string
  duration_min: string
  join_url: string
  recording_url: string
  course_id: string
}

const empty: LiveDraft = { title: '', starts_at: '', duration_min: '60', join_url: '', recording_url: '', course_id: '' }

const toLocalInput = (iso: string | null | undefined) => {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function LiveModal({
  open, onOpenChange, tenantId, session, courses, onSaved,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  tenantId: string
  session?: { id: string; title: string; starts_at: string; duration_min: number | null; join_url: string | null; recording_url: string | null; course_id: string | null } | null
  courses: { id: string; title: string }[]
  onSaved: () => void
}) {
  const [form, setForm] = useState<LiveDraft>(empty)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    if (session) {
      setForm({
        title: session.title || '',
        starts_at: toLocalInput(session.starts_at),
        duration_min: session.duration_min ? String(session.duration_min) : '60',
        join_url: session.join_url || '',
        recording_url: session.recording_url || '',
        course_id: session.course_id || '',
      })
    } else {
      setForm(empty)
    }
  }, [open, session])

  const set = (k: keyof LiveDraft, v: string) => setForm(f => ({ ...f, [k]: v }))

  const save = async () => {
    setError('')
    if (!form.title.trim()) { setError('Title is required.'); return }
    if (!form.starts_at) { setError('Start time is required.'); return }
    const starts = new Date(form.starts_at)
    if (isNaN(starts.getTime())) { setError('Invalid start time.'); return }
    setSaving(true)
    try {
      const payload: Record<string, unknown> = {
        title: form.title.trim(),
        starts_at: starts.toISOString(),
        duration_min: form.duration_min ? Math.max(1, parseInt(form.duration_min, 10)) : 60,
        join_url: form.join_url.trim() || null,
        recording_url: form.recording_url.trim() || null,
        course_id: form.course_id || null,
      }
      if (session) {
        const { error: upErr } = await supabase.from('live_sessions').update(payload).eq('id', session.id)
        if (upErr) throw upErr
      } else {
        payload.tenant_id = tenantId
        const { error: insErr } = await supabase.from('live_sessions').insert(payload)
        if (insErr) throw insErr
      }
      onSaved()
      onOpenChange(false)
    } catch (e: any) {
      setError(e?.message || 'Could not save the class.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-[16px]">
        <DialogHeader>
          <DialogTitle>{session ? 'Edit live class' : 'Schedule live class'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 mt-1">
          <div>
            <label className={labelCls}>Title *</label>
            <input className={inputCls} value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Live Q&A — week 3" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Starts at *</label>
              <input className={inputCls} type="datetime-local" value={form.starts_at} onChange={e => set('starts_at', e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Duration (minutes)</label>
              <input className={inputCls} type="number" min="1" value={form.duration_min} onChange={e => set('duration_min', e.target.value)} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Course (optional)</label>
            <select className={inputCls} value={form.course_id} onChange={e => set('course_id', e.target.value)}>
              <option value="">Not linked to a course</option>
              {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Join URL</label>
            <input className={inputCls} value={form.join_url} onChange={e => set('join_url', e.target.value)} placeholder="https://meet.google.com/…" />
          </div>
          <div>
            <label className={labelCls}>Recording URL</label>
            <input className={inputCls} value={form.recording_url} onChange={e => set('recording_url', e.target.value)} placeholder="https://…" />
          </div>
          {error && <div className="text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-[12px] p-3">{error}</div>}
        </div>
        <div className="flex justify-end gap-3 mt-2">
          <button onClick={() => onOpenChange(false)} className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">Cancel</button>
          <button onClick={save} disabled={saving} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2">
            {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
            {saving ? 'Saving…' : session ? 'Save changes' : 'Schedule'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
