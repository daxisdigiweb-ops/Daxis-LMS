'use client'

import { useTenant } from './TenantContext'

export function useFlag(flag: string) {
  const { currentTenant } = useTenant()
  return !!currentTenant?.flags?.[flag]
}
