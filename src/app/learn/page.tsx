'use client'

import { useEffect, useRef, useState, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { slidePill, fadeUp, animateCountUp } from '@/lib/motion'
import { BookOpen, CheckCircle2, Trophy, GraduationCap, ArrowRight } from 'lucide-react'

const nav = [
  { href: '/learn', label: 'My courses' },
  { href: '#', label: 'Live classes', disabled: true },
  { href: '#', label: 'Consultations', disabled: true },
  { href: '#', label: 'Certificates', disabled: true },
  { href: '#', label: 'Profile', disabled: true },
]

function SkeletonLearn() {
  return <div className="min-h-screen bg-[var(--bg)] animate-pulse p-6">Loading…</div>
}

function ProgressRing({ pct, size = 72, stroke = 7 }: { pct: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const [offset, setOffset] = useState(c)
  useEffect(() => {
    const t = setTimeout(() => setOffset(c - (pct / 100) * c), 150)
    return () => clearTimeout(t)
  }, [pct, c])
  return (
    <svg width={size} height={size} className="flex-none -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--brand)" strokeWidth={stroke}
        strokeLinecap="round" strokeDasharray={c} strokeDashoffset={offset}
        style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.22,1,0.36,1)' }}
      />
    </svg>
  )
}

function Stat({ icon, value, label, suffix = '' }: { icon: React.ReactNode; value: number; label: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el) animateCountUp(el, value)
  }, [value])
  return (
    <div className="stat-card card p-4 flex items-center gap-3">
      <div className="w-10 h-10 rounded-[12px] grid place-items-center bg-[var(--brand)]/10 text-[var(--brand)] flex-none">{icon}</div>
      <div className="min-w-0">
        <div className="text-2xl font-bold leading-none"><span ref={ref}>0</span>{suffix}</div>
        <div className="text-xs text-[var(--muted-foreground)] mt-1">{label}</div>
      </div>
    </div>
  )
}

export default function LearnPage() {
  return <Suspense fallback={<SkeletonLearn />}><LearnInner /></Suspense>
}

function LearnInner() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { currentTenantId } = useTenant()
  const [name, setName] = useState('')
  const [enrollments, setEnrollments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const navRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLDivElement>(null)

  useEffect(() => { if (!authLoading && !user) router.replace('/auth/sign-in') }, [authLoading, user, router])

  useEffect(() => {
    let mounted = true
    const checkMembership = async () => {
      if (!user || !currentTenantId || authLoading) return
      const { data } = await supabase.from('memberships').select('is_active').eq('user_id', user.id).eq('tenant_id', currentTenantId).maybeSingle()
      if (mounted && !data?.is_active) router.replace('/no-membership')
    }
    checkMembership()
    return () => { mounted = false }
  }, [user, currentTenantId, authLoading, router])

  useEffect(() => {
    const fetchData = async () => {
      if (!user || !currentTenantId) return
      const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()
      const full = profile?.full_name || (user.email ? user.email.split('@')[0] : '')
      setName(full ? full.split(' ')[0] : 'there')
      const { data: enroll } = await supabase.from('enrollments')
        .select('id, started_at, courses!inner(id,title,thumbnail_url,status)')
        .eq('user_id', user.id)
        .eq('tenant_id', currentTenantId)
        .eq('courses.status', 'published')
      if (!enroll) { setEnrollments([]); setLoading(false); return }
      const coursesWithProgress = await Promise.all(enroll.map(async (e: any) => {
        const courseId = e.courses.id
        const { data: lessons } = await supabase.from('lessons').select('id').eq('course_id', courseId).eq('status', 'published')
        const total = lessons?.length || 0
        const lessonIds = lessons?.map(l => l.id) || []
        const { count: completed } = await supabase.from('lesson_progress')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .in('lesson_id', lessonIds.length ? lessonIds : ['00000000-0000-0000-0000-000000000000'])
          .not('completed_at', 'is', null)
        const nextLesson = await supabase.from('lessons')
          .select('id,title,position').eq('course_id', courseId).eq('status', 'published').order('position', { ascending: true }).limit(1)
        return { ...e, courseId, total, completed: completed || 0, nextLesson: nextLesson.data?.[0] }
      }))
      setEnrollments(coursesWithProgress)
      setLoading(false)
    }
    fetchData()
  }, [user, currentTenantId])

  useEffect(() => {
    const active = navRef.current?.querySelector('a[href="/learn"]') as HTMLElement | null
    if (pillRef.current && active) slidePill(pillRef.current, active)
  }, [])

  useEffect(() => { if (!loading) fadeUp('.learn-reveal', 0.07) }, [loading])

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[var(--bg)]">
        <div className="flex">
          <aside className="w-64 border-r border-[var(--border)] bg-[var(--surface)] p-4 hidden md:block">
            <div className="h-6 w-24 bg-[var(--surface-2)] rounded animate-pulse mb-6" />
            {[...Array(5)].map((_, i) => <div key={i} className="h-10 bg-[var(--surface-2)] rounded animate-pulse mb-2" />)}
          </aside>
          <main className="flex-1 p-6 space-y-4">
            <div className="h-6 w-48 bg-[var(--surface-2)] rounded animate-pulse" />
            <div className="h-40 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
          </main>
        </div>
      </div>
    )
  }

  const continueCourse = [...enrollments].sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime())[0]
  const totalLessons = enrollments.reduce((s, e) => s + e.total, 0)
  const doneLessons = enrollments.reduce((s, e) => s + e.completed, 0)
  const completedCourses = enrollments.filter(e => e.total > 0 && e.completed >= e.total).length
  const contPct = continueCourse?.total ? Math.round((continueCourse.completed / continueCourse.total) * 100) : 0

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <div className="flex">
        <aside className="w-64 border-r border-[var(--border)] bg-[var(--surface)] hidden md:flex flex-col p-4">
          <div className="text-sm font-semibold mb-4">Learn</div>
          <div ref={navRef} className="relative">
            <div ref={pillRef} className="absolute left-0 top-0 h-10 bg-[var(--surface-2)] rounded-[12px] transition-all duration-300" />
            {nav.map(n => (
              <a key={n.label} href={n.href} className={`relative flex items-center gap-2 px-3 py-2 rounded-[12px] text-sm ${n.disabled ? 'opacity-50 pointer-events-none' : ''}`}>{n.label}</a>
            ))}
          </div>
        </aside>

        <main className="flex-1 p-6 max-w-5xl">
          <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)] mb-1 learn-reveal">YOUR LEARNING</div>
          <h1 className="text-2xl font-bold mb-6 learn-reveal">Welcome back, {name} 👋</h1>

          {/* Stats */}
          {enrollments.length > 0 && (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-6 learn-reveal">
              <Stat icon={<BookOpen className="w-5 h-5" />} value={enrollments.length} label="Courses enrolled" />
              <Stat icon={<CheckCircle2 className="w-5 h-5" />} value={doneLessons} label={`Lessons completed`} />
              <Stat icon={<Trophy className="w-5 h-5" />} value={completedCourses} label="Courses finished" />
            </div>
          )}

          {/* Continue learning */}
          {continueCourse && (
            <div className="card p-6 mb-6 learn-reveal overflow-hidden relative">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="min-w-0">
                  <div className="text-sm text-[var(--muted-foreground)] mb-1">Continue learning</div>
                  <div className="text-lg font-semibold truncate">{continueCourse.courses.title}</div>
                  <div className="text-sm text-[var(--muted-foreground)] mt-1">
                    {contPct >= 100 ? 'All lessons complete 🎉' : `Up next: ${continueCourse.nextLesson?.title || '—'}`}
                  </div>
                  <Link
                    href={`/learn/course/${continueCourse.courseId}`}
                    className="mt-4 inline-flex items-center gap-2 h-11 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 hover:gap-3 transition-all"
                  >
                    {contPct >= 100 ? 'Review course' : 'Continue lesson'} <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
                <div className="relative grid place-items-center">
                  <ProgressRing pct={contPct} size={84} />
                  <div className="absolute text-center">
                    <div className="text-xl font-bold leading-none">{contPct}%</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <h2 className="font-semibold mb-4 learn-reveal">My courses</h2>
          {enrollments.length === 0 ? (
            <div className="card p-10 text-center learn-reveal">
              <GraduationCap className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
              <p className="text-[var(--muted-foreground)]">You&apos;re not enrolled in any course yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {enrollments.map(e => {
                const pct = e.total ? Math.round((e.completed / e.total) * 100) : 0
                const isDone = pct >= 100
                return (
                  <Link
                    key={e.id}
                    href={`/learn/course/${e.courseId}`}
                    className="learn-reveal card p-4 block group hover:shadow-[var(--shadow-lg)] hover:-translate-y-1 transition-all"
                  >
                    <div className="flex items-start justify-between">
                      {e.courses.thumbnail_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={e.courses.thumbnail_url} alt={e.courses.title} className="w-12 h-12 rounded-[12px] object-cover mb-3" />
                      ) : (
                        <div className="w-12 h-12 rounded-[12px] mb-3 grid place-items-center text-white font-bold" style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent,#1A1F2E))' }}>
                          {e.courses.title.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      {isDone && <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">Completed</span>}
                    </div>
                    <div className="font-medium group-hover:text-[var(--brand)] transition-colors">{e.courses.title}</div>
                    <div className="mt-3 h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
                      <div className="h-full bg-[var(--brand)] rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-xs text-[var(--muted-foreground)]">{pct}% complete</span>
                      <span className="text-xs font-medium text-[var(--brand)] opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1">
                        {isDone ? 'Review' : 'Resume'} <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
