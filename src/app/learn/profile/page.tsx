'use client'

import { Suspense, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { LearnShell } from '@/components/learn/LearnShell'
import { User, Check } from 'lucide-react'

function ProfileInner() {
  const { user } = useAuth()
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [tz, setTz] = useState('Asia/Kolkata')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!user) return
    ;(async () => {
      const { data } = await supabase.from('profiles').select('full_name, phone, timezone, email').eq('id', user.id).maybeSingle()
      setFullName(data?.full_name || '')
      setPhone(data?.phone || '')
      setTz(data?.timezone || 'Asia/Kolkata')
      setEmail(data?.email || user.email || '')
      setLoading(false)
    })()
  }, [user])

  const save = async () => {
    if (!user) return
    setSaving(true); setErr(''); setSaved(false)
    const { error } = await supabase.from('profiles').upsert(
      { id: user.id, full_name: fullName || null, phone: phone || null, timezone: tz, email: email || user.email },
      { onConflict: 'id' }
    )
    if (error) setErr(error.message)
    else { setSaved(true); setTimeout(() => setSaved(false), 2500) }
    setSaving(false)
  }

  const initials = (fullName || email || '?').slice(0, 2).toUpperCase()

  return (
    <>
      <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)] mb-1">ACCOUNT</div>
      <h1 className="text-2xl font-bold mb-6">Profile</h1>

      {loading ? (
        <div className="card p-6 h-64 skeleton rounded-[16px]" />
      ) : (
        <div className="card p-6 max-w-xl">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-full grid place-items-center text-white text-xl font-bold" style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent,#1A1F2E))' }}>{initials}</div>
            <div className="min-w-0">
              <div className="font-semibold truncate">{fullName || 'Your name'}</div>
              <div className="text-sm text-[var(--muted-foreground)] truncate">{email}</div>
            </div>
          </div>

          <div className="space-y-4">
            <Field label="Full name">
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" className="field" />
            </Field>
            <Field label="Email">
              <input value={email} disabled className="field opacity-60 cursor-not-allowed" />
            </Field>
            <Field label="Phone">
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 …" className="field" />
            </Field>
            <Field label="Time zone">
              <input value={tz} onChange={(e) => setTz(e.target.value)} placeholder="Asia/Kolkata" className="field" />
            </Field>
          </div>

          {err && <div className="mt-4 text-sm text-red-600">{err}</div>}

          <div className="mt-6 flex items-center gap-3">
            <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 h-11 px-5 rounded-[12px] bg-[var(--brand)] text-white font-medium hover:opacity-90 disabled:opacity-60">
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            {saved && <span className="inline-flex items-center gap-1 text-sm text-emerald-600"><Check className="w-4 h-4" /> Saved</span>}
          </div>
        </div>
      )}

      <style>{`.field{width:100%;height:44px;border:1px solid var(--border);background:var(--bg);border-radius:12px;padding:0 12px;font-size:14px;outline:none}.field:focus{border-color:var(--brand)}`}</style>
    </>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm text-[var(--muted-foreground)] mb-1 block">{label}</span>
      {children}
    </label>
  )
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="min-h-screen grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <LearnShell active="profile"><ProfileInner /></LearnShell>
    </Suspense>
  )
}
