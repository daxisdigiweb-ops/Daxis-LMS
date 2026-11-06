'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useTenant } from '@/lib/tenant/TenantContext'
import { supabase } from '@/lib/supabase/client'
import { useEffect, useState } from 'react'

export default function SecurityPage(){
  const { currentTenantId } = useTenant()
  const [logs, setLogs] = useState<any[]>([])

  useEffect(() => {
    if (!currentTenantId) return
    supabase.from('audit_logs').select('*').eq('tenant_id', currentTenantId).order('created_at', { ascending:false }).limit(50).then(({ data }) => setLogs(data ?? []))
  }, [currentTenantId])

  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold mb-6">Security & Audit</h1>
      <div className="border rounded">
        <table className="w-full">
          <thead><tr className="border-b"><th className="p-2 text-left">Time</th><th className="p-2 text-left">User</th><th className="p-2 text-left">Action</th></tr></thead>
          <tbody>
            {logs.map(l => <tr key={l.id} className="border-b"><td className="p-2">{l.created_at}</td><td className="p-2">{l.user_id}</td><td className="p-2">{l.action}</td></tr>)}
          </tbody>
        </table>
      </div>
    </ConsoleShell>
  )
}
