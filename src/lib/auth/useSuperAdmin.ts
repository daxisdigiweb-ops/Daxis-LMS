'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from './AuthProvider'

export function useSuperAdmin() {
  const { user } = useAuth()
  const [isSuper, setIsSuper] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) { setIsSuper(false); setLoading(false); return }
    supabase.from('super_admins').select('user_id').eq('user_id', user.id).single().then(({ data }) => {
      setIsSuper(!!data)
      setLoading(false)
    })
  }, [user])

  return { isSuper, loading }
}
