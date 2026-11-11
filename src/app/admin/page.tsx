'use client'

import { useEffect, useRef, useState, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { StatCard } from '@/components/shared/StatCard'
import { slidePill } from '@/lib/motion'
import { Building2, CreditCard, Settings, Menu } from 'lucide-react'

const nav = [
  { href:'/admin', label:'Institutes' },
  { href:'#', label:'Plans', disabled:true },
  { href:'#', label:'Settings', disabled:true },
]

function SkeletonAdmin() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <div className="flex">
        <div className="w-64 border-r border-[var(--border)] bg-[var(--surface)] h-screen p-4">
          <div className="h-6 w-24 bg-[var(--surface-2)] rounded animate-pulse mb-6"/>
          <div className="space-y-3">
            {[...Array(3)].map((_,i)=><div key={i} className="h-10 bg-[var(--surface-2)] rounded animate-pulse"/>)}
          </div>
        </div>
        <div className="flex-1 p-6 space-y-6">
          <div className="h-8 w-48 bg-[var(--surface-2)] rounded animate-pulse"/>
          <div className="grid grid-cols-4 gap-4">
            {[...Array(4)].map((_,i)=><div key={i} className="h-28 bg-[var(--surface-2)] rounded-[16px] animate-pulse"/>)}
          </div>
          <div className="h-96 bg-[var(--surface-2)] rounded-[16px] animate-pulse"/>
        </div>
      </div>
    </div>
  )
}

export default function AdminPage() {
  return (
    <Suspense fallback={<SkeletonAdmin/>}>
      <AdminInner/>
    </Suspense>
  )
}

function AdminInner() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { isSuper, loading: superLoading } = useSuperAdmin()
  const [tenants, setTenants] = useState<any[]>([])
  const [stats, setStats] = useState({ institutes:0, active:0, plans:0, students:0 })
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [loading, setLoading] = useState(true)

  const navRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLDivElement>(null)

  useEffect(()=>{
    if (!authLoading && !user) { router.replace('/auth/sign-in'); return }
    if (!superLoading && !isSuper) { router.replace('/console'); return }
  }, [authLoading, user, superLoading, isSuper, router])

  useEffect(()=>{
    if (!isSuper) return
    const fetchData = async () => {
      setLoading(true)
      const [{ count: inst }, { count: active }, { count: plans }, { count: students }] = await Promise.all([
        supabase.from('tenants').select('*', { count:'exact', head:true }),
        supabase.from('tenants').select('*', { count:'exact', head:true }).eq('status','active'),
        supabase.from('plans').select('*', { count:'exact', head:true }),
        supabase.from('memberships').select('*', { count:'exact', head:true }).eq('role','student').eq('is_active', true)
      ])
      setStats({ institutes: inst||0, active: active||0, plans: plans||0, students: students||0 })
      const { data } = await supabase.from('tenants').select('*').order('created_at', { ascending:false })
      setTenants(data||[])
      setLoading(false)
    }
    fetchData()
  }, [isSuper])

  useEffect(()=>{
    const active = navRef.current?.querySelector('a[href="/admin"]') as HTMLElement | null
    if (pillRef.current && active) slidePill(pillRef.current, active)
  }, [])

  if (authLoading || superLoading || loading) return <SkeletonAdmin/>

  const filtered = tenants.filter(t=>{
    const matchesSearch = !search || t.name.toLowerCase().includes(search.toLowerCase()) || t.slug.toLowerCase().includes(search.toLowerCase())
    const matchesStatus = statusFilter==='all' || t.status===statusFilter
    return matchesSearch && matchesStatus
  })

  const statusBadge = (status:string) => {
    const map:any = {
      active:'bg-[var(--success-soft)] text-[var(--success)]',
      trial:'bg-[var(--info-soft)] text-[var(--info)]',
      suspended:'bg-[var(--warning-soft)] text-[var(--warning)]',
      past_due:'bg-[var(--warning-soft)] text-[var(--warning)]',
      cancelled:'bg-[var(--muted)] text-[var(--foreground)]'
    }
    return map[status] || 'bg-[var(--surface-2)] text-[var(--muted)]'
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <div className="flex">
        <aside className="w-64 border-r border-[var(--border)] bg-[var(--surface)] hidden md:flex flex-col p-4">
          <div className="text-sm font-semibold mb-4">Super Admin</div>
          <div ref={navRef} className="relative">
            <div ref={pillRef} className="absolute left-0 top-0 h-10 bg-[var(--surface-2)] rounded-[12px] transition-all duration-300"/>
            {nav.map(n=>(
              <a key={n.label} href={n.href} className={`flex items-center gap-2 px-3 py-2 rounded-[12px] text-sm ${n.disabled?'opacity-50 pointer-events-none':''}`}>{n.label}</a>
            ))}
          </div>
        </aside>
        <main className="flex-1 p-6">
          <div className="text-[11px] uppercase tracking-wide text-[var(--muted)] mb-1">PLATFORM</div>
          <h1 className="text-2xl font-bold mb-1">Super admin</h1>
          <p className="text-[var(--muted)] text-sm mb-6">A clear view of the institutes on your platform.</p>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <StatCard label="Institutes" value={stats.institutes} />
            <StatCard label="Active institutes" value={stats.active} />
            <StatCard label="Plans" value={stats.plans} />
            <StatCard label="Total students" value={stats.students} />
          </div>

          <div className="card p-4">
            <div className="flex gap-3 mb-4">
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search institutes..." className="flex-1 h-11 border border-[var(--border)] rounded-[12px] px-3 bg-[var(--surface)]"/>
              <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} className="h-11 border border-[var(--border)] rounded-[12px] px-3 bg-[var(--surface)]">
                <option value="all">All status</option>
                <option value="active">active</option>
                <option value="trial">trial</option>
                <option value="suspended">suspended</option>
                <option value="past_due">past_due</option>
                <option value="cancelled">cancelled</option>
              </select>
            </div>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="text-[var(--muted)]">
                  <tr><th className="text-left p-2">Name</th><th className="text-left p-2">Slug</th><th className="text-left p-2">Pack</th><th className="text-left p-2">Plan</th><th className="text-left p-2">Status</th><th className="text-left p-2">Created</th></tr>
                </thead>
                <tbody>
                  {filtered.map(t=>(
                    <tr key={t.id} className="border-t border-[var(--border)]">
                      <td className="p-2">{t.name}</td>
                      <td className="p-2">{t.slug}</td>
                      <td className="p-2">{t.pack||'-'}</td>
                      <td className="p-2">{t.plan_id||'-'}</td>
                      <td className="p-2"><span className={`text-xs px-2 py-1 rounded-full ${statusBadge(t.status)}`}>{t.status}</span></td>
                      <td className="p-2">{new Date(t.created_at).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length===0 && <div className="p-8 text-center text-[var(--muted)]">No institutes found.</div>}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
