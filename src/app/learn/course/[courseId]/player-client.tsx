'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  FileText,
  PlayCircle,
  TriangleAlert,
} from 'lucide-react'
import { supabase } from '@/lib/supabase/client'

type Course = { id: string; tenant_id: string; title: string; subtitle: string | null }
type Section = { id: string; title?: string | null }
type Lesson = {
  id: string
  section_id: string | null
  title: string
  kind: string | null
  video_asset_id: string | null
  file_url: string | null
  body: string | null
  duration_sec: number | null
  position: number | null
}

const VIDEO_EXT = /\.(mp4|webm|ogv|ogg|mov|m4v)$/i

const isDirectVideoUrl = (url: string) => {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false
    if (/(^|\.)youtube\.com$|(^|\.)youtu\.be$|(^|\.)vimeo\.com$/.test(u.hostname)) return false
    const seg = u.pathname.split('/').pop() || ''
    return VIDEO_EXT.test(seg)
  } catch {
    return false
  }
}

const fmtDur = (s: number | null) => {
  if (!s || s <= 0) return null
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const KindIcon = ({ kind }: { kind: string | null }) =>
  kind === 'pdf' ? <FileText className="w-4 h-4" /> : kind === 'text' ? <AlignLeft className="w-4 h-4" /> : <PlayCircle className="w-4 h-4" />

export default function PlayerClient({
  course,
  sections,
  lessons,
  completedIds,
  userId,
  notice,
}: {
  course: Course
  sections: Section[]
  lessons: Lesson[]
  completedIds: string[]
  userId: string
  notice: string | null
}) {
  const [completed, setCompleted] = useState<Set<string>>(() => new Set(completedIds))
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const done = new Set(completedIds)
    return (lessons.find(l => !done.has(l.id)) || lessons[0])?.id ?? null
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const groups = useMemo(() => {
    const bySection = new Map<string, Lesson[]>()
    const orphans: Lesson[] = []
    const sectionIds = new Set(sections.map(s => s.id))
    for (const l of lessons) {
      if (l.section_id && sectionIds.has(l.section_id)) {
        const arr = bySection.get(l.section_id) || []
        arr.push(l)
        bySection.set(l.section_id, arr)
      } else {
        orphans.push(l)
      }
    }
    const out = sections
      .map(s => ({ id: s.id, title: s.title || 'Untitled section', lessons: bySection.get(s.id) || [] }))
      .filter(g => g.lessons.length > 0)
    if (orphans.length) out.push({ id: '__course_lessons', title: 'Lessons', lessons: orphans })
    return out
  }, [sections, lessons])

  const lesson = lessons.find(l => l.id === selectedId) || null
  const idx = lesson ? lessons.findIndex(l => l.id === lesson.id) : -1
  const isDone = lesson ? completed.has(lesson.id) : false
  const total = lessons.length
  const pct = total ? Math.round((completed.size / total) * 100) : 0

  const unavailableTitle = lesson?.kind === 'pdf' ? 'File unavailable' : lesson?.kind === 'text' ? 'Content unavailable' : 'Video unavailable'

  const markComplete = async () => {
    if (!lesson || isDone || saving) return
    setSaving(true)
    setError('')
    const { error: upErr } = await supabase.from('lesson_progress').upsert(
      {
        tenant_id: course.tenant_id,
        lesson_id: lesson.id,
        user_id: userId,
        completed_at: new Date().toISOString(),
      },
      { onConflict: 'lesson_id,user_id' }
    )
    setSaving(false)
    if (upErr) {
      setError(upErr.message)
      return
    }
    setCompleted(prev => new Set(prev).add(lesson.id))
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <div className="flex flex-col-reverse md:flex-row">
        <aside className="w-full md:w-80 shrink-0 border-t md:border-t-0 md:border-r border-[var(--border)] bg-[var(--surface)] p-4 md:sticky md:top-0 md:h-screen md:overflow-y-auto">
          <Link href="/learn" className="flex items-center gap-2 text-sm text-[var(--muted)] hover:text-[var(--foreground)] mb-4">
            <ArrowLeft className="w-4 h-4" /> My courses
          </Link>
          <div className="px-2 mb-5">
            <div className="font-semibold text-sm">{course.title}</div>
            {course.subtitle && <div className="text-xs text-[var(--muted)] mt-0.5">{course.subtitle}</div>}
          </div>
          <div className="px-2 mb-5">
            <div className="flex items-center justify-between text-xs text-[var(--muted)] mb-1.5">
              <span>Course progress</span>
              <span>{completed.size}/{total}</span>
            </div>
            <div className="h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
              <div className="h-full bg-[var(--brand)] transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
          {groups.map(g => (
            <div key={g.id} className="mb-4">
              <div className="text-[11px] uppercase tracking-wide text-[var(--muted)] px-2 mb-1">{g.title}</div>
              {g.lessons.map(l => {
                const active = l.id === selectedId
                const done = completed.has(l.id)
                return (
                  <button
                    key={l.id}
                    onClick={() => setSelectedId(l.id)}
                    className={`w-full flex items-center gap-2 px-2 py-2 rounded-[12px] text-sm text-left ${active ? 'bg-[var(--brand-soft)] font-medium' : 'hover:bg-[var(--surface-2)]'}`}
                  >
                    {done
                      ? <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />
                      : <Circle className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--brand)]' : 'text-[var(--muted)]'}`} />}
                    <span className="flex-1 min-w-0 truncate">{l.title}</span>
                    <span className="text-xs text-[var(--muted)] shrink-0">{fmtDur(l.duration_sec)}</span>
                  </button>
                )
              })}
            </div>
          ))}
          {total === 0 && <div className="px-2 text-sm text-[var(--muted)]">No lessons yet</div>}
        </aside>

        <main className="flex-1 p-4 md:p-6 min-w-0">
          {lesson ? (
            <>
              <div className="text-[11px] uppercase tracking-wide text-[var(--muted)] mb-1">{course.title}</div>
              <h1 className="text-2xl font-bold mb-4">{lesson.title}</h1>

              {notice && (
                <div className="mb-4 flex items-start gap-2 text-sm bg-[var(--warning-soft)] text-[var(--warning)] border border-[var(--warning)]/20 rounded-[12px] p-3">
                  <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}
              {error && (
                <div className="mb-4 text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-[12px] p-3">
                  {error}
                </div>
              )}

              {lesson.kind === 'video' && lesson.file_url && isDirectVideoUrl(lesson.file_url) ? (
                <video key={lesson.id} controls className="w-full aspect-video bg-black rounded-[12px]">
                  <source src={lesson.file_url} />
                </video>
              ) : lesson.kind === 'pdf' && lesson.file_url ? (
                <iframe
                  key={lesson.id}
                  src={lesson.file_url}
                  title={lesson.title}
                  className="w-full h-[70vh] rounded-[12px] border border-[var(--border)] bg-white"
                />
              ) : lesson.kind === 'text' && lesson.body ? (
                <div key={lesson.id} className="card p-6 whitespace-pre-wrap text-[15px] leading-relaxed">
                  {lesson.body}
                </div>
              ) : (
                <div className="card aspect-video grid place-items-center text-center p-6">
                  <div>
                    <PlayCircle className="w-10 h-10 mx-auto text-[var(--muted)]" />
                    <p className="mt-3 text-sm font-medium">{unavailableTitle}</p>
                    <p className="text-xs text-[var(--muted)] mt-1">This lesson&apos;s content link isn&apos;t playable yet.</p>
                  </div>
                </div>
              )}

              <div className="mt-6 flex items-center gap-3">
                <button
                  onClick={() => setSelectedId(lessons[idx - 1].id)}
                  disabled={idx <= 0}
                  className="h-11 px-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-sm flex items-center gap-2 disabled:opacity-40"
                >
                  <ArrowLeft className="w-4 h-4" /> Prev
                </button>
                {isDone ? (
                  <div className="flex-1 h-11 rounded-[12px] bg-[var(--success-soft)] text-[var(--success)] text-sm font-medium flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Completed
                  </div>
                ) : (
                  <button
                    onClick={markComplete}
                    disabled={saving}
                    className="flex-1 h-11 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                    {saving ? 'Saving…' : 'Mark as complete'}
                  </button>
                )}
                <button
                  onClick={() => setSelectedId(lessons[idx + 1].id)}
                  disabled={idx >= total - 1}
                  className="h-11 px-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-sm flex items-center gap-2 disabled:opacity-40"
                >
                  Next <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="card p-12 text-center">
              <h1 className="text-xl font-semibold">No lessons to show yet</h1>
              {notice && <p className="text-sm text-[var(--muted)] mt-2 max-w-md mx-auto">{notice}</p>}
              <Link href="/learn" className="inline-flex items-center justify-center mt-6 px-5 h-11 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium">
                Back to My courses
              </Link>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
