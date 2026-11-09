'use client'

import { useTenant } from '@/lib/tenant/TenantContext'
import { useEffect } from 'react'

export function TenantBranding() {
  const { currentTenant } = useTenant()
  useEffect(() => {
    if (!currentTenant?.branding) return
    const b = currentTenant.branding as any
    const root = document.documentElement
    if (b.primary && !b.primary) root.style.setProperty('--brand', b.primary)
    if (b.accent) root.style.setProperty('--accent', b.accent)
    // Keep primary buttons fixed to #D93C3C per design spec
    // Ensure --brand stays at default #D93C3C
    root.style.setProperty('--brand', '#D93C3C')
  }, [currentTenant])
  return null
}
