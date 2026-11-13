'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { ArrowLeft, CheckCircle2, Circle, PlayCircle, FileText, ChevronLeft, ChevronRight, Lock, NotebookPen, Trophy } from 'lucide-react'

type Course = { id: string; tenant_id: string; title: string; subtitle: string | null }
type Section = { id: string; title: string; position: number }
type Lesson = {
  id: string; section_id: string | null; title: string; kind: string
  video_asset_id: string | null; file_url: string | null; body: string | null
  duration_sec: number | null; position: number
}

function fmtDur(sec?: number | null) {
  if (!sec) return ''
  const m = Math.floor(sec / 60), s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
function isPlayableVideo(url: string | null) {
  if (!url || !/^https?:\/\//i.test(url)) return false
  if (/youtube\.com|youtu\.be|vimeo\.com/i.test(url)) return false
  return /\.(mp4|webm|ogg|mov|m4v)(\?|$)/i.test(url)
}

function Confetti({ run }: { run: number }) {
  if (!run) return null
  const colors = ['#D93C3C', '#1A1F2E', '#f59e0b', '#10b981', '#3b82f6', '#ec4899']
  return (
    <div key={run} className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      <style>{`@keyframes cfall{0%{transform:translateY(-10vh) rotate(0);opacity:1}100%{transform:translateY(110vh) rotate(720deg);opacity:0}}`}</style>
      {Array.from({ length: 44 }).map((_, i) => {
        const left = Math.random() * 100, delay = Math.random() * 0.3, dur = 1.3 + Math.random() * 1.3, size = 6 + Math.random() * 8
        return <span key={i} style={{ position: 'absolute', left: `${left}%`, top: 0, width: size, height: size * 0.6, background: colors[i % colors.length], borderRadius: 2, animation: `cfall ${dur}s ${delay}s ease-in forwards` }} />
      })}
    </div>
  )
}

function PlayerInner() {
  const params = useParams()
  const router = useRouter()
  const courseId = (params?.courseId as string) || ''

  const [user, setUser] = useState<any>(null)
  const [course, setCourse] = useState<Course | null>(null)
  const [sections, setSections] = useState<Section[]>([])
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [completed, setCompleted] = useState<Set<string>>(new Set())
  const [activeId, setActiveId] = useState<string>('')
  const [state, setState] = useState<'loading' | 'ok' | 'notenrolled' | 'error'>('loading')
  const [err, setErr] = useState('')
  const [marking, setMarking] = useState(false)
  const [celebrate, setCelebrate] = useState(0)
  const [courseDone, setCourseDone] = useState(false)
  const [note, setNote] = useState('')
  const [noteSaved, setNoteSaved] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      const { data: auth } = await supabase.auth.getUser()
      if (!auth.user) { router.replace(`/auth/sign-in?as=student&next=${encodeURIComponent(`/learn/course/${courseId}`)}`); return }
      if (!active) return
      setUser(auth.user)
      const { data: enr } = await supabase.from('enrollments').select('id').eq('user_id', auth.user.id).eq('course_id', courseId).eq('status', 'active').limit(1)
      if (!active) return
      if (!enr || enr.length === 0) { setState('notenrolled'); return }
      const [{ data: cRows, error: cErr }, { data: secRows }, { data: lesRows, error: lErr }] = await Promise.all([
        supabase.from('courses').select('id, tenant_id, title, subtitle').eq('id', courseId).limit(1),
        supabase.from('course_sections').select('id, title, position').eq('course_id', courseId).order('position', { ascending: true }),
        supabase.from('lessons').select('id, section_id, title, kind, video_asset_id, file_url, body, duration_sec, position').eq('course_id', courseId).eq('status', 'published').order('position', { ascending: true }),
      ])
      if (!active) return
      if (cErr || lErr) { setErr(cErr?.message || lErr?.message || 'Could not load the course.'); setState('error'); return }
      const c = (cRows?.[0] as Course) || null
      if (!c) { setState('notenrolled'); return }
      setCourse(c)
      setSections((secRows as Section[]) || [])
      const ls = (lesRows as Lesson[]) || []
      setLessons(ls)
      const ids = ls.map((l) => l.id)
      const done = new Set<string>()
      if (ids.length) {
        const { data: prog } = await supabase.from('lesson_progress').select('lesson_id, completed_at').eq('user_id', auth.user.id).in('lesson_id', ids)
        ;(prog || []).forEach((p: any) => { if (p.completed_at) done.add(p.lesson_id) })
      }
      if (!active) return
      setCompleted(done)
      setActiveId((ls.find((l) => !done.has(l.id)) || ls[0])?.id || '')
      setState('ok')
    })()
    return () => { active = false }
  }, [courseId, router])

  const active = useMemo(() => lessons.find((l) => l.id === activeId) || null, [lessons, activeId])
  const activeIndex = useMemo(() => lessons.findIndex((l) => l.id === activeId), [lessons, activeId])

  // Per-lesson notes (local to this device)
  const noteKey = active ? `notes:${courseId}:${active.id}` : ''
  useEffect(() => {
    if (!noteKey) return
    try { setNote(localStorage.getItem(noteKey) || '') } catch { setNote('') }
    setNoteSaved(false)
  }, [noteKey])
  const saveNote = (v: string) => {
    setNote(v)
    try { localStorage.setItem(noteKey, v) } catch { /* ignore */ }
    setNoteSaved(true)
  }

  const grouped = useMemo(() => {
    const out: { section: Section | null; items: Lesson[] }[] = []
    for (const s of sections) { const items = lessons.filter((l) => l.section_id === s.id); if (items.length) out.push({ section: s, items }) }
    const ungrouped = lessons.filter((l) => !l.section_id)
    if (ungrouped.length) out.push({ section: null, items: ungrouped })
    return out
  }, [sections, lessons])

  const markComplete = async () => {
    if (!active || !course || !user) return
    setMarking(true); setErr('')
    const { error } = await supabase.from('lesson_progress').upsert(
      { tenant_id: course.tenant_id, lesson_id: active.id, user_id: user.id, completed_at: new Date().toISOString() },
      { onConflict: 'lesson_id,user_id' }
    )
    if (error) { setErr(error.message); setMarking(false); return }
    const next = new Set(completed).add(active.id)
    setCompleted(next)
    setMarking(false)
    setCelebrate((n) => n + 1)
    if (next.size >= lessons.length && lessons.length > 0) {
      setCourseDone(true)
    } else if (activeIndex >= 0 && activeIndex < lessons.length - 1) {
      setTimeout(() => setActiveId(lessons[activeIndex + 1].id), 500)
    }
  }

  if (state === 'loading') return <div className="min-h-screen grid place-items-center bg-[var(--bg)] text-[var(--muted-foreground)]">Loading course…</div>

  if (state === 'notenrolled') {
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--bg)] text-[var(--foreground)] px-6">
        <div className="card p-10 text-center max-w-md">
          <Lock className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
          <h1 className="text-xl font-semibold mb-2">You&apos;re not enrolled in this course</h1>
          <p className="text-[var(--muted-foreground)] mb-6">Enroll to access the lessons.</p>
          <Link href="/learn" className="inline-flex items-center h-11 px-5 rounded-[12px] bg-[var(--brand)] text-white font-medium">Back to My courses</Link>
        </div>
      </div>
    )
  }

  const total = lessons.length
  const doneCount = completed.size
  const pct = total ? Math.round((doneCount / total) * 100) : 0

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <Confetti run={celebrate} />

      {/* Course-complete overlay */}
      {courseDone && (
        <div className="fixed inset-0 z-[55] bg-black/50 grid place-items-center p-4">
          <Confetti run={celebrate + 100} />
          <div className="card p-10 text-center max-w-md w-full relative">
            <div className="w-16 h-16 rounded-full grid place-items-center mx-auto mb-4" style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent,#1A1F2E))' }}>
              <Trophy className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Course complete! 🎉</h2>
            <p className="text-[var(--muted-foreground)] mb-6">You finished every lesson in <span className="font-medium text-[var(--foreground)]">{course?.title}</span>. Great work.</p>
            <div className="flex gap-3 justify-center">
              <button onClick={() => setCourseDone(false)} className="h-11 px-5 rounded-[12px] border border-[var(--border)] text-sm">Keep reviewing</button>
              <Link href="/learn" className="h-11 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium inline-flex items-center">Back to My courses</Link>
            </div>
          </div>
        </div>
      )}

      <header className="border-b border-[var(--border)] bg-[var(--surface)] sticky top-0 z-30">
        <div className="px-5 py-3 flex items-center gap-3">
          <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)]"><ArrowLeft className="w-4 h-4" /> My courses</Link>
          <span className="text-[var(--border)]">/</span>
          <span className="font-semibold truncate">{course?.title}</span>
          <span className="ml-auto text-xs text-[var(--muted-foreground)] hidden sm:block">{doneCount}/{total} · {pct}%</span>
        </div>
      </header>

      <div className="flex flex-col lg:flex-row">
        {/* Curriculum */}
        <aside className="lg:w-[320px] lg:flex-none border-b lg:border-b-0 lg:border-r border-[var(--border)] bg-[var(--surface)] lg:h-[calc(100vh-57px)] lg:sticky lg:top-[57px] lg:overflow-y-auto">
          <div className="p-4 border-b border-[var(--border)]">
            <div className="text-sm font-semibold mb-2">Course content</div>
            <div className="h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
              <div className="h-full bg-[var(--brand)] rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
            </div>
            <div className="text-xs text-[var(--muted-foreground)] mt-1">{doneCount} of {total} lessons complete · {pct}%</div>
          </div>
          <div className="p-2">
            {grouped.map((g, gi) => (
              <div key={g.section?.id || `u-${gi}`} className="mb-2">
                {g.section && <div className="px-3 py-2 text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wide">{g.section.title}</div>}
                <ul>
                  {g.items.map((l) => {
                    const isDone = completed.has(l.id), isActive = l.id === activeId
                    return (
                      <li key={l.id}>
                        <button onClick={() => setActiveId(l.id)} className={`w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-sm transition ${isActive ? 'bg-[var(--brand)]/10 text-[var(--brand)] font-medium' : 'hover:bg-[var(--surface-2)]'}`}>
                          {isDone ? <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-none" /> : <Circle className="w-4 h-4 text-[var(--muted-foreground)] flex-none" />}
                          <span className="flex-1 min-w-0 truncate">{l.title}</span>
                          {fmtDur(l.duration_sec) && <span className="text-xs text-[var(--muted-foreground)] flex-none">{fmtDur(l.duration_sec)}</span>}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
        </aside>

        {/* Player */}
        <main className="flex-1 min-w-0 p-5 lg:p-8">
          {state === 'error' && <div className="mb-4 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-[10px] p-3">Couldn&apos;t load the course content. {err && <span className="font-mono text-xs">({err})</span>}</div>}
          {active ? (
            <div key={active.id} className="max-w-3xl mx-auto" style={{ animation: 'lessonIn .35s ease' }}>
              <style>{`@keyframes lessonIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
              <div className="rounded-[16px] overflow-hidden border border-[var(--border)] bg-black/90 mb-5">
                {active.kind === 'video' && isPlayableVideo(active.file_url) ? (
                  // eslint-disable-next-line jsx-a11y/media-has-caption
                  <video key={active.id} src={active.file_url!} controls className="w-full aspect-video bg-black" />
                ) : active.kind === 'pdf' && active.file_url ? (
                  <iframe key={active.id} src={active.file_url} className="w-full h-[70vh] bg-white" title={active.title} />
                ) : active.kind === 'text' && active.body ? (
                  <div className="bg-[var(--surface)] text-[var(--foreground)] p-6 whitespace-pre-line leading-relaxed">{active.body}</div>
                ) : (
                  <div className="aspect-video grid place-items-center text-white/80">
                    <div className="text-center">
                      {active.kind === 'pdf' ? <FileText className="w-10 h-10 mx-auto mb-2" /> : <PlayCircle className="w-10 h-10 mx-auto mb-2" />}
                      <p className="text-sm">This lesson&apos;s media will appear once the institute adds it.</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold">{active.title}</h1>
                  {fmtDur(active.duration_sec) && <div className="text-sm text-[var(--muted-foreground)] mt-1">{fmtDur(active.duration_sec)}</div>}
                </div>
                <button onClick={markComplete} disabled={marking || completed.has(active.id)} className={`flex-none inline-flex items-center gap-2 h-11 px-5 rounded-[12px] font-medium transition ${completed.has(active.id) ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-[var(--brand)] text-white hover:opacity-90'} disabled:opacity-70`}>
                  <CheckCircle2 className="w-4 h-4" />{completed.has(active.id) ? 'Completed' : marking ? 'Saving…' : 'Mark as complete'}
                </button>
              </div>
              {err && state === 'ok' && <div className="mt-3 text-sm text-red-600">{err}</div>}

              {/* Notes */}
              <div className="mt-6 card p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 text-sm font-medium"><NotebookPen className="w-4 h-4 text-[var(--brand)]" /> My notes</div>
                  {noteSaved && <span className="text-xs text-emerald-600">Saved</span>}
                </div>
                <textarea
                  value={note}
                  onChange={(e) => saveNote(e.target.value)}
                  placeholder="Jot down notes for this lesson… (saved on this device)"
                  className="w-full min-h-[90px] resize-y rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3 text-sm outline-none focus:border-[var(--brand)]"
                />
              </div>

              <div className="flex items-center justify-between mt-6 pt-5 border-t border-[var(--border)]">
                <button onClick={() => activeIndex > 0 && setActiveId(lessons[activeIndex - 1].id)} disabled={activeIndex <= 0} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm disabled:opacity-40 hover:bg-[var(--surface-2)] transition"><ChevronLeft className="w-4 h-4" /> Previous</button>
                <button onClick={() => activeIndex < lessons.length - 1 && setActiveId(lessons[activeIndex + 1].id)} disabled={activeIndex >= lessons.length - 1} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm disabled:opacity-40 hover:bg-[var(--surface-2)] transition">Next <ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          ) : (
            <div className="card p-12 text-center text-[var(--muted-foreground)] max-w-xl mx-auto">No published lessons in this course yet.</div>
          )}
        </main>
      </div>
    </div>
  )
}

export default function CoursePlayerPage() {
  return (
    <Suspense fallback={<div className="min-h-screen grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <PlayerInner />
    </Suspense>
  )
}
