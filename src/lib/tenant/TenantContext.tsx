'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'

type Tenant = {
  id: string
  slug: string
  name: string
  branding: any
  flags: any
  pack: string
}

type TenantContextType = {
  tenants: Tenant[]
  currentTenantId: string | null
  setCurrentTenantId: (id: string) => void
  currentTenant: Tenant | null
  loading: boolean
}

const TenantContext = createContext<TenantContextType>({
  tenants: [],
  currentTenantId: null,
  setCurrentTenantId: () => {},
  currentTenant: null,
  loading: true,
})

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [currentTenantId, setCurrentTenantId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) {
      setTenants([])
      setCurrentTenantId(null)
      setLoading(false)
      return
    }
    const fetchTenants = async () => {
      setLoading(true)
      const { data, error } = await supabase
        .from('memberships')
        .select('tenant_id, tenants(id, slug, name, branding, flags, pack)')
        .eq('user_id', user.id)
        .eq('is_active', true)
      if (!error && data) {
        const t = (data as any[]).map(d => d.tenants).filter(Boolean) as Tenant[]
        setTenants(t)
        if (t.length && !currentTenantId) {
          setCurrentTenantId(t[0].id)
        } else if (t.length && !t.find(x => x.id === currentTenantId)) {
          setCurrentTenantId(t[0].id)
        }
      }
      setLoading(false)
    }
    fetchTenants()
  }, [user])

  const currentTenant = tenants.find(t => t.id === currentTenantId) || null

  return (
    <TenantContext.Provider value={{ tenants, currentTenantId, setCurrentTenantId, currentTenant, loading }}>
      {children}
    </TenantContext.Provider>
  )
}

export const useTenant = () => useContext(TenantContext)
