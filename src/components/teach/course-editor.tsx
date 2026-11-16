'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import LessonModal from './lesson-modal'
import { StatusBadge, ConfirmButton, inputCls, labelCls, textareaCls, slugify, uniqueSlug, fmtPrice } from './bits'
import { AlignLeft, FileText, PlayCircle, Plus, Pencil, Trash2 } from 'lucide-react'

export type CourseDraft = {
  title: string
  subtitle: string
  description: string
  thumbnail_url: string
  language: string
  price_rupees: string
  is_free: boolean
}

type EditorCourse = {
  id: string
  title: string
  subtitle: string | null
  description: string | null
  thumbnail_url: string | null
  language: string | null
  price_minor: number | null
  is_free: boolean | null
}

type PanelLesson = {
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
  position: number | null
}

const empty: CourseDraft = { title: '', subtitle: '', description: '', thumbnail_url: '', language: 'English', price_rupees: '', is_free: false }

const fmtDur = (sec: number | null) => {
  if (!sec || sec <= 0) return ''
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}
const kindIcon = (k: string | null, cls = 'w-4 h-4') =>
  k === 'pdf' ? <FileText className={cls} /> : k === 'text' ? <AlignLeft className={cls} /> : <PlayCircle className={cls} />

export default function CourseEditorPanel({
  open, onOpenChange, tenantId, course, showLessons = true, onSaved,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  tenantId: string
  course?: EditorCourse | null
  showLessons?: boolean
  onSaved: () => void
}) {
  const [form, setForm] = useState<CourseDraft>(empty)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showMore, setShowMore] = useState(false)

  const [sections, setSections] = useState<{ id: string; title: string }[]>([])
  const [lessons, setLessons] = useState<PanelLesson[]>([])

  const [lessonModal, setLessonModal] = useState<{ open: boolean; editing: PanelLesson | null; sectionId: string | null }>({ open: false, editing: null, sectionId: null })

  const loadLessons = async (courseId: string) => {
    const [{ data: secs }, { data: les }] = await Promise.all([
      supabase.from('course_sections').select('id, title').eq('course_id', courseId).order('position', { ascending: true }),
      supabase.from('lessons').select('id, section_id, title, kind, video_asset_id, file_url, body, duration_sec, position, is_free_preview, status').eq('course_id', courseId).order('position', { ascending: true }),
    ])
    setSections((secs || []) as { id: string; title: string }[])
    setLessons((les || []) as PanelLesson[])
  }

  useEffect(() => {
    if (!open) return
    setError('')
    setShowMore(false)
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
      if (showLessons) loadLessons(course.id)
    } else {
      setForm(empty)
      setSections([])
      setLessons([])
    }
  }, [open, course, showLessons])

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

  const deleteLesson = async (l: PanelLesson) => {
    const { error } = await supabase.from('lessons').delete().eq('id', l.id)
    if (error) { toast.error(error.message); return }
    toast.success('Lesson deleted')
    if (course) loadLessons(course.id)
    onSaved()
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl p-0 gap-0">
        <div className="flex flex-col h-full">
          <div className="px-6 py-5 border-b border-[var(--border)]">
            <SheetHeader className="p-0 text-left">
              <SheetTitle>{course ? 'Edit course' : 'New course'}</SheetTitle>
            </SheetHeader>
            {course && <p className="text-xs text-[var(--muted-foreground)] mt-1">Update the course details and manage its lessons.</p>}
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            <div>
              <label className={labelCls}>Title *</label>
              <input className={inputCls} value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Foundations of UI/UX Design" />
            </div>
            <div>
              <label className={labelCls}>Description</label>
              <textarea className={textareaCls} value={form.description} onChange={e => set('description', e.target.value)} placeholder="What students will learn…" />
            </div>
            <div className="flex items-center justify-between rounded-[12px] border border-[var(--border)] p-3">
              <span className="text-sm">Free course</span>
              <Switch checked={form.is_free} onCheckedChange={v => set('is_free', v)} />
            </div>
            {!form.is_free && (
              <div>
                <label className={labelCls}>Price (₹)</label>
                <input className={inputCls} type="number" min="0" step="0.01" value={form.price_rupees} onChange={e => set('price_rupees', e.target.value)} placeholder="4999" />
                {course && <p className="text-xs text-[var(--muted-foreground)] mt-1.5">Currently: {fmtPrice(course.is_free ? 0 : course.price_minor, 'INR')}</p>}
              </div>
            )}

            <button type="button" onClick={() => setShowMore(s => !s)} className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition">
              {showMore ? 'Hide more details' : 'More details (subtitle, thumbnail, language)'}
            </button>
            {showMore && (
              <div className="space-y-3 rounded-[12px] border border-[var(--border)] p-3">
                <div>
                  <label className={labelCls}>Subtitle</label>
                  <input className={inputCls} value={form.subtitle} onChange={e => set('subtitle', e.target.value)} placeholder="One line that sells the course" />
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
              </div>
            )}

            {error && <div className="text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-[12px] p-3">{error}</div>}

            {course && showLessons && (
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold">Lessons ({lessons.length})</h3>
                  <button
                    onClick={() => setLessonModal({ open: true, editing: null, sectionId: null })}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] bg-[var(--brand)]/10 text-[var(--brand)] text-xs font-medium hover:bg-[var(--brand)]/15 transition"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add lesson
                  </button>
                </div>
                {lessons.length === 0 ? (
                  <p className="text-xs text-[var(--muted-foreground)] py-3">
                    No lessons yet. Add one here or open the full curriculum manager from the course card.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--border)] rounded-[12px] border border-[var(--border)]">
                    {lessons.map(l => (
                      <li key={l.id} className="flex items-center gap-2.5 px-3 py-2.5">
                        <div className={`w-8 h-8 rounded-[10px] grid place-items-center flex-none ${l.kind === 'pdf' ? 'bg-[var(--danger-bg)] text-[var(--danger)]' : l.kind === 'text' ? 'bg-[var(--info-soft)] text-[var(--info)]' : 'bg-[var(--brand)]/10 text-[var(--brand)]'}`}>
                          {kindIcon(l.kind)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{l.title}</div>
                          <div className="text-xs text-[var(--muted-foreground)]">
                            <span className="capitalize">{l.kind || 'video'}</span>
                            {fmtDur(l.duration_sec) && <span> · {fmtDur(l.duration_sec)}</span>}
                            {l.is_free_preview && <span> · Free preview</span>}
                          </div>
                        </div>
                        <StatusBadge status={l.status} />
                        <button
                          onClick={() => setLessonModal({ open: true, editing: l, sectionId: l.section_id })}
                          className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] hover:bg-[var(--surface-2)] transition flex-none"
                          aria-label={`Edit ${l.title}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <ConfirmButton title="Delete lesson?" description={`\u201C${l.title}\u201D will be permanently removed.`} onConfirm={() => deleteLesson(l)}>
                          <button className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] text-[var(--danger)] hover:bg-[var(--danger-bg)] transition flex-none" aria-label={`Delete ${l.title}`}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </ConfirmButton>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-[var(--border)] px-6 py-4 flex justify-end gap-3 bg-[var(--surface)]">
            <button onClick={() => onOpenChange(false)} className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">Cancel</button>
            <button onClick={save} disabled={saving} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2">
              {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              {saving ? 'Saving…' : course ? 'Save changes' : 'Create course'}
            </button>
          </div>
        </div>

        {course && (
          <LessonModal
            open={lessonModal.open}
            onOpenChange={v => setLessonModal(s => ({ ...s, open: v }))}
            tenantId={tenantId}
            courseId={course.id}
            sections={sections}
            lessons={lessons}
            lesson={lessonModal.editing}
            defaultSectionId={lessonModal.sectionId}
            onSaved={() => { loadLessons(course.id); onSaved() }}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}
