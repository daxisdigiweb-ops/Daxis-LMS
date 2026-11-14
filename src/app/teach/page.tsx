'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { supabase } from '@/lib/supabase/client'
import { getRedirectPath } from '@/lib/auth/redirectForUser'
import { animateCountUp, fadeUp } from '@/lib/motion'
import { BookOpen, Users, Video, Calendar, GraduationCap } from 'lucide-react'

function Stat({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => { const el = ref.current; if (el) animateCountUp(el, value) }, [value])
  return (
    <div className="card p-4 flex items-center gap-3">
      <div className="w-10 h-10 rounded-[12px] grid place-items-center bg-[var(--brand)]/10 text-[var(--brand)] flex-none">{icon}</div>
      <div className="min-w-0">
        <div className="text-2xl font-bold leading-none"><span ref={ref}>0</span></div>
        <div className="text-xs text-[var(--muted-foreground)] mt-1">{label}</div>
      </div>
    </div>
  )
}

function fmt(d: string) { return new Date(d).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) }

export default function TeachPage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { currentTenant } = useTenant()
  const isSuperAdmin = useSuperAdmin()
  const [checking, setChecking] = useState(true)
  const [name, setName] = useState('')
  const [courses, setCourses] = useState<any[]>([])
  const [students, setStudents] = useState<any[]>([])
  const [sessions, setSessions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    const check = async () => {
      if (authLoading) return
      if (!user) { router.replace('/auth/sign-in'); return }
      if (!currentTenant) { setChecking(false); return }
      if (isSuperAdmin) { setChecking(false); return }
      const { data } = await supabase.from('memberships').select('role').eq('user_id', user.id).eq('tenant_id', currentTenant.id).maybeSingle()
      const role = data?.role || ''
      if (['teacher', 'instructor'].includes(role)) { setChecking(false); return }
      const target = await getRedirectPath(user.id)
      if (mounted) router.replace(target)
    }
    check()
    return () => { mounted = false }
  }, [authLoading, user, currentTenant, isSuperAdmin, router])

  useEffect(() => {
    if (checking || !user || !currentTenant) return
    ;(async () => {
      const tid = currentTenant.id
      const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()
      const full = profile?.full_name || (user.email ? user.email.split('@')[0] : '')
      setName(full ? full.split(' ')[0] : 'there')

      const [{ data: crs }, { data: enr }, { data: les }, { data: prog }, { data: sess }] = await Promise.all([
        supabase.from('courses').select('id, title, status').eq('tenant_id', tid).eq('status', 'published'),
        supabase.from('enrollments').select('user_id, course_id').eq('tenant_id', tid).eq('status', 'active'),
        supabase.from('lessons').select('id, course_id').eq('tenant_id', tid).eq('status', 'published'),
        supabase.from('lesson_progress').select('user_id, lesson_id').eq('tenant_id', tid).not('completed_at', 'is', null),
        supabase.from('live_sessions').select('id, title, starts_at, duration_min').eq('tenant_id', tid).gte('starts_at', new Date(Date.now() - 2 * 3600e3).toISOString()).order('starts_at', { ascending: true }).limit(5),
      ])

      const lessonsByCourse: Record<string, string[]> = {}
      ;(les || []).forEach((l: any) => { (lessonsByCourse[l.course_id] ||= []).push(l.id) })
      const doneByUser: Record<string, Set<string>> = {}
      ;(prog || []).forEach((p: any) => { (doneByUser[p.user_id] ||= new Set()).add(p.lesson_id) })

      // courses with enrollment counts
      const enrByCourse: Record<string, number> = {}
      ;(enr || []).forEach((e: any) => { enrByCourse[e.course_id] = (enrByCourse[e.course_id] || 0) + 1 })
      setCourses((crs || []).map((c: any) => ({ ...c, students: enrByCourse[c.id] || 0, lessons: (lessonsByCourse[c.id] || []).length })))

      // students with per-course progress
      const userIds = Array.from(new Set((enr || []).map((e: any) => e.user_id)))
      const { data: profs } = userIds.length ? await supabase.from('profiles').select('id, full_name, email').in('id', userIds) : { data: [] as any[] }
      const profMap: Record<string, any> = {}
      ;(profs || []).forEach((p: any) => { profMap[p.id] = p })
      const courseTitle: Record<string, string> = {}
      ;(crs || []).forEach((c: any) => { courseTitle[c.id] = c.title })
      const studRows = (enr || []).map((e: any) => {
        const total = (lessonsByCourse[e.course_id] || []).length
        const done = Array.from(doneByUser[e.user_id] || []).filter(id => (lessonsByCourse[e.course_id] || []).includes(id)).length
        return {
          name: profMap[e.user_id]?.full_name || profMap[e.user_id]?.email?.split('@')[0] || 'Student',
          course: courseTitle[e.course_id] || '—',
          pct: total ? Math.round((done / total) * 100) : 0,
        }
      })
      setStudents(studRows)
      setSessions(sess || [])
      setLoading(false)
    })()
  }, [checking, user, currentTenant])

  useEffect(() => { if (!loading) fadeUp('.teach-reveal', 0.07) }, [loading])

  if (authLoading || checking) return <div className="min-h-screen bg-[var(--bg)] grid place-items-center text-[var(--muted-foreground)]">Loading…</div>

  const distinctStudents = new Set(students.map(s => s.name)).size

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center gap-3">
          <GraduationCap className="w-6 h-6 text-[var(--brand)]" />
          <span className="font-semibold">{currentTenant?.name || 'Teacher'} · Teaching</span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-6">
        <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)] mb-1 teach-reveal">TEACH</div>
        <h1 className="text-2xl font-bold mb-6 teach-reveal">Welcome back, {name} 👋</h1>

        {loading ? (
          <div className="grid grid-cols-3 gap-3">{[...Array(3)].map((_, i) => <div key={i} className="h-16 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />)}</div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-6 teach-reveal">
              <Stat icon={<BookOpen className="w-5 h-5" />} value={courses.length} label="Courses" />
              <Stat icon={<Users className="w-5 h-5" />} value={distinctStudents} label="Students" />
              <Stat icon={<Video className="w-5 h-5" />} value={sessions.length} label="Upcoming classes" />
            </div>

            <h2 className="font-semibold mb-3 teach-reveal">Your courses</h2>
            {courses.length === 0 ? (
              <div className="card p-8 text-center text-[var(--muted-foreground)] teach-reveal mb-8">No published courses in your institute yet.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                {courses.map(c => (
                  <div key={c.id} className="teach-reveal card p-4">
                    <div className="w-11 h-11 rounded-[12px] grid place-items-center text-white font-bold mb-3" style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent,#1A1F2E))' }}>{c.title.slice(0, 2).toUpperCase()}</div>
                    <div className="font-medium line-clamp-2">{c.title}</div>
                    <div className="text-sm text-[var(--muted-foreground)] mt-2 flex items-center gap-3">
                      <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {c.students}</span>
                      <span className="inline-flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" /> {c.lessons} lessons</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {sessions.length > 0 && (
              <>
                <h2 className="font-semibold mb-3 teach-reveal">Upcoming live classes</h2>
                <div className="space-y-3 mb-8">
                  {sessions.map(s => (
                    <div key={s.id} className="teach-reveal card p-4 flex items-center gap-4">
                      <div className="w-11 h-11 rounded-[12px] grid place-items-center bg-[var(--brand)]/10 text-[var(--brand)] flex-none"><Calendar className="w-5 h-5" /></div>
                      <div className="flex-1 min-w-0"><div className="font-medium truncate">{s.title}</div><div className="text-sm text-[var(--muted-foreground)]">{fmt(s.starts_at)} · {s.duration_min} min</div></div>
                    </div>
                  ))}
                </div>
              </>
            )}

            <h2 className="font-semibold mb-3 teach-reveal">Your students</h2>
            {students.length === 0 ? (
              <div className="card p-8 text-center text-[var(--muted-foreground)] teach-reveal">No students enrolled yet.</div>
            ) : (
              <div className="card divide-y divide-[var(--border)] teach-reveal overflow-hidden">
                {students.map((s, i) => (
                  <div key={i} className="flex items-center gap-4 p-4">
                    <div className="w-9 h-9 rounded-full grid place-items-center text-white text-sm font-semibold flex-none" style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent,#1A1F2E))' }}>{s.name.slice(0, 1).toUpperCase()}</div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{s.name}</div>
                      <div className="text-xs text-[var(--muted-foreground)] truncate">{s.course}</div>
                    </div>
                    <div className="w-32 flex-none">
                      <div className="h-2 bg-[var(--surface-2)] rounded-full overflow-hidden"><div className="h-full bg-[var(--brand)] rounded-full" style={{ width: `${s.pct}%` }} /></div>
                      <div className="text-xs text-[var(--muted-foreground)] mt-1 text-right">{s.pct}%</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
