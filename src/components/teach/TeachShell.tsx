'use client'

import { ReactNode, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { getRedirectPath } from '@/lib/auth/redirectForUser'
import { AccountMenu } from '@/components/shared/AccountMenu'
import { useOpenDoubtCount } from '@/lib/doubts/useOpenDoubtCount'
import { GraduationCap, LayoutDashboard, BookOpen, Users, Video, BarChart3, MessageCircleQuestion, FileText } from 'lucide-react'

export const teachNav: { key: string; href: string; label: string; icon: any; badge?: 'doubts' }[] = [
  { key: 'dashboard', href: '/teach', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'courses', href: '/teach/courses', label: 'Courses', icon: BookOpen },
  { key: 'students', href: '/teach/students', label: 'Students', icon: Users },
  { key: 'doubts', href: '/teach/doubts', label: 'Doubts', icon: MessageCircleQuestion, badge: 'doubts' },
  { key: 'tests', href: '/teach/tests', label: 'Tests', icon: FileText },
  { key: 'live', href: '/teach/live', label: 'Live Classes', icon: Video },
  { key: 'analytics', href: '/teach/analytics', label: 'Analytics', icon: BarChart3 },
]

export function TeachShell({ active, children }: { active: string; children: ReactNode }) {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { currentTenant } = useTenant()
  const { isSuper, loading: superLoading } = useSuperAdmin()
  const openDoubts = useOpenDoubtCount()
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let mounted = true
    const check = async () => {
      if (authLoading || superLoading) return
      if (!user) { router.replace('/auth/sign-in?as=teacher'); return }
      if (!currentTenant || isSuper) { setChecking(false); return }
      const { data } = await supabase.from('memberships').select('role').eq('user_id', user.id).eq('tenant_id', currentTenant.id).maybeSingle()
      const role = data?.role || ''
      if (['teacher', 'instructor'].includes(role)) { setChecking(false); return }
      const target = await getRedirectPath(user.id)
      if (mounted) router.replace(target)
    }
    check()
    return () => { mounted = false }
  }, [authLoading, superLoading, user, currentTenant, isSuper, router])

  if (authLoading || superLoading || checking) {
    return (
      <div className="min-h-screen bg-[var(--bg)] grid place-items-center text-[var(--muted-foreground)]">
        <div className="flex items-center gap-2">
          <span className="w-4 h-4 border-2 border-[var(--border)] border-t-[var(--brand)] rounded-full animate-spin" />
          Loading…
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <div className="flex">
        <aside
          className="w-64 hidden md:flex flex-col shrink-0 sticky top-0 h-screen rounded-[16px] my-4 ml-4 mr-2 overflow-hidden"
          style={{ background: 'var(--accent,#1A1F2E)' }}
        >
          <div className="flex items-center gap-2.5 px-4 py-5">
            <div className="w-9 h-9 rounded-[12px] grid place-items-center text-white flex-none" style={{ background: 'var(--brand,#D93C3C)' }}>
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-white font-semibold text-sm leading-tight">Teach</div>
              <div className="text-white/50 text-xs truncate">{currentTenant?.name || 'Institute'}</div>
            </div>
          </div>
          <nav className="px-3 space-y-1 mt-2">
            {teachNav.map(n => {
              const Icon = n.icon
              const isActive = n.key === active
              const showBadge = n.badge === 'doubts' && openDoubts > 0
              return (
                <Link
                  key={n.key}
                  href={n.href}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] text-sm transition ${isActive ? 'text-white font-medium' : 'text-white/60 hover:text-white hover:bg-white/5'}`}
                  style={isActive ? { background: 'var(--brand,#D93C3C)' } : undefined}
                >
                  <Icon className="w-4 h-4" /> {n.label}
                  {showBadge && (
                    <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--danger)] text-white text-[10px] font-bold grid place-items-center">
                      {openDoubts > 99 ? '99+' : openDoubts}
                    </span>
                  )}
                </Link>
              )
            })}
          </nav>
          <AccountMenu variant="dark" className="mt-auto px-2 pb-3" />
        </aside>

        <main className="flex-1 min-w-0 p-4 md:p-6 lg:px-8">
          <div className="md:hidden flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-[10px] grid place-items-center text-white" style={{ background: 'var(--brand,#D93C3C)' }}>
              <GraduationCap className="w-4 h-4" />
            </div>
            <span className="font-semibold text-sm">Teach</span>
            <span className="text-xs text-[var(--muted-foreground)] truncate">{currentTenant?.name}</span>
          </div>
          <nav className="md:hidden flex gap-1.5 overflow-x-auto mb-4 -mx-1 px-1">
            {teachNav.map(n => {
              const showBadge = n.badge === 'doubts' && openDoubts > 0
              return (
                <Link
                  key={n.key}
                  href={n.href}
                  className={`flex-none px-3 py-1.5 rounded-full text-xs whitespace-nowrap inline-flex items-center gap-1.5 ${n.key === active ? 'text-white font-medium' : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--muted-foreground)]'}`}
                  style={n.key === active ? { background: 'var(--brand,#D93C3C)' } : undefined}
                >
                  {n.label}
                  {showBadge && (
                    <span className="min-w-[16px] h-4 px-1 rounded-full bg-[var(--danger)] text-white text-[9px] font-bold grid place-items-center">
                      {openDoubts > 99 ? '99+' : openDoubts}
                    </span>
                  )}
                </Link>
              )
            })}
          </nav>
          {children}
        </main>
      </div>
    </div>
  )
}
