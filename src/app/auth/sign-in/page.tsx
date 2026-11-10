'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'

export default function SignInPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPass, setShowPass] = useState(false)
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

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <div className="hidden md:flex flex-col justify-center p-12" style={{background:'linear-gradient(135deg, color-mix(in srgb, var(--brand) 12%, white), white)'}}>
        <div className="w-10 h-10 rounded-lg bg-[var(--brand)] grid place-items-center text-white font-bold mb-6">D</div>
        <div className="text-[11px] uppercase tracking-wide text-[var(--brand)]">LEARNING, REIMAGINED</div>
        <h1 className="text-3xl font-bold mt-2">Big ideas start with great teaching.</h1>
        <p className="text-[var(--muted)] mt-2">Deliver courses that learners love, with a platform built for institutes.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm card p-8">
          <h2 className="text-2xl font-semibold mb-1">Welcome back</h2>
          <p className="text-sm text-[var(--muted)] mb-6">Sign in to your workspace</p>
          {error && <div className="mb-4 text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded p-2">{error}</div>}
          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label className="text-xs text-[var(--muted)]">Email</label>
              <input className="w-full border rounded-lg p-2.5 mt-1" type="email" value={email} onChange={e=>setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="text-xs text-[var(--muted)]">Password</label>
              <div className="relative">
                <input className="w-full border rounded-lg p-2.5 mt-1 pr-10" type={showPass ? 'text' : 'password'} value={password} onChange={e=>setPassword(e.target.value)} required />
                <button type="button" onClick={()=>setShowPass(s=>!s)} className="absolute right-2 top-1/2 -translate-y-1/2">{showPass ? <EyeOff className="w-4 h-4"/> : <Eye className="w-4 h-4"/>}</button>
              </div>
              <a className="text-xs text-[var(--brand)] mt-1 inline-block">Forgot password?</a>
            </div>
            <button disabled={loading} className="w-full bg-[var(--brand)] text-white rounded-lg p-2.5 font-medium disabled:opacity-60">{loading ? 'Signing in...' : 'Sign in'}</button>
          </form>
          <div className="text-xs text-center text-[var(--muted)] mt-4">New here? <a href="#" className="text-[var(--brand)]">Create an account</a></div>
        </div>
      </div>
    </div>
  )
}
