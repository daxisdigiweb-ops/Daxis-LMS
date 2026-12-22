'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { initialUrl, supabase } from '@/lib/supabase/client'
import { getRedirectPath } from '@/lib/auth/redirectForUser'

type Stage = 'checking' | 'form' | 'bad-link' | 'done'

const inputCls =
  'w-full border border-[var(--border)] rounded-[12px] h-11 px-3 mt-1 focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30'

/** Query and hash parameters of an address, merged. */
function paramsOf(href: string): URLSearchParams {
  const url = new URL(href)
  const all = new URLSearchParams(url.search)
  new URLSearchParams(url.hash.replace(/^#/, '')).forEach((value, key) => all.set(key, value))
  return all
}

export default function ResetPasswordPage() {
  const router = useRouter()
  const [stage, setStage] = useState<Stage>('checking')
  const [tokenHash, setTokenHash] = useState('')
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    ;(async () => {
      const link = paramsOf(initialUrl || window.location.href)

      // Link with a token: it is used up on submit, so an email scanner that
      // merely opens the page cannot burn it.
      const hash = link.get('token_hash')
      if (hash) {
        if (active) {
          setTokenHash(hash)
          setStage('form')
        }
        return
      }

      // Link with a code: the auth client has already tried to exchange it.
      // It only counts when that worked, which removes the code from the
      // address bar. Otherwise an existing session of a DIFFERENT account in
      // this browser could be mistaken for the one being reset.
      const { error: initError } = await supabase.auth.initialize()
      const cameFromLink = link.has('code') || link.has('access_token')
      const left = paramsOf(window.location.href)
      const exchanged = cameFromLink && !initError && !left.has('code') && !left.has('access_token')
      const { data } = exchanged ? await supabase.auth.getUser() : { data: { user: null } }
      if (!active) return
      if (data.user) {
        setAccount(data.user.email || '')
        setStage('form')
      } else {
        setStage('bad-link')
      }
    })().catch(() => active && setStage('bad-link'))
    return () => {
      active = false
    }
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 8) return setError('Use at least 8 characters.')
    if (password !== confirm) return setError('The two passwords do not match.')
    setSaving(true)
    try {
      if (tokenHash) {
        const { error: linkError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
        if (linkError) {
          setStage('bad-link')
          return
        }
        setTokenHash('') // used up: a retry below must not verify it again
      }
      const { data, error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) {
        setError(updateError.message)
        return
      }
      setStage('done')
      // Anyone still signed in with the old password is signed out.
      await supabase.auth.signOut({ scope: 'others' }).catch(() => {})
      router.replace(data.user ? await getRedirectPath(data.user.id).catch(() => '/auth/sign-in') : '/auth/sign-in')
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen grid place-items-center p-6">
      <div className="w-full max-w-sm card p-8">
        {stage === 'checking' && <p className="text-sm text-[var(--muted-foreground)]">Checking your link…</p>}

        {stage === 'bad-link' && (
          <>
            <h1 className="text-2xl font-semibold mb-2">This link can&apos;t be used</h1>
            <p className="text-sm text-[var(--muted-foreground)] mb-6">
              It may have expired, been used already, or been opened in a different browser from the one where you asked
              for it. Go to sign in, enter your email and choose &ldquo;Forgot password?&rdquo; to get a new one.
            </p>
            <Link
              href="/auth/sign-in"
              className="w-full h-11 rounded-lg bg-[var(--brand)] text-white font-medium grid place-items-center"
            >
              Go to sign in
            </Link>
          </>
        )}

        {stage === 'done' && (
          <>
            <h1 className="text-2xl font-semibold mb-2">Password changed</h1>
            <p className="text-sm text-[var(--muted-foreground)]">Taking you to your workspace…</p>
          </>
        )}

        {stage === 'form' && (
          <>
            <h1 className="text-2xl font-semibold mb-1">Set a new password</h1>
            <p className="text-sm text-[var(--muted-foreground)] mb-6">
              {account ? `For ${account}. ` : ''}Use at least 8 characters.
            </p>
            {error && (
              <div role="alert" className="mb-4 text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded p-2">
                {error}
              </div>
            )}
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label htmlFor="new-password" className="text-xs text-[var(--muted-foreground)]">New password</label>
                <input id="new-password" className={inputCls} type={show ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <div>
                <label htmlFor="confirm-password" className="text-xs text-[var(--muted-foreground)]">Repeat new password</label>
                <input id="confirm-password" className={inputCls} type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password
              </label>
              <button disabled={saving} className="w-full bg-[var(--brand)] text-white rounded-lg h-11 font-medium disabled:opacity-60">
                {saving ? 'Saving…' : 'Save new password'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
