'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useAuth } from '@/lib/auth/AuthProvider'
import { supabase } from '@/lib/supabase/client'
import { useEffect, useState } from 'react'

const nav = [
  { href:'/console', label:'Dashboard' },
  { href:'/console/courses', label:'Courses' },
  { href:'/console/learners', label:'Students' },
  { href:'/console/batches', label:'Batches' },
  { href:'/console/live-classes', label:'Live classes' },
  { href:'/console/consultations', label:'Consultations' },
  { href:'/console/question-bank', label:'Tests' },
  { href:'/console/billing', label:'Fees & payments' },
  { href:'/console/support', label:'Support' },
  { href:'/console/reports', label:'Reports' },
  { href:'/console/settings', label:'Settings' },
]

export function ConsoleShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { currentTenant, tenants, setCurrentTenantId } = useTenant()
  const { user, profile } = useAuth()
  const [role, setRole] = useState<string>('')

  useEffect(() => {
    const fetchRole = async () => {
      if (!user || !currentTenant) { setRole(''); return }
      const { data } = await supabase.from('memberships').select('role').eq('user_id', user.id).eq('tenant_id', currentTenant.id).single()
      setRole(data?.role || '')
    }
    fetchRole()
  }, [user, currentTenant])

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] font-sans">
      <div className="flex">
        <aside className="hidden md:flex w-[280px] flex-col bg-[#1A1F2E] text-white min-h-screen p-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-[var(--brand)] grid place-items-center text-xs font-bold">D</div>
            <div className="text-sm font-semibold">D-Axis LMS</div>
          </div>
          <div className="bg-[#242946] rounded-xl p-3 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[var(--brand)] grid place-items-center text-xs font-bold">R</div>
              <div className="flex-1 min-w-0">
                <div className="text-sm truncate">{currentTenant?.name || 'Institute'}</div>
                <div className="text-[11px] opacity-70 truncate">{currentTenant?.slug || 'institute.daxis.in'}</div>
              </div>
              <span className="text-[10px]">▼</span>
            </div>
          </div>
          <nav className="space-y-1 flex-1">
            {nav.map(item => {
              const active = pathname === item.href
              return (
                <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm ${active ? 'bg-[#2A3042] text-white' : 'text-white/80 hover:bg-white/5'}`}>
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </nav>
          <div className="mt-auto pt-4 border-t border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[var(--brand)] grid place-items-center text-xs font-bold">{profile?.full_name?.[0] || user?.email?.[0] || 'U'}</div>
              <div className="text-xs">
                <div className="font-medium">{profile?.full_name || user?.email || 'User'}</div>
                <div className="opacity-70">{role || 'Member'}</div>
              </div>
            </div>
          </div>
        </aside>

        <div className="flex-1">
          <header className="sticky top-0 z-10 bg-[var(--background)] border-b">
            <div className="flex items-center gap-4 px-4 py-3">
              <div className="md:hidden">☰</div>
              <div className="hidden md:block text-sm font-semibold">{nav.find(n=>n.href===pathname)?.label || 'Dashboard'}</div>
              <div className="flex-1"></div>
              <button className="px-3 py-1.5 text-xs rounded-lg border">View site</button>
              <button className="p-2">🔔</button>
            </div>
          </header>
          <main className="p-4 md:p-6">{children}</main>
        </div>
      </div>
    </div>
  )
}
