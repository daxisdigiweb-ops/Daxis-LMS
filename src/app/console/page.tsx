'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { StatCard } from '@/components/shared/StatCard'

export default function ConsolePage() {
  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Active Learners" value="1,234" />
        <StatCard label="Courses" value="42" />
        <StatCard label="Revenue MoM" value="₹2.4L" />
      </div>
    </ConsoleShell>
  )
}