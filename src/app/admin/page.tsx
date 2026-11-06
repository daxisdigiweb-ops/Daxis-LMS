'use client'

import { useSuperAdmin } from '@/lib/auth/useSuperAdmin'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'

export default function AdminPage() {
  const { isSuper, loading } = useSuperAdmin()
  const [tenants, setTenants] = useState<any[]>([])

  useEffect(() => {
    if (!isSuper) return
    supabase.from('tenants').select('*').order('created_at', { ascending: false }).then(({ data }) => {
      setTenants(data ?? [])
    })
  }, [isSuper])

  if (loading) return <div className="p-8">Loading...</div>
  if (!isSuper) return <div className="p-8">Access denied. Super admin only.</div>

  return (
    <div className="p-8 space-y-6">
      <h1 className="text-2xl font-bold">Super Admin Console</h1>
      <div>
        <h2 className="text-lg font-semibold mb-2">Tenants</h2>
        <table className="w-full border">
          <thead><tr className="border-b"><th className="p-2 text-left">Name</th><th className="p-2 text-left">Slug</th><th className="p-2 text-left">Tier</th><th className="p-2 text-left">Status</th></tr></thead>
          <tbody>
            {tenants.map(t => (
              <tr key={t.id} className="border-b">
                <td className="p-2">{t.name}</td>
                <td className="p-2">{t.slug}</td>
                <td className="p-2">{t.tier}</td>
                <td className="p-2">{t.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}