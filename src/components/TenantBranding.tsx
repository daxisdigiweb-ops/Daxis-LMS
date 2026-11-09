'use client'

import { useTenant } from '@/lib/tenant/TenantContext'
import { useEffect } from 'react'

export function TenantBranding() {
  const { currentTenant } = useTenant()
  useEffect(() => {
    const b = (currentTenant?.branding || {}) as any
    const root = document.documentElement
    root.style.setProperty('--brand', b.primary ? b.primary : '#D93C3C')
    root.style.setProperty('--accent', b.accent ? b.accent : '#1A1F2E')
  }, [currentTenant])
  return null
}
