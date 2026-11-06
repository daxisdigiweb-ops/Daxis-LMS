'use client'
import { ConsoleShell } from '@/components/ConsoleShell'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useTenant } from '@/lib/tenant/TenantContext'
import { StatCard } from '@/components/shared/StatCard'

export default function ReportsPage() {
  const { currentTenantId } = useTenant()
  const [stats, setStats] = useState({ learners:0, courses:0, revenue:0 })

  useEffect(() => {
    if (!currentTenantId) return
    Promise.all([
      supabase.from('courses').select('id', { count:'exact' }).eq('tenant_id', currentTenantId),
    ]).then(([{count}]) => {
      setStats({ learners:0, courses:count ?? 0, revenue:0 })
    })
  }, [currentTenantId])

  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold mb-6">Reports & Notifications</h1>
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Active Learners" value={stats.learners.toString()} />
        <StatCard label="Courses" value={stats.courses.toString()} />
        <StatCard label="Revenue" value="₹0" />
      </div>
      <p className="mt-4 text-[var(--muted)]">Analytics, reports and notification channels per Section 6.11.</p>
    </ConsoleShell>
  )
}
