'use client'

import { ReactNode, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { AccountMenu } from '@/components/shared/AccountMenu'
import { BookOpen, Video, MessageCircle, MessageCircleQuestion, Award, User, FileText } from 'lucide-react'

export const learnNav = [
  { key: 'courses', href: '/learn', label: 'My courses', icon: BookOpen },
  { key: 'live', href: '/learn/live', label: 'Live classes', icon: Video },
  { key: 'tests', href: '/learn/test', label: 'Tests', icon: FileText },
  { key: 'consultations', href: '/learn/consultations', label: 'Consultations', icon: MessageCircle },
  { key: 'doubts', href: '/learn/doubt', label: 'My doubts', icon: MessageCircleQuestion },
  { key: 'certificates', href: '/learn/certificates', label: 'Certificates', icon: Award },
  { key: 'profile', href: '/learn/profile', label: 'Profile', icon: User },
]

export function LearnShell({ active, children }: { active: string; children: ReactNode }) {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { currentTenantId } = useTenant()

  useEffect(() => { if (!authLoading && !user) router.replace('/auth/sign-in?as=student') }, [authLoading, user, router])

  useEffect(() => {
    let mounted = true
    const check = async () => {
      if (!user || !currentTenantId || authLoading) return
      const { data } = await supabase.from('memberships').select('is_active').eq('user_id', user.id).eq('tenant_id', currentTenantId).maybeSingle()
      if (mounted && !data?.is_active) router.replace('/no-membership')
    }
    check()
    return () => { mounted = false }
  }, [user, currentTenantId, authLoading, router])

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <div className="flex">
        <aside className="w-64 border-r border-[var(--border)] bg-[var(--surface)] hidden md:flex flex-col p-4 shrink-0">
          <div className="text-sm font-semibold mb-4 px-2">Learn</div>
          <nav className="space-y-1">
            {learnNav.map((n) => {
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
          <AccountMenu variant="light" className="mt-auto pt-4" />
        </aside>
        <main className="flex-1 min-w-0 px-4 md:px-6 lg:px-8 py-6">
          <nav className="md:hidden flex gap-1.5 overflow-x-auto mb-5" aria-label="Menu">
            {learnNav.map((n) => (
              <Link
                key={n.key}
                href={n.href}
                className={`flex-none px-3 py-2 rounded-full text-xs whitespace-nowrap ${n.key === active ? 'bg-[var(--brand)] text-white font-medium' : 'bg-[var(--surface)] border border-[var(--border)]'}`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          {children}
        </main>
      </div>
    </div>
  )
}
