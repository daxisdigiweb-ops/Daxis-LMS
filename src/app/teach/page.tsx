'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { supabase } from '@/lib/supabase/client'
import { getRedirectPath } from '@/lib/auth/redirectForUser'

export default function TeachPage(){
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { currentTenant } = useTenant()
  const isSuperAdmin = useSuperAdmin()
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let mounted = true
    const check = async () => {
      if (authLoading) return
      if (!user) { router.replace('/auth/sign-in'); return }
      if (!currentTenant) { setChecking(false); return }
      if (isSuperAdmin) { setChecking(false); return }
      const { data } = await supabase.from('memberships').select('role').eq('user_id', user.id).eq('tenant_id', currentTenant.id).maybeSingle()
      const role = data?.role || ''
      if (['teacher','instructor'].includes(role)) { setChecking(false); return }
      const target = await getRedirectPath(user.id)
      if (mounted) router.replace(target)
    }
    check()
  }, [authLoading, user, currentTenant, isSuperAdmin, router])

  if (authLoading || checking) {
    return <div className="min-h-screen bg-[var(--bg)] grid place-items-center">Loading…</div>
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] p-6">
      <div className="text-[11px] uppercase tracking-wide text-[var(--muted)] mb-1">TEACH</div>
      <h1 className="text-2xl font-bold mb-2">Teacher area</h1>
      <p className="text-[var(--muted)]">Coming soon</p>
    </div>
  )
}