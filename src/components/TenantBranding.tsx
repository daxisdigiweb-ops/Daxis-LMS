'use client'

import { useTenant } from '@/lib/tenant/TenantContext'
import { useEffect } from 'react'

export function TenantBranding() {
  const { currentTenant } = useTenant()
  useEffect(() => {
    if (!currentTenant?.branding) return
    const b = currentTenant.branding as any
    const root = document.documentElement
    if (b.primary) root.style.setProperty('--brand', b.primary)
    if (b.accent) root.style.setProperty('--accent', b.accent)
  }, [currentTenant])
  return null
}
