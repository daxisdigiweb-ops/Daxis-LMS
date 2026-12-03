'use client'

import { Suspense, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { ConsoleShell } from '@/components/ConsoleShell'
import { DoubtThread } from '@/components/doubts/DoubtThread'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'

function ThreadInner() {
  const params = useParams<{ id: string }>()
  const doubtId = params?.id || ''
  const { user } = useAuth()
  const { currentTenant } = useTenant()
  const [canAssign, setCanAssign] = useState(false)

  useEffect(() => {
    if (!user || !currentTenant) return
    let cancelled = false
    ;(async () => {
      const { data } = await supabase
        .from('memberships')
        .select('role')
        .eq('user_id', user.id)
        .eq('tenant_id', currentTenant.id)
        .eq('is_active', true)
        .maybeSingle()
      if (!cancelled) setCanAssign(['owner', 'admin', 'staff'].includes((data as any)?.role || ''))
    })()
    return () => {
      cancelled = true
    }
  }, [user, currentTenant])

  return (
    <ConsoleShell>
      <Link
        href="/console/doubts"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Back to all doubts
      </Link>

      <DoubtThread doubtId={doubtId} scope="admin" isStaff canAssign={canAssign} />
    </ConsoleShell>
  )
}

export default function ConsoleDoubtThreadPage() {
  return (
    <Suspense fallback={<ConsoleShell><div className="skeleton h-64 rounded-[16px]" /></ConsoleShell>}>
      <ThreadInner />
    </Suspense>
  )
}
