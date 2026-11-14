'use client'

import { ReactNode, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { getRedirectPath } from '@/lib/auth/redirectForUser'
import { GraduationCap, LayoutDashboard, BookOpen, Users, Video, BarChart3 } from 'lucide-react'

export const teachNav = [
  { key: 'dashboard', href: '/teach', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'courses', href: '/teach/courses', label: 'Courses', icon: BookOpen },
  { key: 'students', href: '/teach/students', label: 'Students', icon: Users },
  { key: 'live', href: '/teach/live', label: 'Live Classes', icon: Video },
  { key: 'analytics', href: '/teach/analytics', label: 'Analytics', icon: BarChart3 },
]

export function TeachShell({ active, children }: { active: string; children: ReactNode }) {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { currentTenant } = useTenant()
  const { isSuper, loading: superLoading } = useSuperAdmin()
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
      <header className="border-b border-[var(--border)] bg-[var(--surface)] sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center gap-3">
          <GraduationCap className="w-6 h-6 text-[var(--brand)]" />
          <span className="font-semibold truncate">{currentTenant?.name || 'Teaching'} · Teaching</span>
          {user?.email && <span className="ml-auto text-xs text-[var(--muted-foreground)] truncate max-w-[220px] hidden sm:block">{user.email}</span>}
        </div>
        <nav className="md:hidden flex gap-1 overflow-x-auto px-4 pb-2">
          {teachNav.map(n => (
            <Link key={n.key} href={n.href} className={`flex-none px-3 py-1.5 rounded-full text-xs whitespace-nowrap ${n.key === active ? 'bg-[var(--brand)]/10 text-[var(--brand)] font-medium' : 'text-[var(--muted-foreground)]'}`}>{n.label}</Link>
          ))}
        </nav>
      </header>

      <div className="max-w-6xl mx-auto flex">
        <aside className="w-56 border-r border-[var(--border)] hidden md:flex flex-col py-6 pr-2 shrink-0">
          <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)] mb-3 px-3">Teach</div>
          <nav className="space-y-1">
            {teachNav.map(n => {
              const Icon = n.icon
              const isActive = n.key === active
              return (
                <Link
                  key={n.key}
                  href={n.href}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-sm transition ${isActive ? 'bg-[var(--brand)]/10 text-[var(--brand)] font-medium' : 'text-[var(--foreground)] hover:bg-[var(--surface-2)]'}`}
                >
                  <Icon className="w-4 h-4" /> {n.label}
                </Link>
              )
            })}
          </nav>
        </aside>
        <main className="flex-1 min-w-0 p-4 md:p-6">{children}</main>
      </div>
    </div>
  )
}
