'use client'

import { useAuth } from '@/lib/auth/AuthProvider'
import { supabase } from '@/lib/supabase/client'
import { useEffect, useState } from 'react'
import { useTenant } from './TenantContext'

export function useRole() {
  const { user } = useAuth()
  const { currentTenantId } = useTenant()
  const [roles, setRoles] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user || !currentTenantId) {
      setRoles([])
      setLoading(false)
      return
    }
    supabase
      .from('memberships')
      .select('role')
      .eq('user_id', user.id)
      .eq('tenant_id', currentTenantId)
      .eq('is_active', true)
      .then(({ data }) => {
        setRoles((data ?? []).map(d => d.role))
        setLoading(false)
      })
  }, [user, currentTenantId])

  const hasRole = (role: string) => roles.includes(role)
  return { roles, loading, hasRole }
}
