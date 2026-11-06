'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'

const TABLES = [
  'courses',
  'lessons',
  'batches',
  'enrollments',
  'orders',
  'payments',
  'attempts',
  'bookings',
  'support_tickets'
]

export default function IsolationTest() {
  const { user } = useAuth()
  const { currentTenantId } = useTenant()
  const [results, setResults] = useState<Record<string, number>>({})
  const [otherTenantId, setOtherTenantId] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    // pick a different tenant id via RPC? For now manual input
  }, [user])

  const runTest = async () => {
    if (!otherTenantId) return
    const res: Record<string, number> = {}
    for (const table of TABLES) {
      const { count, error } = await supabase
        .from(table as any)
        .select('*', { count: 'exact', head: true })
      res[table] = error ? -1 : count ?? 0
    }
    setResults(res)
  }

  return (
    <div className="p-8 space-y-4">
      <h1 className="text-xl font-semibold">Isolation Test</h1>
      <p>Current tenant: {currentTenantId}</p>
      <input placeholder="Other tenant UUID to test against" value={otherTenantId ?? ''} onChange={e=>setOtherTenantId(e.target.value)} className="border p-2"/>
      <button onClick={runTest} className="border p-2">Run test</button>
      <table className="border">
        <thead><tr><th className="border p-2">Table</th><th className="border p-2">Rows returned</th></tr></thead>
        <tbody>
          {Object.entries(results).map(([t,c])=>(
            <tr key={t}><td className="border p-2">{t}</td><td className="border p-2">{c}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-gray-600">All rows should be 0 for a user who belongs only to the current tenant. Negative means query error / table missing.</p>
    </div>
  )
}
