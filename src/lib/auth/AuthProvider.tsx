'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import type { Session, User } from '@supabase/supabase-js'

type Profile = { id: string; email?: string; full_name?: string }

type AuthContextType = {
  user: User | null
  session: Session | null
  profile: Profile | null
  loading: boolean
}

const AuthContext = createContext<AuthContextType>({ user: null, session: null, profile: null, loading: true })

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchProfile = async (uid: string) => {
      const { data } = await supabase.from('profiles').select('*').eq('id', uid).single()
      setProfile(data ?? null)
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session)
      const u = session?.user ?? null
      setUser(u)
      if (u) await fetchProfile(u.id)
      else setProfile(null)
      setLoading(false)
    })
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session)
      const u = session?.user ?? null
      setUser(u)
      if (u) await fetchProfile(u.id)
      else setProfile(null)
      setLoading(false)
    })
    return () => subscription.unsubscribe()
  }, [])

  return (
    <AuthContext.Provider value={{ user, session, profile, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
