'use client'

import { useRole } from '@/lib/tenant/useRole'

export function RequireRole({ roles, children, fallback = null }: { roles: string[]; children: React.ReactNode; fallback?: React.ReactNode }) {
  const { roles: userRoles, loading } = useRole()
  if (loading) return null
  const allowed = roles.some(r => userRoles.includes(r))
  if (!allowed) return fallback as any
  return children as any
}
