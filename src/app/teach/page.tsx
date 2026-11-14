'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { TeachShell } from '@/components/teach/TeachShell'
import { Stat, timeAgo, fmtDateTime } from '@/components/teach/bits'
import { fadeUp } from '@/lib/motion'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { BookOpen, Users, Video, Calendar, Plus, UserPlus, CheckCircle2, Sparkles } from 'lucide-react'

type Activity = { type: 'enroll' | 'complete' | 'class'; text: string; sub: string; at: number }

function DashboardInner() {
  const { user } = useAuth()
  const { currentTenant } = useTenant()
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({ courses: 0, drafts: 0, students: 0, completions: 0, classes: 0 })
  const [chart, setChart] = useState<{ day: string; count: number }[]>([])
  const [activity, setActivity] = useState<Activity[]>([])
  const [brand, setBrand] = useState('#D93C3C')

  useEffect(() => {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim()
    if (v) setBrand(v)
  }, [])

  useEffect(() => {
    if (!user || !currentTenant) return
    const tid = currentTenant.id
    ;(async () => {
      const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()
      const full = profile?.full_name || (user.email ? user.email.split('@')[0] : '')
      setName(full ? full.split(' ')[0] : 'there')

      const since = new Date(Date.now() - 13 * 864e5).toISOString()
      const [{ data: crs }, { data: enr }, { data: prog }, { data: sess }, { count: upcoming }] = await Promise.all([
        supabase.from('courses').select('id, title, status').eq('tenant_id', tid),
        supabase.from('enrollments').select('user_id, course_id, started_at').eq('tenant_id', tid).eq('status', 'active').order('started_at', { ascending: false }).limit(50),
        supabase.from('lesson_progress').select('user_id, lesson_id, completed_at').eq('tenant_id', tid).not('completed_at', 'is', null).gte('completed_at', since).order('completed_at', { ascending: false }).limit(300),
        supabase.from('live_sessions').select('id, title, starts_at').eq('tenant_id', tid).gte('starts_at', new Date().toISOString()).order('starts_at', { ascending: true }).limit(5),
        supabase.from('live_sessions').select('id', { count: 'exact', head: true }).eq('tenant_id', tid).gte('starts_at', new Date().toISOString()),
      ])

      const published = (crs || []).filter((c: any) => c.status === 'published')
      setStats({
        courses: published.length,
        drafts: (crs || []).length - published.length,
        students: new Set((enr || []).map((e: any) => e.user_id)).size,
        completions: (prog || []).length,
        classes: upcoming || 0,
      })

      const buckets = new Map<string, number>()
      for (let i = 13; i >= 0; i--) {
        const d = new Date(Date.now() - i * 864e5)
        buckets.set(d.toISOString().slice(0, 10), 0)
      }
      ;(prog || []).forEach((p: any) => {
        const key = (p.completed_at as string).slice(0, 10)
        if (buckets.has(key)) buckets.set(key, (buckets.get(key) || 0) + 1)
      })
      setChart(Array.from(buckets.entries()).map(([day, count]) => ({ day: new Date(day + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), count })))

      const userIds = Array.from(new Set([...(enr || []).map((e: any) => e.user_id), ...(prog || []).map((p: any) => p.user_id)]))
      const courseIds = Array.from(new Set([...(enr || []).map((e: any) => e.course_id)]))
      const lessonIds = Array.from(new Set((prog || []).map((p: any) => p.lesson_id)))
      const [{ data: profs }, { data: crsFull }, { data: lesFull }] = await Promise.all([
        userIds.length ? supabase.from('profiles').select('id, full_name, email').in('id', userIds) : Promise.resolve({ data: [] }),
        courseIds.length ? supabase.from('courses').select('id, title').in('id', courseIds) : Promise.resolve({ data: [] }),
        lessonIds.length ? supabase.from('lessons').select('id, title').in('id', lessonIds) : Promise.resolve({ data: [] }),
      ])
      const pName: Record<string, string> = {}
      ;(profs || []).forEach((p: any) => { pName[p.id] = p.full_name || p.email?.split('@')[0] || 'A student' })
      const cTitle: Record<string, string> = {}
      ;(crsFull || []).forEach((c: any) => { cTitle[c.id] = c.title })
      const lTitle: Record<string, string> = {}
      ;(lesFull || []).forEach((l: any) => { lTitle[l.id] = l.title })

      const items: Activity[] = [
        ...(enr || []).map((e: any) => ({ type: 'enroll' as const, text: `${pName[e.user_id] || 'A student'} enrolled in ${cTitle[e.course_id] || 'a course'}`, sub: 'New enrollment', at: new Date(e.started_at).getTime() })),
        ...(prog || []).map((p: any) => ({ type: 'complete' as const, text: `${pName[p.user_id] || 'A student'} completed ${lTitle[p.lesson_id] || 'a lesson'}`, sub: 'Lesson completed', at: new Date(p.completed_at).getTime() })),
        ...(sess || []).map((s: any) => ({ type: 'class' as const, text: `${s.title}`, sub: `Live class · ${fmtDateTime(s.starts_at)}`, at: new Date(s.starts_at).getTime() })),
      ].sort((a, b) => b.at - a.at).slice(0, 8)
      setActivity(items)
      setLoading(false)
    })()
  }, [user, currentTenant])

  useEffect(() => { if (!loading) fadeUp('.teach-reveal', 0.07) }, [loading])

  const activityIcon = useMemo(() => ({
    enroll: <UserPlus className="w-4 h-4" />,
    complete: <CheckCircle2 className="w-4 h-4" />,
    class: <Video className="w-4 h-4" />,
  }), [])

  return (
    <>
      <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)] mb-1 teach-reveal">TEACH</div>
          <h1 className="text-2xl font-bold teach-reveal">Welcome back, {name} 👋</h1>
        </div>
        <div className="flex gap-2 teach-reveal">
          <Link href="/teach/courses?new=1" className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 transition">
            <Plus className="w-4 h-4" /> New course
          </Link>
          <Link href="/teach/live" className="inline-flex items-center gap-2 h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">
            <Calendar className="w-4 h-4" /> Schedule class
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />)}</div>
          <div className="h-64 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
          <div className="h-48 bg-[var(--surface-2)] rounded-[16px] animate-pulse" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <div className="teach-reveal"><Stat icon={<BookOpen className="w-5 h-5" />} value={stats.courses} label={stats.drafts ? `Published courses · ${stats.drafts} draft${stats.drafts > 1 ? 's' : ''}` : 'Published courses'} /></div>
            <div className="teach-reveal"><Stat icon={<Users className="w-5 h-5" />} value={stats.students} label="Active students" /></div>
            <div className="teach-reveal"><Stat icon={<CheckCircle2 className="w-5 h-5" />} value={stats.completions} label="Lesson completions · 14 days" /></div>
            <div className="teach-reveal"><Stat icon={<Video className="w-5 h-5" />} value={stats.classes} label="Upcoming classes" /></div>
          </div>

          <div className="grid lg:grid-cols-3 gap-4 mb-6">
            <div className="card stat-card p-5 lg:col-span-2 teach-reveal">
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="w-4 h-4 text-[var(--brand)]" />
                <h2 className="font-semibold">Engagement</h2>
              </div>
              <p className="text-xs text-[var(--muted-foreground)] mb-4">Lesson completions per day · last 14 days</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chart} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="teachFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={brand} stopOpacity={0.25} />
                        <stop offset="100%" stopColor={brand} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', fontSize: 12 }} labelStyle={{ color: 'var(--foreground)', fontWeight: 600 }} cursor={{ stroke: 'var(--border)' }} />
                    <Area type="monotone" dataKey="count" name="Completions" stroke={brand} strokeWidth={2.5} fill="url(#teachFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card stat-card p-5 teach-reveal">
              <h2 className="font-semibold mb-4">Recent activity</h2>
              {activity.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">No activity yet. Share your courses to get started.</p>
              ) : (
                <ul className="space-y-3">
                  {activity.map((a, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <div className={`w-8 h-8 rounded-full grid place-items-center flex-none ${a.type === 'enroll' ? 'bg-[var(--info-soft)] text-[var(--info)]' : a.type === 'complete' ? 'bg-[var(--success-soft)] text-[var(--success)]' : 'bg-[var(--brand)]/10 text-[var(--brand)]'}`}>
                        {activityIcon[a.type]}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm leading-snug">{a.text}</div>
                        <div className="text-xs text-[var(--muted-foreground)]">{a.sub} · {timeAgo(new Date(a.at).toISOString())}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </>
  )
}

export default function TeachDashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-screen grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <TeachShell active="dashboard"><DashboardInner /></TeachShell>
    </Suspense>
  )
}
