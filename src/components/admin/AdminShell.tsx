'use client'

import { ReactNode, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { getRedirectPath } from '@/lib/auth/redirectForUser'
import { AccountMenu } from '@/components/shared/AccountMenu'
import { ShieldCheck, LayoutDashboard, Building2, Users, IndianRupee, CreditCard, Layers, Settings } from 'lucide-react'

export const adminNav = [
  { key: 'overview', href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { key: 'institutes', href: '/admin/institutes', label: 'Institutes', icon: Building2 },
  { key: 'members', href: '/admin/members', label: 'Members', icon: Users },
  { key: 'billing', href: '/admin/billing', label: 'Billing', icon: IndianRupee },
  { key: 'subscriptions', href: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { key: 'plans', href: '/admin/plans', label: 'Plans', icon: Layers },
  { key: 'settings', href: '/admin/settings', label: 'Settings', icon: Settings },
]

export function AdminShell({ active, children }: { active: string; children: ReactNode }) {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { isSuper, loading: superLoading } = useSuperAdmin()
  const [checking, setChecking] = useState(true)
  const [denied, setDenied] = useState(false)
  const [targetPath, setTargetPath] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    if (authLoading || superLoading) return
    if (!user) { router.replace('/auth/sign-in'); return }
    if (!isSuper) {
      setDenied(true)
      getRedirectPath(user.id).then(p => setTargetPath(p))
      return
    }
    setChecking(false)
  }, [authLoading, superLoading, user, isSuper, router])

  const switchAccount = async () => {
    setSigningOut(true)
    await supabase.auth.signOut()
    router.replace('/auth/sign-in')
  }

  if (denied) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)] grid place-items-center p-4">
        <div className="card p-8 max-w-sm w-full text-center">
          <div className="w-12 h-12 rounded-[14px] grid place-items-center text-white mx-auto mb-4" style={{ background: 'var(--brand,#D93C3C)' }}>
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold mb-1">Restricted area</h1>
          <p className="text-sm text-[var(--muted-foreground)] mb-6">
            You&apos;re signed in as <span className="font-medium text-[var(--foreground)] break-all">{user?.email}</span> — this area is for D-Axis super admins.
          </p>
          <div className="flex flex-col gap-2">
            <button
              onClick={switchAccount}
              disabled={signingOut}
              className="h-10 px-4 rounded-[12px] text-white text-sm font-medium hover:opacity-90 transition disabled:opacity-60"
              style={{ background: 'var(--accent,#1A1F2E)' }}
            >
              {signingOut ? 'Signing out…' : 'Switch account'}
            </button>
            {targetPath && (
              <Link
                href={targetPath}
                className="h-10 px-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-sm font-medium hover:bg-[var(--surface-2)] transition inline-flex items-center justify-center"
              >
                Go to my dashboard
              </Link>
            )}
          </div>
        </div>
      </div>
    )
  }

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
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-white font-semibold text-sm leading-tight">Control Panel</div>
              <div className="text-white/50 text-xs truncate">D-Axis Platform</div>
            </div>
          </div>
          <nav className="px-3 space-y-1 mt-2">
            {adminNav.map(n => {
              const Icon = n.icon
              const isActive = n.key === active
              return (
                <Link
                  key={n.key}
                  href={n.href}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] text-sm transition ${isActive ? 'text-white font-medium' : 'text-white/60 hover:text-white hover:bg-white/5'}`}
                  style={isActive ? { background: 'var(--brand,#D93C3C)' } : undefined}
                >
                  <Icon className="w-4 h-4" /> {n.label}
                </Link>
              )
            })}
          </nav>
          <AccountMenu variant="dark" className="mt-auto px-2 pb-3" />
        </aside>

        <main className="flex-1 min-w-0 p-4 md:p-6 lg:px-8">
          <div className="md:hidden flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-[10px] grid place-items-center text-white" style={{ background: 'var(--brand,#D93C3C)' }}>
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span className="font-semibold text-sm">Control Panel</span>
          </div>
          <nav className="md:hidden flex gap-1.5 overflow-x-auto mb-4 -mx-1 px-1">
            {adminNav.map(n => (
              <Link
                key={n.key}
                href={n.href}
                className={`flex-none px-3 py-1.5 rounded-full text-xs whitespace-nowrap ${n.key === active ? 'text-white font-medium' : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--muted-foreground)]'}`}
                style={n.key === active ? { background: 'var(--brand,#D93C3C)' } : undefined}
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
