'use client'

import { useTenant } from '@/lib/tenant/TenantContext'

export function TenantPicker() {
  const { tenants, currentTenantId, setCurrentTenantId, loading } = useTenant()
  if (loading || tenants.length <= 1) return null
  return (
    <select
      value={currentTenantId ?? ''}
      onChange={e => setCurrentTenantId(e.target.value)}
      className="border rounded px-2 py-1"
    >
      {tenants.map(t => (
        <option key={t.id} value={t.id}>{t.name}</option>
      ))}
    </select>
  )
}
