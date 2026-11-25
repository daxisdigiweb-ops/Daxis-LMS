'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from './AuthProvider'

const RETRY_DELAYS = [300, 700, 1200]

export function useSuperAdmin() {
  const { user } = useAuth()
  const [isSuper, setIsSuper] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    let runSeq = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    const check = async () => {
      if (!user) { setIsSuper(false); setLoading(false); return }
      const seq = ++runSeq
      setLoading(true)
      for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
        const { data } = await supabase.from('super_admins').select('user_id').eq('user_id', user.id).maybeSingle()
        if (!mounted || seq !== runSeq) return
        if (data) { setIsSuper(true); setLoading(false); return }
        if (attempt < RETRY_DELAYS.length) {
          await new Promise<void>(resolve => { timer = setTimeout(resolve, RETRY_DELAYS[attempt]) })
          if (!mounted || seq !== runSeq) return
        }
      }
      setIsSuper(false)
      setLoading(false)
    }

    check()

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') check()
    })

    return () => {
      mounted = false
      if (timer) clearTimeout(timer)
      sub.subscription.unsubscribe()
    }
  }, [user])

  return { isSuper, loading }
}
