'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { supabase } from '@/lib/supabase/client'
import { useEffect, useRef, useState } from 'react'
import { slidePill } from '@/lib/motion'
import { gsap } from 'gsap'
import { getRedirectPath } from '@/lib/auth/redirectForUser'
import { AccountMenu } from '@/components/shared/AccountMenu'
import { useOpenDoubtCount } from '@/lib/doubts/useOpenDoubtCount'
import { LayoutDashboard, BookOpen, Users, Calendar, Video, MessageCircle, MessageCircleQuestion, FileText, CreditCard, LifeBuoy, BarChart3, Settings, Menu, Bell, Eye, EyeOff, Package, Plug, MonitorPlay, Award, Sparkles, Receipt, ShieldCheck, CalendarCheck } from 'lucide-react'

const nav: { href: string; label: string; icon: any; badge?: 'doubts' }[] = [
  { href:'/console', label:'Dashboard', icon: LayoutDashboard },
  { href:'/console/courses', label:'Courses', icon: BookOpen },
  { href:'/console/study-material', label:'Study material', icon: BookOpen },
  { href:'/console/attendance', label:'Attendance', icon: CalendarCheck },
  { href:'/console/bundles', label:'Bundles', icon: Package },
  { href:'/console/learners', label:'Students', icon: Users },
  { href:'/console/batches', label:'Batches', icon: Calendar },
  { href:'/console/live', label:'Live classes', icon: Video },
  { href:'/console/video', label:'Video', icon: MonitorPlay },
  { href:'/console/consultations', label:'Consultations', icon: MessageCircle },
  { href:'/console/doubts', label:'Doubts', icon: MessageCircleQuestion, badge: 'doubts' },
  { href:'/console/question-bank', label:'Tests', icon: FileText },
  { href:'/console/certificates', label:'Certificates', icon: Award },
  { href:'/console/fees', label:'Fees & payments', icon: CreditCard },
  { href:'/console/support', label:'Support', icon: LifeBuoy },
  { href:'/console/reports', label:'Reports', icon: BarChart3 },
  { href:'/console/billing', label:'Billing', icon: Receipt },
  { href:'/console/ai', label:'AI', icon: Sparkles },
  { href:'/console/integrations', label:'Integrations', icon: Plug },
  { href:'/console/security', label:'Security', icon: ShieldCheck },
  { href:'/console/settings', label:'Settings', icon: Settings },
]

function findActiveHref(pathname: string) {
  // The test editor and results live under /console/tests but belong to the Tests menu.
  if (pathname.startsWith('/console/tests')) return '/console/question-bank'
  let best = ''
  for (const item of nav) {
    if (pathname === item.href || pathname.startsWith(item.href + '/')) {
      if (item.href.length > best.length) best = item.href
    }
  }
  return best || '/console'
}

export function ConsoleShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { currentTenant } = useTenant()
  const { user, loading } = useAuth()
  const isSuperAdmin = useSuperAdmin()
  const openDoubts = useOpenDoubtCount()
  const [role, setRole] = useState<string>('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const navRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLDivElement>(null)
  const firstLoad = useRef(true)

  useEffect(() => {
    if (!loading && !user) {
      window.location.href = '/auth/sign-in'
    }
  }, [loading, user])

  useEffect(() => {
    const fetchRole = async () => {
      if (!user || !currentTenant) { setRole(''); return }
      const { data } = await supabase.from('memberships').select('role').eq('user_id', user.id).eq('tenant_id', currentTenant.id).maybeSingle()
      setRole(data?.role || '')
    }
    fetchRole()
  }, [user, currentTenant])

  useEffect(() => {
    let mounted = true
    const checkAccess = async () => {
      if (loading) return
      if (!user) return
      if (!currentTenant) return
      if (!isSuperAdmin && role && !['owner','admin','staff'].includes(role)) {
        const target = await getRedirectPath(user.id)
        if (mounted) router.replace(target)
      }
    }
    checkAccess()
    return () => { mounted = false }
  }, [loading, user, currentTenant, role, isSuperAdmin, router])

  useEffect(() => {
    if (loading) return
    const activeHref = findActiveHref(pathname)
    const active = navRef.current?.querySelector<HTMLAnchorElement>(`a[href="${activeHref}"]`)
    if (firstLoad.current) {
      firstLoad.current = false
      if (pillRef.current && active) {
        const { top, height } = active.getBoundingClientRect()
        const parentTop = navRef.current?.getBoundingClientRect().top || 0
        pillRef.current.style.transform = `translateY(${top - parentTop}px)`
        pillRef.current.style.height = `${height}px`
      }
    } else {
      slidePill(pillRef.current, active)
    }
  }, [pathname, loading])

  useEffect(() => {
    const onResize = () => {
      const activeHref = findActiveHref(pathname)
      const active = navRef.current?.querySelector<HTMLAnchorElement>(`a[href="${activeHref}"]`)
      if (pillRef.current && active && !firstLoad.current) {
        const { top, height } = active.getBoundingClientRect()
        const parentTop = navRef.current?.getBoundingClientRect().top || 0
        gsap.set(pillRef.current, { y: top - parentTop, height })
      }
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg)]">
        <div className="flex">
          <aside className="hidden md:block w-[280px] p-4">
            <div className="skeleton h-8 w-32 rounded mb-4" />
            <div className="skeleton h-16 w-full rounded-xl mb-4" />
            {Array.from({length:12}).map((_,i)=><div key={i} className="skeleton h-9 w-full rounded mb-2" />)}
          </aside>
          <div className="flex-1 p-6">
            <div className="skeleton h-12 w-full rounded mb-4" />
            <div className="skeleton h-64 w-full rounded" />
          </div>
        </div>
      </div>
    )
  }

  const activeHref = findActiveHref(pathname)
  const activeLabel = nav.find(n=>n.href===activeHref)?.label || 'Dashboard'

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <div className="flex">
        <aside className="hidden md:flex w-[280px] flex-col bg-[var(--accent)] text-white min-h-screen p-4 isolate">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-[var(--brand)] grid place-items-center text-xs font-bold">D</div>
            <div className="text-sm font-semibold">D-Axis LMS</div>
          </div>
          <div className="bg-[color-mix(in_srgb,var(--surface)_12%,var(--accent))] rounded-xl p-3 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[var(--brand)] grid place-items-center text-xs font-bold">{currentTenant?.name?.[0] || 'R'}</div>
              <div className="flex-1 min-w-0">
                <div className="text-sm truncate">{currentTenant?.name || 'Institute'}</div>
                <div className="text-[11px] opacity-70 truncate">{currentTenant?.slug || 'institute.daxis.in'}</div>
              </div>
            </div>
          </div>
          <nav className="space-y-1 flex-1 relative z-0" ref={navRef}>
            <div ref={pillRef} className="absolute left-0 top-0 h-9 w-[calc(100%-16px)] rounded-lg bg-[color-mix(in_srgb,var(--brand)_28%,var(--accent))] -z-10 pointer-events-none" />
            {nav.map(item => {
              const Icon = item.icon
              const active = activeHref === item.href
              const showBadge = item.badge === 'doubts' && openDoubts > 0
              return (
                <Link key={item.href} href={item.href} className={`relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${active ? 'text-white' : 'text-white/80 hover:bg-white/5'}`}>
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {showBadge && (
                    <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--danger)] text-white text-[10px] font-bold grid place-items-center">
                      {openDoubts > 99 ? '99+' : openDoubts}
                    </span>
                  )}
                </Link>
              )
            })}
          </nav>
          <div className="mt-auto pt-4 border-t border-white/10">
            <AccountMenu variant="dark" subtitle={role || 'Member'} />
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          <header className="sticky top-0 z-10 bg-[var(--surface-glass)] border-b border-[var(--border)] backdrop-blur-[14px]">
            <div className="flex items-center gap-4 px-4 py-3">
              <button className="md:hidden" onClick={()=>setMobileOpen(v=>!v)} aria-label="Menu"><Menu className="w-5 h-5" /></button>
              <div className="hidden md:block text-sm font-semibold">{activeLabel}</div>
              <div className="flex-1" />
              <Link href="/store" className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border)]">View site</Link>
              <button className="p-2"><Bell className="w-4 h-4" /></button>
            </div>
          </header>
          <main className="p-4 md:p-6 lg:px-8">{children}</main>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          <div className="fixed inset-0 bg-black/40 z-40 md:hidden" onClick={()=>setMobileOpen(false)} />
          <aside className="fixed left-0 top-0 h-full w-[280px] bg-[var(--accent)] text-white p-4 z-50 md:hidden overflow-y-auto">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-7 h-7 rounded-lg bg-[var(--brand)] grid place-items-center text-xs font-bold">D</div>
              <div className="text-sm font-semibold">D-Axis LMS</div>
            </div>
            <nav className="space-y-1">
              {nav.map(item => {
                const Icon = item.icon
                const active = activeHref === item.href
                const showBadge = item.badge === 'doubts' && openDoubts > 0
                return (
                  <Link key={item.href} href={item.href} onClick={()=>setMobileOpen(false)} className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm ${active ? 'bg-white/10' : 'text-white/80'}`}>
                    <Icon className="w-4 h-4" /><span>{item.label}</span>
                    {showBadge && (
                      <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--danger)] text-white text-[10px] font-bold grid place-items-center">
                        {openDoubts > 99 ? '99+' : openDoubts}
                      </span>
                    )}
                  </Link>
                )
              })}
            </nav>
          </aside>
        </>
      )}
    </div>
  )
}
