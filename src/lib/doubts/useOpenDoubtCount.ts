'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import { useTenant } from '@/lib/tenant/TenantContext'

/**
 * Open-doubt count for the sidebar badge. Row level security narrows the
 * result automatically: an admin sees their institute, a teacher only the
 * doubts for the courses/batches they are assigned to.
 */
export function useOpenDoubtCount() {
  const { currentTenantId } = useTenant()
  const pathname = usePathname()
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!currentTenantId) {
      setCount(0)
      return
    }
    let cancelled = false

    const load = async () => {
      const { count: c } = await supabase
        .from('doubts')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', currentTenantId)
        .eq('status', 'open')
      if (!cancelled) setCount(c || 0)
    }

    load()
    const timer = setInterval(load, 60_000)

    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [currentTenantId, pathname])

  return count
}
