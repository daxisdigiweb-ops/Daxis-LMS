'use client'

import { useEffect, useRef, useState, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { slidePill } from '@/lib/motion'
import { BookOpen, Video, MessageCircle, Award, User } from 'lucide-react'

const nav = [
  { href:'/learn', label:'My courses' },
  { href:'#', label:'Live classes', disabled:true },
  { href:'#', label:'Consultations', disabled:true },
  { href:'#', label:'Certificates', disabled:true },
  { href:'#', label:'Profile', disabled:true },
]

function SkeletonLearn() {
  return <div className="min-h-screen bg-[var(--bg)] animate-pulse p-6">Loading...</div>
}

export default function LearnPage() {
  return <Suspense fallback={<SkeletonLearn/>}><LearnInner/></Suspense>
}

function LearnInner() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { currentTenantId } = useTenant()
  const [firstName, setFirstName] = useState('')
  const [enrollments, setEnrollments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const navRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLDivElement>(null)

  useEffect(()=>{
    if (!authLoading && !user) router.replace('/auth/sign-in')
  }, [authLoading, user, router])

  useEffect(()=>{
    let mounted = true
    const checkMembership = async () => {
      if (!user || !currentTenantId || authLoading) return
      const { data } = await supabase.from('memberships')
        .select('is_active')
        .eq('user_id', user.id)
        .eq('tenant_id', currentTenantId)
        .maybeSingle()
      if (mounted && !data?.is_active) {
        router.replace('/no-membership')
      }
    }
    checkMembership()
  }, [user, currentTenantId, authLoading, router])

  useEffect(()=>{
    const fetchData = async () => {
      if (!user || !currentTenantId) return
      const { data: profile } = await supabase.from('profiles').select('first_name').eq('id', user.id).single()
      setFirstName(profile?.first_name || 'there')
      const { data: enroll } = await supabase.from('enrollments')
        .select('id, started_at, courses!inner(id,title,thumbnail_url,status)')
        .eq('user_id', user.id)
        .eq('tenant_id', currentTenantId)
        .eq('courses.status','published')
      if (!enroll) { setEnrollments([]); setLoading(false); return }
      const coursesWithProgress = await Promise.all(enroll.map(async (e:any)=>{
        const courseId = e.courses.id
        const { data: lessons } = await supabase.from('lessons').select('id').eq('course_id', courseId).eq('status','published')
        const total = lessons?.length || 0
        const lessonIds = lessons?.map(l=>l.id) || []
        const { count: completed } = await supabase.from('lesson_progress')
          .select('*', { count:'exact', head:true })
          .eq('user_id', user.id)
          .eq('tenant_id', currentTenantId)
          .in('lesson_id', lessonIds.length?lessonIds:['00000000-0000-0000-0000-000000000000'])
        const nextLesson = await supabase.from('lessons')
          .select('id,title,position,section_id')
          .eq('course_id', courseId)
          .eq('status','published')
          .order('position',{ascending:true})
          .limit(1)
        return { ...e, courseId, total, completed: completed||0, nextLesson: nextLesson.data?.[0] }
      }))
      setEnrollments(coursesWithProgress)
      setLoading(false)
    }
    fetchData()
  }, [user, currentTenantId])

  useEffect(()=>{
    const active = navRef.current?.querySelector('a[href="/learn"]') as HTMLElement | null
    if (pillRef.current && active) slidePill(pillRef.current, active)
  }, [])

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[var(--bg)]">
        <div className="flex">
          <aside className="w-64 border-r border-[var(--border)] bg-[var(--surface)] p-4 hidden md:block">
            <div className="h-6 w-24 bg-[var(--surface-2)] rounded animate-pulse mb-6"/>
            {[...Array(5)].map((_,i)=><div key={i} className="h-10 bg-[var(--surface-2)] rounded animate-pulse mb-2"/>)}
          </aside>
          <main className="flex-1 p-6 space-y-4">
            <div className="h-6 w-48 bg-[var(--surface-2)] rounded animate-pulse"/>
            <div className="h-48 bg-[var(--surface-2)] rounded-[16px] animate-pulse"/>
            <div className="grid grid-cols-3 gap-4">
              {[...Array(3)].map((_,i)=><div key={i} className="h-48 bg-[var(--surface-2)] rounded-[16px] animate-pulse"/>)}
            </div>
          </main>
        </div>
      </div>
    )
  }

  const continueCourse = [...enrollments].sort((a,b)=> new Date(b.started_at).getTime() - new Date(a.started_at).getTime())[0]

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <div className="flex">
        <aside className="w-64 border-r border-[var(--border)] bg-[var(--surface)] hidden md:flex flex-col p-4">
          <div className="text-sm font-semibold mb-4">Learn</div>
          <div ref={navRef} className="relative">
            <div ref={pillRef} className="absolute left-0 top-0 h-10 bg-[var(--surface-2)] rounded-[12px] transition-all duration-300"/>
            {nav.map(n=>(
              <a key={n.label} href={n.href} className={`flex items-center gap-2 px-3 py-2 rounded-[12px] text-sm ${n.disabled?'opacity-50 pointer-events-none':''}`}>{n.label}</a>
            ))}
          </div>
        </aside>
        <main className="flex-1 p-6">
          <div className="text-[11px] uppercase tracking-wide text-[var(--muted)] mb-1">YOUR LEARNING</div>
          <h1 className="text-2xl font-bold mb-6">Welcome back, {firstName}</h1>

          {continueCourse && (
            <div className="card p-6 mb-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-sm text-[var(--muted)] mb-1">Continue learning</div>
                  <div className="text-lg font-semibold">{continueCourse.courses.title}</div>
                  <div className="text-sm text-[var(--muted)] mt-1">
                    Next: {continueCourse.nextLesson?.title || 'No lessons'}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold">{continueCourse.total ? Math.round((continueCourse.completed/continueCourse.total)*100) : 0}%</div>
                  <div className="text-xs text-[var(--muted)]">complete</div>
                </div>
              </div>
              <Link href={`/learn/course/${continueCourse.courseId}`} className="mt-4 inline-flex items-center h-11 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm">Continue lesson</Link>
            </div>
          )}

          <h2 className="font-semibold mb-4">My courses</h2>
          {enrollments.length===0 ? (
            <div className="card p-8 text-center text-[var(--muted)]">You're not enrolled in any course yet.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {enrollments.map(e=>{
                const pct = e.total ? Math.round((e.completed/e.total)*100) : 0
                return (
                  <Link key={e.id} href={`/learn/course/${e.courseId}`} className="card p-4 block hover:shadow-[var(--shadow-lg)] hover:-translate-y-0.5 transition">
                    <div className="w-12 h-12 rounded-[12px] bg-[var(--surface-2)] mb-3 flex items-center justify-center font-bold">
                      {e.courses.title.slice(0,2).toUpperCase()}
                    </div>
                    <div className="font-medium">{e.courses.title}</div>
                    <div className="mt-3 h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
                      <div className="h-full bg-[var(--brand)] transition-all" style={{width:`${pct}%`}}/>
                    </div>
                    <div className="text-xs text-[var(--muted)] mt-1">{pct}% complete</div>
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
