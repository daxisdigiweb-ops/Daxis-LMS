'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { TeachShell } from '@/components/teach/TeachShell'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { PageHeader, NewCourseButton, ScheduleClassButton } from '@/components/teach/bits'
import { fadeUp } from '@/lib/motion'
import { Users, Search, CheckCircle2, Circle } from 'lucide-react'

type Enr = { user_id: string; course_id: string; started_at: string }
type Student = {
  id: string
  name: string
  email: string
  enrollments: { courseId: string; courseTitle: string; total: number; done: number }[]
}

function StudentsInner() {
  const { user } = useAuth()
  const { currentTenant } = useTenant()
  const [students, setStudents] = useState<Student[]>([])
  const [meta, setMeta] = useState<{
    courses: Record<string, string>
    sections: Record<string, { id: string; title: string; course_id: string; position: number | null }[]>
    lessons: Record<string, { id: string; section_id: string | null; title: string; position: number | null }[]>
    done: Record<string, Set<string>>
  }>({ courses: {}, sections: {}, lessons: {}, done: {} })
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [openStudent, setOpenStudent] = useState<Student | null>(null)

  useEffect(() => {
    if (!user || !currentTenant) return
    const tid = currentTenant.id
    ;(async () => {
      const [{ data: enr }, { data: crs }, { data: secs }, { data: les }, { data: prog }] = await Promise.all([
        supabase.from('enrollments').select('user_id, course_id, started_at').eq('tenant_id', tid).eq('status', 'active').order('started_at', { ascending: false }),
        supabase.from('courses').select('id, title').eq('tenant_id', tid),
        supabase.from('course_sections').select('id, title, course_id, position').eq('tenant_id', tid).order('position', { ascending: true }),
        supabase.from('lessons').select('id, course_id, section_id, title, position').eq('tenant_id', tid).eq('status', 'published').order('position', { ascending: true }),
        supabase.from('lesson_progress').select('user_id, lesson_id').eq('tenant_id', tid).not('completed_at', 'is', null),
      ])

      const userIds = Array.from(new Set((enr || []).map((e: any) => e.user_id)))
      const { data: profs } = userIds.length ? await supabase.from('profiles').select('id, full_name, email').in('id', userIds) : { data: [] }
      const pMap: Record<string, { full_name?: string; email?: string }> = {}
      ;(profs || []).forEach((p: any) => { pMap[p.id] = p })

      const cMap: Record<string, string> = {}
      ;(crs || []).forEach((c: any) => { cMap[c.id] = c.title })
      const secBy: Record<string, any[]> = {}
      ;(secs || []).forEach((s: any) => { (secBy[s.course_id] ||= []).push(s) })
      const lesBy: Record<string, any[]> = {}
      ;(les || []).forEach((l: any) => { (lesBy[l.course_id] ||= []).push(l) })
      const doneBy: Record<string, Set<string>> = {}
      ;(prog || []).forEach((p: any) => { (doneBy[p.user_id] ||= new Set()).add(p.lesson_id) })

      const byUser: Record<string, Student> = {}
      ;(enr || []).forEach((e: any) => {
        const p = pMap[e.user_id]
        const name = p?.full_name || p?.email?.split('@')[0] || 'Student'
        const s = byUser[e.user_id] || { id: e.user_id, name, email: p?.email || '', enrollments: [] }
        const total = (lesBy[e.course_id] || []).length
        const done = (lesBy[e.course_id] || []).filter((l: any) => doneBy[e.user_id]?.has(l.id)).length
        s.enrollments.push({ courseId: e.course_id, courseTitle: cMap[e.course_id] || '—', total, done })
        byUser[e.user_id] = s
      })

      setStudents(Object.values(byUser).sort((a, b) => a.name.localeCompare(b.name)))
      setMeta({ courses: cMap, sections: secBy, lessons: lesBy, done: doneBy })
      setLoading(false)
    })()
  }, [user, currentTenant])

  useEffect(() => { if (!loading) fadeUp('.teach-reveal', 0.05) }, [loading])

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return students
    return students.filter(s =>
      s.name.toLowerCase().includes(t) ||
      s.email.toLowerCase().includes(t) ||
      s.enrollments.some(e => e.courseTitle.toLowerCase().includes(t))
    )
  }, [students, q])

  const overall = (s: Student) => {
    const total = s.enrollments.reduce((a, e) => a + e.total, 0)
    const done = s.enrollments.reduce((a, e) => a + e.done, 0)
    return { total, done, pct: total ? Math.round((done / total) * 100) : 0 }
  }

  return (
    <>
      <PageHeader
        title="Students"
        subtitle="Track every learner's progress across your courses."
        actions={<><NewCourseButton href="/teach/courses?new=1" /><ScheduleClassButton href="/teach/live" /></>}
      />

      {students.length > 0 && (
        <div className="relative mb-4 teach-reveal">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name, email or course…" className="w-full border border-[var(--border)] rounded-[12px] h-11 pl-9 pr-3 bg-[var(--bg)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30 text-sm" />
        </div>
      )}

      {loading ? (
        <div className="card divide-y divide-[var(--border)] rounded-[16px]">
          {[...Array(4)].map((_, i) => <div key={i} className="h-16 skeleton" />)}
        </div>
      ) : students.length === 0 ? (
        <div className="card p-10 text-center teach-reveal">
          <Users className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
          <h2 className="font-semibold mb-1">No students enrolled yet</h2>
          <p className="text-sm text-[var(--muted-foreground)]">When learners enroll in your courses, they appear here.</p>
        </div>
      ) : (
        <div className="card divide-y divide-[var(--border)] teach-reveal overflow-hidden">
          {filtered.map(s => {
            const o = overall(s)
            return (
              <button key={s.id} onClick={() => setOpenStudent(s)} className="w-full flex items-center gap-4 p-4 text-left hover:bg-[var(--surface-2)]/60 transition">
                <div className="w-9 h-9 rounded-full grid place-items-center text-white text-sm font-semibold flex-none" style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent,#1A1F2E))' }}>{s.name.slice(0, 1).toUpperCase()}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{s.name}</div>
                  <div className="text-xs text-[var(--muted-foreground)] truncate">{s.email || `${s.enrollments.length} course${s.enrollments.length === 1 ? '' : 's'}`}</div>
                </div>
                <div className="hidden sm:block w-56 flex-none space-y-1.5">
                  {s.enrollments.slice(0, 2).map(e => (
                    <div key={e.courseId} className="flex items-center gap-2">
                      <span className="text-xs text-[var(--muted-foreground)] truncate flex-1">{e.courseTitle}</span>
                      <div className="w-20 h-2 bg-[var(--surface-2)] rounded-full overflow-hidden flex-none">
                        <div className="h-full bg-[var(--brand)] rounded-full" style={{ width: `${e.total ? Math.round((e.done / e.total) * 100) : 0}%` }} />
                      </div>
                    </div>
                  ))}
                  {s.enrollments.length > 2 && <div className="text-[11px] text-[var(--muted-foreground)]">+{s.enrollments.length - 2} more</div>}
                </div>
                <div className="text-sm font-semibold w-12 text-right flex-none">{o.pct}%</div>
              </button>
            )
          })}
          {filtered.length === 0 && <div className="p-8 text-center text-sm text-[var(--muted-foreground)]">No students match “{q}”.</div>}
        </div>
      )}

      <Sheet open={!!openStudent} onOpenChange={v => { if (!v) setOpenStudent(null) }}>
        <SheetContent side="right" className="w-full sm:max-w-md p-0 overflow-y-auto">
          {openStudent && (
            <div className="p-6">
              <SheetHeader className="p-0 text-left mb-4">
                <SheetTitle>{openStudent.name}</SheetTitle>
                <div className="text-sm text-[var(--muted-foreground)]">{openStudent.email}</div>
              </SheetHeader>
              {openStudent.enrollments.map(e => {
                const courseLessons = meta.lessons[e.courseId] || []
                const courseSections = meta.sections[e.courseId] || []
                const done = meta.done[openStudent.id] || new Set<string>()
                const groups = [
                  ...courseSections.map(sec => ({ title: sec.title, items: courseLessons.filter(l => l.section_id === sec.id) })),
                  { title: courseSections.length ? 'Ungrouped' : 'Lessons', items: courseLessons.filter(l => !l.section_id || !courseSections.some(cs => cs.id === l.section_id)) },
                ].filter(g => g.items.length)
                const pct = e.total ? Math.round((e.done / e.total) * 100) : 0
                return (
                  <div key={e.courseId} className="card p-4 mb-4">
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <div className="font-medium truncate">{e.courseTitle}</div>
                      <span className="text-xs text-[var(--muted-foreground)] flex-none">{e.done}/{e.total} · {pct}%</span>
                    </div>
                    <div className="h-2 bg-[var(--surface-2)] rounded-full overflow-hidden mb-3">
                      <div className="h-full bg-[var(--brand)] rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
                    </div>
                    {groups.map((g, gi) => (
                      <div key={gi} className="mb-2 last:mb-0">
                        <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)] mb-1">{g.title}</div>
                        {g.items.map(l => {
                          const isDone = done.has(l.id)
                          return (
                            <div key={l.id} className="flex items-center gap-2 py-1.5 text-sm">
                              {isDone ? <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-none" /> : <Circle className="w-4 h-4 text-[var(--muted-foreground)] flex-none" />}
                              <span className="flex-1 min-w-0 truncate">{l.title}</span>
                            </div>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                )
              })}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}

export default function TeachStudentsPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <TeachShell active="students"><StudentsInner /></TeachShell>
    </Suspense>
  )
}
