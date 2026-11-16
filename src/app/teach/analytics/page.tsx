'use client'

import { Suspense, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { TeachShell } from '@/components/teach/TeachShell'
import { Stat, PageHeader, NewCourseButton, ScheduleClassButton } from '@/components/teach/bits'
import { fadeUp } from '@/lib/motion'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { Users, CheckCircle2, TrendingUp, CalendarClock, BarChart3 } from 'lucide-react'

function AnalyticsInner() {
  const { user } = useAuth()
  const { currentTenant } = useTenant()
  const [loading, setLoading] = useState(true)
  const [brand, setBrand] = useState('#D93C3C')
  const [stats, setStats] = useState({ enrollments: 0, active7: 0, active30: 0, rate: 0 })
  const [chart, setChart] = useState<{ day: string; count: number }[]>([])
  const [perCourse, setPerCourse] = useState<{ id: string; title: string; students: number; avg: number; published: boolean }[]>([])

  useEffect(() => {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim()
    if (v) setBrand(v)
  }, [])

  useEffect(() => {
    if (!user || !currentTenant) return
    const tid = currentTenant.id
    ;(async () => {
      const [{ data: crs }, { data: enr }, { data: les }, { data: prog }] = await Promise.all([
        supabase.from('courses').select('id, title, status').eq('tenant_id', tid),
        supabase.from('enrollments').select('user_id, course_id').eq('tenant_id', tid).eq('status', 'active'),
        supabase.from('lessons').select('id, course_id').eq('tenant_id', tid).eq('status', 'published'),
        supabase.from('lesson_progress').select('user_id, lesson_id, completed_at').eq('tenant_id', tid).not('completed_at', 'is', null).order('completed_at', { ascending: false }).limit(2000),
      ])

      const lesBy: Record<string, string[]> = {}
      ;(les || []).forEach((l: any) => { (lesBy[l.course_id] ||= []).push(l.id) })
      const doneSet = new Set((prog || []).map((p: any) => p.lesson_id))
      const doneByUser: Record<string, Set<string>> = {}
      ;(prog || []).forEach((p: any) => { (doneByUser[p.user_id] ||= new Set()).add(p.lesson_id) })

      const week = Date.now() - 7 * 864e5
      const month = Date.now() - 30 * 864e5
      const active7 = new Set((prog || []).filter((p: any) => new Date(p.completed_at).getTime() >= week).map((p: any) => p.user_id)).size
      const active30 = new Set((prog || []).filter((p: any) => new Date(p.completed_at).getTime() >= month).map((p: any) => p.user_id)).size

      let totalLessonsAcross = 0
      let totalDoneAcross = 0
      const rows = (crs || []).map((c: any) => {
        const students = (enr || []).filter((e: any) => e.course_id === c.id).length
        const ls = lesBy[c.id] || []
        let sum = 0, n = 0
        ;(enr || []).filter((e: any) => e.course_id === c.id).forEach((e: any) => {
          const done = (doneByUser[e.user_id] || new Set())
          const d = ls.filter(id => done.has(id)).length
          if (ls.length) { sum += Math.round((d / ls.length) * 100); n++ }
          totalLessonsAcross += ls.length
          totalDoneAcross += d
        })
        return { id: c.id, title: c.title, students, avg: n ? Math.round(sum / n) : 0, published: c.status === 'published' }
      }).filter(r => r.students > 0).sort((a, b) => b.avg - a.avg)

      setStats({ enrollments: (enr || []).length, active7, active30, rate: totalLessonsAcross ? Math.round((totalDoneAcross / totalLessonsAcross) * 100) : 0 })
      setPerCourse(rows)

      const buckets = new Map<string, number>()
      for (let i = 29; i >= 0; i--) {
        const d = new Date(Date.now() - i * 864e5)
        buckets.set(d.toISOString().slice(0, 10), 0)
      }
      ;(prog || []).forEach((p: any) => {
        const key = (p.completed_at as string).slice(0, 10)
        if (buckets.has(key)) buckets.set(key, (buckets.get(key) || 0) + 1)
      })
      setChart(Array.from(buckets.entries()).map(([day, count]) => ({ day: new Date(day + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), count })))
      setLoading(false)
    })()
  }, [user, currentTenant])

  useEffect(() => { if (!loading) fadeUp('.teach-reveal', 0.07) }, [loading])

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle="Engagement and completion insights across your institute."
        actions={<><NewCourseButton href="/teach/courses?new=1" /><ScheduleClassButton href="/teach/live" /></>}
      />

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />)}</div>
          <div className="h-64 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
          <div className="h-40 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <div className="teach-reveal"><Stat icon={<Users className="w-5 h-5" />} value={stats.enrollments} label="Active enrollments" /></div>
            <div className="teach-reveal"><Stat icon={<CalendarClock className="w-5 h-5" />} value={stats.active7} label="Active this week" /></div>
            <div className="teach-reveal"><Stat icon={<TrendingUp className="w-5 h-5" />} value={stats.active30} label="Active this month" /></div>
            <div className="teach-reveal"><Stat icon={<CheckCircle2 className="w-5 h-5" />} value={stats.rate} label="Avg completion" suffix="%" /></div>
          </div>

          <div className="card stat-card p-5 mb-6 teach-reveal">
            <div className="flex items-center gap-2 mb-1">
              <BarChart3 className="w-4 h-4 text-[var(--brand)]" />
              <h2 className="font-semibold">Lesson completions</h2>
            </div>
            <p className="text-xs text-[var(--muted-foreground)] mb-4">Per day · last 30 days</p>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} interval={4} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', fontSize: 12 }} labelStyle={{ color: 'var(--foreground)', fontWeight: 600 }} cursor={{ fill: 'var(--surface-2)' }} />
                  <Bar dataKey="count" name="Completions" fill={brand} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-5 teach-reveal">
            <h2 className="font-semibold mb-4">Completion by course</h2>
            {perCourse.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">No enrollments yet — analytics will appear as students start learning.</p>
            ) : (
              <div className="space-y-4">
                {perCourse.map(r => (
                  <div key={r.id}>
                    <div className="flex items-center justify-between gap-3 text-sm mb-1.5">
                      <span className="font-medium truncate">{r.title}</span>
                      <span className="text-xs text-[var(--muted-foreground)] flex-none">{r.students} student{r.students === 1 ? '' : 's'} · {r.avg}% avg</span>
                    </div>
                    <div className="h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
                      <div className="h-full bg-[var(--brand)] rounded-full transition-all duration-700" style={{ width: `${r.avg}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </>
  )
}

export default function TeachAnalyticsPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <TeachShell active="analytics"><AnalyticsInner /></TeachShell>
    </Suspense>
  )
}
