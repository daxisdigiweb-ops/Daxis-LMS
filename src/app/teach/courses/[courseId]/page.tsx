'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { TeachShell } from '@/components/teach/TeachShell'
import CourseModal from '@/components/teach/course-modal'
import LessonModal from '@/components/teach/lesson-modal'
import { StatusBadge, fmtPrice, inputCls, labelCls, ConfirmButton } from '@/components/teach/bits'
import { fadeUp } from '@/lib/motion'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  ArrowLeft, ArrowDown, ArrowUp, AlignLeft, BookOpen, FileText, FolderPlus, Pencil,
  PencilLine, PlayCircle, Plus, Rocket, RotateCcw, Trash2, Users,
} from 'lucide-react'

type Course = {
  id: string; tenant_id: string; title: string; subtitle: string | null; description: string | null
  thumbnail_url: string | null; price_minor: number | null; is_free: boolean | null
  currency: string | null; language: string | null; status: string | null
}
type Section = { id: string; title: string; position: number | null }
type Lesson = {
  id: string; section_id: string | null; title: string; kind: string | null
  video_asset_id: string | null; file_url: string | null; body: string | null
  duration_sec: number | null; position: number | null; is_free_preview: boolean | null; status: string | null
}

const fmtDur = (sec: number | null) => {
  if (!sec || sec <= 0) return ''
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}
const kindIcon = (k: string | null, cls = 'w-4 h-4') =>
  k === 'pdf' ? <FileText className={cls} /> : k === 'text' ? <AlignLeft className={cls} /> : <PlayCircle className={cls} />

function DetailInner() {
  const params = useParams()
  const courseId = (params?.courseId as string) || ''
  const { user } = useAuth()
  const { currentTenant } = useTenant()

  const [course, setCourse] = useState<Course | null>(null)
  const [sections, setSections] = useState<Section[]>([])
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [students, setStudents] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const [courseModal, setCourseModal] = useState(false)
  const [lessonModal, setLessonModal] = useState<{ open: boolean; editing: Lesson | null; sectionId: string | null }>({ open: false, editing: null, sectionId: null })
  const [sectionModal, setSectionModal] = useState<{ open: boolean; editing: Section | null }>({ open: false, editing: null })
  const [sectionTitle, setSectionTitle] = useState('')

  const load = async () => {
    if (!user || !currentTenant || !courseId) return
    const tid = currentTenant.id
    const [{ data: c }, { data: secs }, { data: les }, { count: enr }] = await Promise.all([
      supabase.from('courses').select('id, tenant_id, title, subtitle, description, thumbnail_url, price_minor, is_free, currency, language, status').eq('id', courseId).maybeSingle(),
      supabase.from('course_sections').select('id, title, position').eq('course_id', courseId).order('position', { ascending: true }),
      supabase.from('lessons').select('id, section_id, title, kind, video_asset_id, file_url, body, duration_sec, position, is_free_preview, status').eq('course_id', courseId).order('position', { ascending: true }),
      supabase.from('enrollments').select('id', { count: 'exact', head: true }).eq('course_id', courseId).eq('tenant_id', tid).eq('status', 'active'),
    ])
    if (!c || (c as Course).tenant_id !== tid) { setCourse(null); setLoading(false); return }
    setCourse(c as Course)
    setSections((secs as Section[]) || [])
    setLessons((les as Lesson[]) || [])
    setStudents(enr || 0)
    setLoading(false)
  }

  useEffect(() => { if (!user || !currentTenant) return; load() }, [user, currentTenant, courseId])

  useEffect(() => { if (!loading) fadeUp('.teach-reveal', 0.06) }, [loading])

  const grouped = sections.map(s => ({ section: s, items: lessons.filter(l => l.section_id === s.id).sort((a, b) => (a.position || 0) - (b.position || 0)) }))
  const ungrouped = lessons.filter(l => !l.section_id || !sections.some(s => s.id === l.section_id)).sort((a, b) => (a.position || 0) - (b.position || 0))

  const run = async (fn: () => Promise<string | null>) => {
    if (busy) return
    setBusy(true)
    const err = await fn()
    setBusy(false)
    if (err) { toast.error(err); return false }
    await load()
    return true
  }

  const togglePublish = () => run(async () => {
    const next = course?.status === 'published' ? 'draft' : 'published'
    const { error } = await supabase.from('courses').update({ status: next }).eq('id', courseId)
    if (error) return error.message
    toast.success(next === 'published' ? 'Course published' : 'Moved back to draft')
    return null
  })

  const saveSection = async () => {
    if (!sectionTitle.trim()) { toast.error('Section title is required.'); return }
    await run(async () => {
      if (sectionModal.editing) {
        const { error } = await supabase.from('course_sections').update({ title: sectionTitle.trim() }).eq('id', sectionModal.editing.id)
        return error?.message || null
      }
      const max = Math.max(0, ...sections.map(s => s.position || 0))
      const { error } = await supabase.from('course_sections').insert({ course_id: courseId, tenant_id: currentTenant!.id, title: sectionTitle.trim(), position: max + 1 })
      return error?.message || null
    })
    setSectionModal({ open: false, editing: null })
  }

  const deleteSection = (s: Section) => run(async () => {
    const { error: uErr } = await supabase.from('lessons').update({ section_id: null }).eq('section_id', s.id).eq('course_id', courseId)
    if (uErr) return uErr.message
    const { error } = await supabase.from('course_sections').delete().eq('id', s.id)
    return error?.message || null
  })

  const moveSection = (s: Section, dir: -1 | 1) => run(async () => {
    const i = sections.findIndex(x => x.id === s.id)
    const j = i + dir
    if (j < 0 || j >= sections.length) return null
    const a = sections[i], b = sections[j]
    const { error: e1 } = await supabase.from('course_sections').update({ position: b.position ?? j + 1 }).eq('id', a.id)
    if (e1) return e1.message
    const { error: e2 } = await supabase.from('course_sections').update({ position: a.position ?? i + 1 }).eq('id', b.id)
    return e2?.message || null
  })

  const deleteLesson = (l: Lesson) => run(async () => {
    const { error } = await supabase.from('lessons').delete().eq('id', l.id)
    return error?.message || null
  })

  const moveLesson = (group: Lesson[], l: Lesson, dir: -1 | 1) => run(async () => {
    const i = group.findIndex(x => x.id === l.id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= group.length) return null
    const a = group[i], b = group[j]
    const { error: e1 } = await supabase.from('lessons').update({ position: b.position ?? j + 1 }).eq('id', a.id)
    if (e1) return e1.message
    const { error: e2 } = await supabase.from('lessons').update({ position: a.position ?? i + 1 }).eq('id', b.id)
    return e2?.message || null
  })

  if (!currentTenant) return null

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 bg-[var(--surface-2)] rounded animate-pulse" />
        <div className="card h-24 skeleton rounded-[16px]" />
        <div className="card h-64 skeleton rounded-[16px]" />
      </div>
    )
  }

  if (!course) {
    return (
      <div className="card p-10 text-center">
        <h1 className="font-semibold mb-2">Course not found</h1>
        <p className="text-sm text-[var(--muted-foreground)] mb-5">This course doesn&apos;t exist in your institute.</p>
        <Link href="/teach/courses" className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium">
          <ArrowLeft className="w-4 h-4" /> Back to courses
        </Link>
      </div>
    )
  }

  return (
    <>
      <Link href="/teach/courses" className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] mb-4">
        <ArrowLeft className="w-4 h-4" /> Courses
      </Link>

      <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold truncate">{course.title}</h1>
            <StatusBadge status={course.status} />
          </div>
          <div className="text-sm text-[var(--muted-foreground)] flex items-center gap-3 flex-wrap">
            {course.subtitle && <span className="truncate">{course.subtitle}</span>}
            <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {students} students</span>
            <span className="font-medium text-[var(--foreground)]">{fmtPrice(course.is_free ? 0 : course.price_minor, course.currency)}</span>
            {course.language && <span>{course.language}</span>}
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setCourseModal(true)} className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">
            <Pencil className="w-4 h-4" /> Edit details
          </button>
          <button onClick={togglePublish} disabled={busy} className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 transition disabled:opacity-60">
            {course.status === 'published' ? <><RotateCcw className="w-4 h-4" /> Unpublish</> : <><Rocket className="w-4 h-4" /> Publish</>}
          </button>
        </div>
      </div>

      <CourseModal open={courseModal} onOpenChange={setCourseModal} tenantId={course.tenant_id} course={course} onSaved={load} />
      <LessonModal
        open={lessonModal.open}
        onOpenChange={v => setLessonModal(s => ({ ...s, open: v }))}
        tenantId={course.tenant_id}
        courseId={courseId}
        sections={sections}
        lessons={lessons}
        lesson={lessonModal.editing}
        defaultSectionId={lessonModal.sectionId}
        onSaved={load}
      />
      <Dialog open={sectionModal.open} onOpenChange={v => setSectionModal(s => ({ ...s, open: v }))}>
        <DialogContent className="sm:max-w-sm rounded-[16px]">
          <DialogHeader><DialogTitle>{sectionModal.editing ? 'Rename section' : 'New section'}</DialogTitle></DialogHeader>
          <div>
            <label className={labelCls}>Section title *</label>
            <input className={inputCls} value={sectionTitle} onChange={e => setSectionTitle(e.target.value)} placeholder="e.g. Getting started" autoFocus />
          </div>
          <div className="flex justify-end gap-3 mt-2">
            <button onClick={() => setSectionModal({ open: false, editing: null })} className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">Cancel</button>
            <button onClick={saveSection} disabled={busy} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60">
              {sectionModal.editing ? 'Rename' : 'Add section'}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="flex items-center justify-between mb-3 teach-reveal">
        <h2 className="font-semibold">Curriculum</h2>
        <button onClick={() => { setSectionTitle(''); setSectionModal({ open: true, editing: null }) }} disabled={busy} className="inline-flex items-center gap-2 h-9 px-3 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">
          <FolderPlus className="w-4 h-4" /> Add section
        </button>
      </div>

      {sections.length === 0 && ungrouped.length === 0 ? (
        <div className="card p-10 text-center teach-reveal">
          <BookOpen className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
          <h3 className="font-semibold mb-1">Build your curriculum</h3>
          <p className="text-sm text-[var(--muted-foreground)] mb-5">Add a section, then add video, PDF or text lessons to it.</p>
          <button onClick={() => { setSectionTitle(''); setSectionModal({ open: true, editing: null }) }} className="inline-flex items-center gap-2 h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium">
            <Plus className="w-4 h-4" /> Add first section
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map((g, gi) => (
            <div key={g.section.id} className="card teach-reveal overflow-hidden">
              <div className="flex items-center gap-2 p-4 border-b border-[var(--border)]">
                <div className="flex-none flex flex-col">
                  <button onClick={() => moveSection(g.section, -1)} disabled={busy || gi === 0} className="p-0.5 text-[var(--muted-foreground)] hover:text-[var(--foreground)] disabled:opacity-30" aria-label={`Move ${g.section.title} up`}><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button onClick={() => moveSection(g.section, 1)} disabled={busy || gi === sections.length - 1} className="p-0.5 text-[var(--muted-foreground)] hover:text-[var(--foreground)] disabled:opacity-30" aria-label={`Move ${g.section.title} down`}><ArrowDown className="w-3.5 h-3.5" /></button>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{g.section.title}</div>
                  <div className="text-xs text-[var(--muted-foreground)]">{g.items.length} lesson{g.items.length === 1 ? '' : 's'}</div>
                </div>
                <button onClick={() => { setSectionTitle(g.section.title); setSectionModal({ open: true, editing: g.section }) }} disabled={busy} className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] hover:bg-[var(--surface-2)] transition" aria-label={`Rename ${g.section.title}`}>
                  <PencilLine className="w-3.5 h-3.5" />
                </button>
                <ConfirmButton
                  title="Delete section?"
                  description={`Lessons in \u201C${g.section.title}\u201D will be kept and become ungrouped.`}
                  onConfirm={() => deleteSection(g.section)}
                >
                  <button disabled={busy} className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] text-[var(--danger)] hover:bg-[var(--danger-bg)] transition" aria-label={`Delete ${g.section.title}`}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </ConfirmButton>
              </div>
              <LessonRows
                items={g.items} busy={busy}
                onEdit={l => setLessonModal({ open: true, editing: l, sectionId: l.section_id })}
                onAdd={() => setLessonModal({ open: true, editing: null, sectionId: g.section.id })}
                onMove={(l, d) => moveLesson(g.items, l, d)}
                onDelete={deleteLesson}
              />
            </div>
          ))}

          {(ungrouped.length > 0 || sections.length === 0) && (
            <div className="card teach-reveal overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
                <div>
                  <div className="font-medium">Ungrouped lessons</div>
                  <div className="text-xs text-[var(--muted-foreground)]">{ungrouped.length} lesson{ungrouped.length === 1 ? '' : 's'} · not in any section</div>
                </div>
                <button onClick={() => setLessonModal({ open: true, editing: null, sectionId: null })} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] border border-[var(--border)] text-xs hover:bg-[var(--surface-2)] transition">
                  <Plus className="w-3.5 h-3.5" /> Add lesson
                </button>
              </div>
              <LessonRows
                items={ungrouped} busy={busy}
                onEdit={l => setLessonModal({ open: true, editing: l, sectionId: l.section_id })}
                onAdd={() => setLessonModal({ open: true, editing: null, sectionId: null })}
                onMove={(l, d) => moveLesson(ungrouped, l, d)}
                onDelete={deleteLesson}
              />
            </div>
          )}
        </div>
      )}
    </>
  )
}

function LessonRows({
  items, busy, onEdit, onAdd, onMove, onDelete,
}: {
  items: Lesson[]
  busy: boolean
  onEdit: (l: Lesson) => void
  onAdd: () => void
  onMove: (l: Lesson, dir: -1 | 1) => void
  onDelete: (l: Lesson) => void
}) {
  if (items.length === 0) {
    return (
      <div className="p-4 text-center">
        <p className="text-sm text-[var(--muted-foreground)] mb-3">No lessons here yet.</p>
        <button onClick={onAdd} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] bg-[var(--brand)]/10 text-[var(--brand)] text-xs font-medium hover:bg-[var(--brand)]/15 transition">
          <Plus className="w-3.5 h-3.5" /> Add lesson
        </button>
      </div>
    )
  }
  return (
    <ul className="divide-y divide-[var(--border)]">
      {items.map((l, i) => (
        <li key={l.id} className="flex items-center gap-3 px-4 py-3">
          <div className="flex-none flex flex-col">
            <button onClick={() => onMove(l, -1)} disabled={busy || i === 0} className="p-0.5 text-[var(--muted-foreground)] hover:text-[var(--foreground)] disabled:opacity-30" aria-label={`Move ${l.title} up`}><ArrowUp className="w-3.5 h-3.5" /></button>
            <button onClick={() => onMove(l, 1)} disabled={busy || i === items.length - 1} className="p-0.5 text-[var(--muted-foreground)] hover:text-[var(--foreground)] disabled:opacity-30" aria-label={`Move ${l.title} down`}><ArrowDown className="w-3.5 h-3.5" /></button>
          </div>
          <div className={`w-9 h-9 rounded-[10px] grid place-items-center flex-none ${l.kind === 'pdf' ? 'bg-[var(--danger-bg)] text-[var(--danger)]' : l.kind === 'text' ? 'bg-[var(--info-soft)] text-[var(--info)]' : 'bg-[var(--brand)]/10 text-[var(--brand)]'}`}>
            {kindIcon(l.kind)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">{l.title}</div>
            <div className="text-xs text-[var(--muted-foreground)] flex items-center gap-2">
              <span className="capitalize">{l.kind || 'video'}</span>
              {fmtDur(l.duration_sec) && <span>· {fmtDur(l.duration_sec)}</span>}
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-none">
            {l.is_free_preview && <span className="text-[10px] font-semibold rounded-full px-2 py-0.5 bg-[var(--info-soft)] text-[var(--info)]">Free preview</span>}
            <StatusBadge status={l.status} />
          </div>
          <button onClick={() => onEdit(l)} disabled={busy} className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] hover:bg-[var(--surface-2)] transition flex-none" aria-label={`Edit ${l.title}`}>
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <ConfirmButton
            title="Delete lesson?"
            description={`\u201C${l.title}\u201D will be permanently removed.`}
            onConfirm={() => onDelete(l)}
          >
            <button disabled={busy} className="h-8 w-8 grid place-items-center rounded-[10px] border border-[var(--border)] text-[var(--danger)] hover:bg-[var(--danger-bg)] transition flex-none" aria-label={`Delete ${l.title}`}>
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </ConfirmButton>
        </li>
      ))}
    </ul>
  )
}

export default function TeachCourseDetailPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <TeachShell active="courses"><DetailInner /></TeachShell>
    </Suspense>
  )
}
