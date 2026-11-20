'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { getRedirectPath } from '@/lib/auth/redirectForUser'
import { fadeUp } from '@/lib/motion'
import { CheckCircle2, XCircle, Clock3, ShieldOff, LogIn, UserPlus, ArrowRight, Mail } from 'lucide-react'

type InviteInfo = {
  id: string
  email: string
  role: string
  status: string
  expires_at: string
  tenant_id: string
  tenant_name: string
  tenant_slug: string
  branding: { primary?: string; accent?: string; logo_url?: string } | null
}

function capRole(r: string) {
  return (r || 'member').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

function SkeletonInvite() {
  return (
    <div className="min-h-screen grid place-items-center p-6">
      <div className="card p-8 w-full max-w-md">
        <div className="h-12 w-12 rounded-[12px] bg-[var(--surface-2)] animate-pulse mx-auto mb-4" />
        <div className="h-5 w-56 bg-[var(--surface-2)] rounded animate-pulse mx-auto mb-2" />
        <div className="h-4 w-40 bg-[var(--surface-2)] rounded animate-pulse mx-auto" />
      </div>
    </div>
  )
}

function InviteInner() {
  const params = useParams()
  const router = useRouter()
  const token = (params?.token as string) || ''

  const [invite, setInvite] = useState<InviteInfo | null>(null)
  const [phase, setPhase] = useState<'loading' | 'invalid' | 'revoked' | 'accepted' | 'expired' | 'ready'>('loading')
  const [authState, setAuthState] = useState<'checking' | 'in' | 'out'>('checking')
  const [userEmail, setUserEmail] = useState('')
  const [accepting, setAccepting] = useState(false)
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')

  const load = useCallback(async () => {
    if (!token) { setPhase('invalid'); return }
    const { data, error } = await supabase.rpc('get_invite_by_token', { p_token: token })
    const row = (Array.isArray(data) ? data[0] : data) as InviteInfo | null
    if (error || !row) { setPhase('invalid'); return }
    setInvite(row)
    if (row.status === 'revoked') setPhase('revoked')
    else if (row.status === 'accepted') setPhase('accepted')
    else if (new Date(row.expires_at).getTime() < Date.now()) setPhase('expired')
    else setPhase('ready')
    const { data: { user } } = await supabase.auth.getUser()
    if (user) { setAuthState('in'); setUserEmail(user.email || '') }
    else setAuthState('out')
  }, [token])

  useEffect(() => { load() }, [load])
  useEffect(() => { if (phase !== 'loading') fadeUp('.inv-block', 0.08) }, [phase])

  const doAccept = async () => {
    if (!invite) return
    setAccepting(true)
    const { data, error } = await supabase.rpc('accept_invite', { p_token: token })
    setAccepting(false)
    if (error) {
      const msg = error.message || ''
      if (msg.includes('INVITE_EXPIRED')) setPhase('expired')
      else if (msg.includes('INVITE_REVOKED')) setPhase('revoked')
      else if (msg.includes('INVITE_ALREADY_ACCEPTED')) setPhase('accepted')
      else if (msg.includes('NOT_AUTHENTICATED')) setAuthState('out')
      else toast.error(msg || 'Could not accept the invite.')
      return
    }
    const tenantId = (Array.isArray(data) ? data[0] : data) as string | null
    if (tenantId) toast.success(`Welcome to ${invite.tenant_name}`)
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const path = await getRedirectPath(user.id)
      router.replace(path)
    }
  }

  const doAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthBusy(true)
    setAuthError('')
    if (mode === 'signin') {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) { setAuthError(error.message); setAuthBusy(false); return }
      setAuthState('in')
      setUserEmail(data.user?.email || email)
      setAuthBusy(false)
      toast.success('Signed in — you can accept the invite now')
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password })
      if (error) { setAuthError(error.message); setAuthBusy(false); return }
      if (data.session) {
        await supabase.from('profiles').upsert({ id: data.user!.id, email })
        setAuthState('in')
        setUserEmail(email)
        setAuthBusy(false)
        toast.success('Account created — you can accept the invite now')
      } else {
        setAuthBusy(false)
        setAuthError('Account created! Confirm your email via the link we sent you, then open this invite again.')
      }
    }
  }

  const primary = invite?.branding?.primary || 'var(--brand,#D93C3C)'
  const accent = invite?.branding?.accent || '#1A1F2E'

  if (phase === 'loading') return <SkeletonInvite />

  return (
    <div className="min-h-screen grid place-items-center p-6" style={{ background: 'linear-gradient(160deg, color-mix(in srgb, var(--surface) 88%, transparent), color-mix(in srgb, var(--surface-2) 70%, transparent))' }}>
      <div className="w-full max-w-md">
        <div className="card p-8 inv-block">
          <div className="flex flex-col items-center text-center">
            {invite?.branding?.logo_url
              ? <img src={invite.branding.logo_url} alt="" className="h-12 rounded-[10px] border border-[var(--border)] mb-4" />
              : <div className="w-12 h-12 rounded-[12px] grid place-items-center text-white text-lg font-bold mb-4" style={{ background: primary }}>
                  {(invite?.tenant_name || 'D').slice(0, 1).toUpperCase()}
                </div>}

            {phase === 'ready' && (
              <>
                <h1 className="text-xl font-bold">You&apos;re invited to join {invite!.tenant_name}</h1>
                <p className="text-sm text-[var(--muted-foreground)] mt-1.5">as <span className="font-semibold" style={{ color: primary }}>{capRole(invite!.role)}</span></p>
                <div className="mt-4 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3 text-sm flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[var(--muted-foreground)] flex-none" />
                  <span className="truncate">Invited email: <b>{invite!.email}</b></span>
                </div>
                <div className="mt-2 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--muted-foreground)] flex items-center gap-2">
                  <Clock3 className="w-3.5 h-3.5 flex-none" />
                  Expires {new Date(invite!.expires_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </div>
              </>
            )}
            {phase === 'invalid' && (
              <>
                <XCircle className="w-10 h-10 text-[var(--danger)] mb-3" />
                <h1 className="text-xl font-bold">Invite not found</h1>
                <p className="text-sm text-[var(--muted-foreground)] mt-1.5">This invite link doesn&apos;t exist or was mistyped. Ask the person who shared it to send it again.</p>
              </>
            )}
            {phase === 'expired' && (
              <>
                <Clock3 className="w-10 h-10 text-amber-500 mb-3" />
                <h1 className="text-xl font-bold">This invite has expired</h1>
                <p className="text-sm text-[var(--muted-foreground)] mt-1.5">Invite links are valid for 14 days. Ask {invite?.tenant_name || 'the institute'} to send you a fresh one.</p>
              </>
            )}
            {phase === 'revoked' && (
              <>
                <ShieldOff className="w-10 h-10 text-[var(--muted-foreground)] mb-3" />
                <h1 className="text-xl font-bold">This invite was revoked</h1>
                <p className="text-sm text-[var(--muted-foreground)] mt-1.5">The link is no longer valid. Ask {invite?.tenant_name || 'the institute'} for a new invite.</p>
              </>
            )}
            {phase === 'accepted' && (
              <>
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mb-3" />
                <h1 className="text-xl font-bold">Invite already accepted</h1>
                <p className="text-sm text-[var(--muted-foreground)] mt-1.5">{authState === 'in' ? 'If this was you, head straight to your dashboard.' : `This invite for ${invite?.tenant_name || 'the institute'} has already been used.`}</p>
              </>
            )}
          </div>

          {phase === 'ready' && authState === 'checking' && (
            <div className="h-10 bg-[var(--surface-2)] rounded-[12px] animate-pulse mt-6" />
          )}

          {phase === 'ready' && authState === 'out' && (
            <div className="mt-6">
              <div className="flex rounded-[12px] bg-[var(--surface-2)] p-1 mb-4">
                {(['signin', 'signup'] as const).map(m => (
                  <button key={m} onClick={() => { setMode(m); setAuthError('') }} className={`flex-1 h-8 rounded-[9px] text-xs font-medium transition ${mode === m ? 'bg-[var(--surface)] shadow-sm' : 'text-[var(--muted-foreground)]'}`}>
                    {m === 'signin' ? 'Sign in' : 'Create account'}
                  </button>
                ))}
              </div>
              <form onSubmit={doAuth} className="space-y-3">
                <input className="w-full border border-[var(--border)] rounded-[12px] h-11 px-3 bg-[var(--bg)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder={mode === 'signin' ? 'Email' : 'Your email'} required />
                <input className="w-full border border-[var(--border)] rounded-[12px] h-11 px-3 bg-[var(--bg)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'signin' ? 'Password' : 'Choose a password (6+ characters)'} minLength={6} required />
                {authError && <div className="text-xs text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-[10px] p-2.5">{authError}</div>}
                <button disabled={authBusy} className="w-full h-11 rounded-[12px] text-white text-sm font-medium disabled:opacity-60 flex items-center justify-center gap-2" style={{ background: accent }}>
                  {authBusy && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                  {mode === 'signin' ? <><LogIn className="w-4 h-4" /> Sign in to accept</> : <><UserPlus className="w-4 h-4" /> Create account & accept</>}
                </button>
                <p className="text-[11px] text-[var(--muted-foreground)] text-center">You&apos;ll join {invite!.tenant_name} as {capRole(invite!.role)} right after.</p>
              </form>
            </div>
          )}

          {phase === 'ready' && authState === 'in' && (
            <div className="mt-6">
              <button onClick={doAccept} disabled={accepting} className="w-full h-11 rounded-[12px] text-white text-sm font-medium disabled:opacity-60 flex items-center justify-center gap-2" style={{ background: accent }}>
                {accepting && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                {accepting ? 'Accepting…' : <>Accept invite <ArrowRight className="w-4 h-4" /></>}
              </button>
              <p className="text-[11px] text-[var(--muted-foreground)] text-center mt-2">Signed in as {userEmail || '…'}</p>
            </div>
          )}

          {phase === 'accepted' && authState === 'in' && (
            <button
              onClick={async () => { const { data: { user } } = await supabase.auth.getUser(); if (user) router.replace(await getRedirectPath(user.id)) }}
              className="w-full h-11 rounded-[12px] text-white text-sm font-medium flex items-center justify-center gap-2 mt-6"
              style={{ background: accent }}
            >
              Go to my dashboard <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {phase === 'accepted' && authState !== 'in' && (
            <a href={`/auth/sign-in?next=${encodeURIComponent(`/invite/${token}`)}`} className="w-full h-11 rounded-[12px] text-white text-sm font-medium flex items-center justify-center gap-2 mt-6" style={{ background: accent }}>
              <LogIn className="w-4 h-4" /> Sign in
            </a>
          )}
        </div>

        <p className="text-center text-[11px] text-[var(--muted-foreground)] mt-4">Powered by D-Axis LMS</p>
      </div>
    </div>
  )
}

export default function InvitePage() {
  return (
    <Suspense fallback={<SkeletonInvite />}>
      <InviteInner />
    </Suspense>
  )
}
