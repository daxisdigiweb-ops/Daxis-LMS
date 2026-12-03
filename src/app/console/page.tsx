'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { supabase } from '@/lib/supabase/client'
import { useEffect, useState, useRef } from 'react'
import { StatCard } from '@/components/shared/StatCard'
import { dashboardEntrance } from '@/lib/motion'
import { Users, BookOpen, GraduationCap, LifeBuoy, MessageCircleQuestion } from 'lucide-react'
import Link from 'next/link'

export default function ConsolePage() {
  const { profile } = useAuth()
  const { currentTenant } = useTenant()
  const [stats, setStats] = useState({ students:0, courses:0, enrollmentsMonth:0, tickets:0, openDoubts:0 })
  const [upcoming, setUpcoming] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(()=>{
    const load = async () => {
      if (!currentTenant?.id) { setLoading(false); return }
      const tenantId = currentTenant.id
      const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(),1).toISOString()
      const [mRes, cRes, eRes, tRes, dRes] = await Promise.all([
        supabase.from('memberships').select('id', { count:'exact', head:false }).eq('tenant_id', tenantId).eq('role','student').eq('is_active', true),
        supabase.from('courses').select('id', { count:'exact', head:false }).eq('tenant_id', tenantId),
        supabase.from('enrollments').select('id', { count:'exact', head:false }).eq('tenant_id', tenantId).gte('started_at', monthStart),
        supabase.from('support_tickets').select('id', { count:'exact', head:false }).eq('tenant_id', tenantId).neq('status','resolved').neq('status','closed'),
        supabase.from('doubts').select('id', { count:'exact', head:true }).eq('tenant_id', tenantId).eq('status','open')
      ])
      setStats({
        students: mRes.count || 0,
        courses: cRes.count || 0,
        enrollmentsMonth: eRes.count || 0,
        tickets: tRes.count || 0,
        openDoubts: dRes.count || 0
      })
      const now = new Date()
      const in7 = new Date(); in7.setDate(now.getDate()+7)
      const { data: live } = await supabase.from('live_sessions').select('title,starts_at').eq('tenant_id', tenantId).gte('starts_at', now.toISOString()).lte('starts_at', in7.toISOString()).order('starts_at',{ascending:true}).limit(10)
      const { data: book } = await supabase.from('bookings').select('starts_at, session_types!inner(title)').eq('tenant_id', tenantId).eq('status','confirmed').gte('starts_at', now.toISOString()).lte('starts_at', in7.toISOString()).order('starts_at',{ascending:true}).limit(10)
      const liveItems = (live||[] as any[]).map(l=>({ title:l.title, starts_at:l.starts_at, type:'Live class' }))
      const bookItems = (book||[] as any[]).map(b=>({ title:b.session_types?.title || 'Consultation', starts_at:b.starts_at, type:'Consultation' }))
      const merged = [...liveItems,...bookItems].sort((a,b)=> new Date(a.starts_at).getTime()-new Date(b.starts_at).getTime())
      setUpcoming(merged)
      setLoading(false)
    }
    load()
  }, [currentTenant?.id])

  const firstName = profile?.full_name?.split(' ')[0] || profile?.full_name || 'User'
  const hour = new Date().getHours()
  const greet = hour <12 ? 'Good morning' : hour <18 ? 'Good afternoon' : 'Good evening'
  const today = new Date().toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' })
  const institute = currentTenant?.name || 'Institute'

  useEffect(()=>{
    if (loading || !currentTenant) return
    dashboardEntrance({
      hero: '.dx-hero',
      heroInner: '.dx-hero > *',
      stats: '.stat-card',
      panels: '.dx-panel',
    })
  },[loading])

  if (!currentTenant) {
    return <ConsoleShell><div className="p-8"><div className="card p-8 text-center"><div className="text-xl font-semibold mb-2">You are not part of any institute yet</div><p className="text-[var(--muted)]">Contact an administrator to get access.</p></div></div></ConsoleShell>
  }

  if (loading) return (
    <ConsoleShell>
      <div className="p-8 space-y-6">
        <div className="skeleton h-28 rounded-[var(--radius)]"/>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {Array.from({length:4}).map((_,i)=><div key={i} className="skeleton h-28 rounded-[var(--radius)]"/>)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 skeleton h-48 rounded-[var(--radius)]"/>
          <div className="skeleton h-48 rounded-[var(--radius)]"/>
        </div>
      </div>
    </ConsoleShell>
  )

  return (
    <ConsoleShell>
      <div className="dx-hero relative overflow-hidden rounded-[var(--radius)] p-6 mb-6" style={{background:'linear-gradient(135deg, color-mix(in srgb, var(--brand) 10%, white), white)'}}>
        <div className="text-[11px] uppercase tracking-wide text-[var(--brand)] mb-1">YOUR WORKSPACE</div>
        <h1 className="text-2xl font-bold">{greet}, {firstName}</h1>
        <p className="text-[var(--muted)] text-sm mt-1">{institute} · {today}</p>
        <Link href="/console/courses" className="dx-lift inline-block mt-4 px-4 py-2 rounded-lg bg-[var(--brand)] text-white text-sm">Create course</Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-6">
        <StatCard label="Active students" value={stats.students} icon={<Users className="w-4 h-4"/>} tone="red" delay={0.15} />
        <StatCard label="Courses" value={stats.courses} icon={<BookOpen className="w-4 h-4"/>} tone="orange" delay={0.23} />
        <StatCard label="Enrolments this month" value={stats.enrollmentsMonth} icon={<GraduationCap className="w-4 h-4"/>} tone="green" delay={0.31} />
        <StatCard label="Open support tickets" value={stats.tickets} icon={<LifeBuoy className="w-4 h-4"/>} tone="blue" delay={0.39} />
        <Link href="/console/doubts" className="dx-lift block">
          <StatCard label="Open doubts" value={stats.openDoubts} icon={<MessageCircleQuestion className="w-4 h-4"/>} tone="red" delay={0.47} />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 card p-4 dx-panel">
          <div className="font-semibold mb-2">Revenue</div>
          <div className="text-sm text-[var(--muted)]">Available after payments are set up</div>
          <div className="text-2xl font-bold mt-2">—</div>
        </div>
        <div className="card p-4 dx-panel">
          <div className="font-semibold mb-3">Coming up</div>
          {upcoming.length===0 ? (
            <div className="text-center py-8">
              <div className="text-[var(--muted)] text-sm">Nothing scheduled in the next 7 days</div>
              <Link href="/console/live" className="dx-lift inline-block mt-3 text-sm text-[var(--brand)]">Schedule a live class</Link>
            </div>
          ) : (
            <div className="space-y-3">
              {upcoming.map(item=>(
                <div key={item.title+item.starts_at} className="flex gap-3">
                  <div className="text-xs">{new Date(item.starts_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
                  <div className="flex-1">
                    <div className="text-sm font-medium">{item.title}</div>
                    <div className="text-[11px] text-[var(--muted)]">{item.type}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ConsoleShell>
  )
}
