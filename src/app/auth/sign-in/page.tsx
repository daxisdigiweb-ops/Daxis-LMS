'use client'

import { useRef, useState, Suspense } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { getRedirectPath } from '@/lib/auth/redirectForUser'

function SignInInner() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [resetMsg, setResetMsg] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [sendingReset, setSendingReset] = useState(false)
  const [resetError, setResetError] = useState('')
  const emailRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const searchParams = useSearchParams()
  const asParam = searchParams.get('as') || ''
  const nextParam = searchParams.get('next') || ''

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setResetMsg('')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) setError(error.message)
    else {
      const userId = data.user?.id
      if (userId) {
        await supabase.from('profiles').upsert({ id: userId, email })
        // Safe internal redirect only (must start with a single "/")
        if (nextParam && /^\/(?!\/)/.test(nextParam)) {
          router.push(nextParam)
        } else {
          const path = await getRedirectPath(userId, asParam || null)
          router.push(path)
        }
      }
    }
  }

  const handleForgot = async () => {
    setError('')
    setResetMsg('')
    setResetError('')
    // A browser can autofill the box without telling React, so read the box itself.
    const address = (emailRef.current?.value || email).trim()
    if (!address) {
      setResetError('Type your email in the box above, then click here again.')
      emailRef.current?.focus()
      return
    }
    setSendingReset(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(address, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      })
      if (error) setResetError(error.message)
      else setResetMsg('If this email has an account, we\'ve sent a reset link. Open it on this device, in this browser.')
    } catch {
      setResetError('Could not send the reset link. Please try again.')
    } finally {
      setSendingReset(false)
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
          <h2 className="text-2xl font-semibold mb-1">
            {asParam==='admin' ? 'Sign in as Institute admin' : asParam==='teacher' ? 'Sign in as Teacher' : asParam==='student' ? 'Sign in as Student' : 'Welcome back'}
          </h2>
          <p className="text-sm text-[var(--muted)] mb-6">
            {asParam==='admin' ? 'Manage courses, students, fees and settings.' : asParam==='teacher' ? 'Take live classes, create tests and track your batches.' : asParam==='student' ? 'Watch lessons, join live classes and take tests.' : 'Sign in to your workspace'}
          </p>
          {asParam && (
            <div className="text-xs text-[var(--muted)] mb-4">
              Not a {asParam}?{' '}
              <a className="text-[var(--brand)] underline" href={`/auth/sign-in?as=${asParam==='student'?'admin':asParam==='admin'?'teacher':'student'}`}>Switch</a>
            </div>
          )}
          {error && <div className="mb-4 text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded p-2">{error}</div>}
          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label htmlFor="email" className="text-xs text-[var(--muted)]">Email</label>
              <input className="w-full border border-[var(--border)] rounded-[12px] h-11 px-3 mt-1 focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30" id="email" ref={emailRef} autoComplete="email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="password" className="text-xs text-[var(--muted)]">Password</label>
              <div className="relative">
                <input className="w-full border border-[var(--border)] rounded-[12px] h-11 px-3 mt-1 pr-10 focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30" id="password" autoComplete="current-password" type={showPass ? 'text' : 'password'} value={password} onChange={e=>setPassword(e.target.value)} required />
                <button type="button" aria-label={showPass ? 'Hide password' : 'Show password'} onClick={()=>setShowPass(s=>!s)} className="absolute right-2 top-1/2 -translate-y-1/2">{showPass ? <EyeOff className="w-4 h-4"/> : <Eye className="w-4 h-4"/>}</button>
              </div>
              <button type="button" onClick={handleForgot} disabled={sendingReset} className="text-sm font-medium text-[var(--brand)] underline underline-offset-4 hover:no-underline py-2 disabled:opacity-60">{sendingReset ? 'Sending reset link…' : 'Forgot password?'}</button>
              <div role="status">
                {resetError && <p className="text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded p-2">{resetError}</p>}
                {resetMsg && <p className="text-sm text-[var(--success)] bg-[var(--success-bg)] border border-[var(--success)]/20 rounded p-2">{resetMsg}</p>}
              </div>
            </div>
            <button disabled={loading} className="w-full bg-[var(--brand)] text-white rounded-lg h-11 font-medium disabled:opacity-60 flex items-center justify-center gap-2">
              {loading && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="min-h-screen grid place-items-center">Loading…</div>}>
      <SignInInner />
    </Suspense>
  )
}