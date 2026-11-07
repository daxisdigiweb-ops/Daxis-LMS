'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { supabase } from '@/lib/supabase/client'
import { useEffect, useState } from 'react'

export default function ConsolePage() {
  const { profile } = useAuth()
  const { currentTenant } = useTenant()
  const [stats, setStats] = useState({ students:0, courses:0, enrollmentsMonth:0, tickets:0 })
  const [upcoming, setUpcoming] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(()=>{
    const load = async () => {
      if (!currentTenant?.id) return
      const tenantId = currentTenant.id
      const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(),1).toISOString()
      const [mRes, cRes, eRes, tRes] = await Promise.all([
        supabase.from('memberships').select('id', { count:'exact', head:false }).eq('tenant_id', tenantId).eq('role','student').eq('is_active', true),
        supabase.from('courses').select('id', { count:'exact', head:false }).eq('tenant_id', tenantId),
        supabase.from('enrollments').select('id', { count:'exact', head:false }).eq('tenant_id', tenantId).gte('started_at', monthStart),
        supabase.from('support_tickets').select('id', { count:'exact', head:false }).eq('tenant_id', tenantId).neq('status','resolved').neq('status','closed')
      ])
      setStats({
        students: mRes.count || 0,
        courses: cRes.count || 0,
        enrollmentsMonth: eRes.count || 0,
        tickets: tRes.count || 0
      })

      const now = new Date()
      const in7 = new Date(); in7.setDate(now.getDate()+7)
      const { data: live } = await supabase.from('live_sessions').select('title,starts_at').eq('tenant_id', tenantId).gte('starts_at', now.toISOString()).lte('starts_at', in7.toISOString()).order('starts_at', { ascending:true }).limit(10)
      const { data: book } = await supabase.from('bookings').select('starts_at, session_types!inner(title)').eq('tenant_id', tenantId).eq('status','confirmed').gte('starts_at', now.toISOString()).lte('starts_at', in7.toISOString()).order('starts_at', { ascending:true }).limit(10)
      const liveItems = (live||[] as any[]).map((l:any)=>({ title:l.title, starts_at:l.starts_at, type:'Live class' }))
      const bookItems = (book||[] as any[]).map((b:any)=>({ title:b.session_types?.title || 'Consultation', starts_at:b.starts_at, type:'Consultation' }))
      const merged = [...liveItems, ...bookItems].sort((a,b)=> new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())
      setUpcoming(merged)
      setLoading(false)
    }
    load()
  }, [currentTenant?.id])

  const name = profile?.full_name || 'User'
  const greet = 'Good morning'
  const today = new Date().toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' })
  const institute = currentTenant?.name || 'Institute'

  if (loading) return <ConsoleShell><div className="p-8">Loading...</div></ConsoleShell>

  return (
    <ConsoleShell>
      <div className="flex items-center justify-between mb-6">
        <div><h1 className="text-xl font-semibold">Dashboard</h1></div>
        <div className="flex gap-2">
          <button className="px-3 py-1.5 text-xs rounded-lg border">View reports</button>
          <button className="px-3 py-1.5 text-xs rounded-lg bg-[var(--brand)] text-white">+ Schedule class</button>
        </div>
      </div>

      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-1">{greet}, {name}</h2>
        <p className="text-sm text-[var(--muted)]">Here's what's happening at {institute} today · {today}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        {[
          { label:'Active students', value: stats.students.toLocaleString(), sub:'', icon:'👥' },
          { label:'Courses', value: stats.courses.toLocaleString(), sub:'', icon:'📚' },
          { label:'Revenue this month', value:'—', sub:'Available after payments are set up', icon:'₹' },
          { label:'Fees overdue', value:'—', sub:'Available after payments are set up', icon:'⏰' },
        ].map(c=>(
          <div key={c.label} className="bg-white rounded-xl border p-4">
            <div className="flex items-center gap-2 text-xs text-[var(--muted)] mb-3">
              <span className="w-6 h-6 grid place-items-center rounded-lg bg-[var(--surface-2)]">{c.icon}</span>
              {c.label}
            </div>
            <div className="text-2xl font-bold">{c.value}</div>
            <div className="text-xs text-[var(--muted)] mt-1">{c.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-xl border p-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <div className="font-semibold">Revenue</div>
              <div className="text-xs text-[var(--muted)]">Collections · last 6 months</div>
            </div>
            <button className="text-xs border rounded-lg px-2 py-1">Last 6 months ▼</button>
          </div>
          <div className="h-64 grid place-items-center text-[var(--muted)] text-sm">Revenue line chart</div>
        </div>
        <div className="bg-white rounded-xl border p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="font-semibold">Coming up</div>
              <div className="text-xs text-[var(--muted)]">Live classes & consultations</div>
            </div>
            <button className="text-xs border rounded-lg px-2 py-1">All classes</button>
          </div>
          <div className="space-y-3">
            {upcoming.length===0 ? (
              <div className="text-sm text-[var(--muted)]">Nothing scheduled</div>
            ) : upcoming.map(item=>(
              <div key={item.title+item.starts_at} className="flex gap-3">
                <div className="text-xs bg-red-50 text-red-700 rounded p-2 w-16">{new Date(item.starts_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
                <div className="flex-1">
                  <div className="text-sm font-medium">{item.title}</div>
                </div>
                <span className="text-[10px] px-2 py-1 rounded-full border">{item.type}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ConsoleShell>
  )
}