'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

export default function SignInPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) setError(error.message)
    else {
      const userId = data.user?.id
      if (userId) {
        await supabase.from('profiles').upsert({ id: userId, email })
      }
      const { data: superRow } = await supabase.from('super_admins').select('user_id').eq('user_id', userId).maybeSingle()
      if (superRow) router.push('/admin')
      else router.push('/console')
    }
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { data, error } = await supabase.auth.signUp({ email, password })
    setLoading(false)
    if (error) setError(error.message)
    else {
      const userId = data.user?.id
      if (userId) {
        await supabase.from('profiles').upsert({ id: userId, email })
      }
      router.push('/')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <form onSubmit={handleSignIn} className="space-y-4 w-80">
        <h1 className="text-2xl font-semibold">Sign In</h1>
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <input className="w-full border p-2 rounded" placeholder="Email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required />
        <input className="w-full border p-2 rounded" placeholder="Password" type="password" value={password} onChange={e=>setPassword(e.target.value)} required />
        <button disabled={loading} className="w-full bg-black text-white p-2 rounded">Sign In</button>
        <button type="button" onClick={handleSignUp} disabled={loading} className="w-full border p-2 rounded">Sign Up</button>
      </form>
    </div>
  )
}
