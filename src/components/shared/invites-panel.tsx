'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { RoleBadge, ConfirmButton, fmtDate, inputCls, labelCls } from '@/components/admin/bits'
import { fadeUp } from '@/lib/motion'
import { UserPlus, Copy, ExternalLink, Info, Link2 } from 'lucide-react'

export type InviteRow = {
  id: string
  email: string
  role: string
  status: string
  token: string
  created_at: string
  expires_at: string
  accepted_at: string | null
}

export function inviteUrlFor(token: string) {
  return `${window.location.origin}/invite/${token}`
}

export async function copyInviteLink(token: string) {
  const url = inviteUrlFor(token)
  try {
    await navigator.clipboard.writeText(url)
    toast.success('Invite link copied')
  } catch {
    toast.error('Could not auto-copy — copy the link shown in the list', { duration: 6000 })
  }
}

const statusStyles: Record<string, string> = {
  pending: 'text-amber-700 bg-amber-50 border-amber-200',
  accepted: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  revoked: 'text-[var(--muted-foreground)] bg-[var(--surface-2)] border-[var(--border)]',
}

export function InvitesPanel({ tenantId, roles, title = 'Invites' }: {
  tenantId: string
  roles: string[]
  title?: string
}) {
  const [invites, setInvites] = useState<InviteRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState(roles[0] || 'student')
  const [creating, setCreating] = useState(false)
  const [emailError, setEmailError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    const { data, error } = await supabase
      .from('invites')
      .select('id, email, role, status, token, created_at, expires_at, accepted_at')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
    if (error) { setLoadError(error.message); setInvites([]) }
    else {
      const rows = (data || []) as InviteRow[]
      const order: Record<string, number> = { pending: 0, accepted: 1, revoked: 2 }
      rows.sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3) || b.created_at.localeCompare(a.created_at))
      setInvites(rows)
    }
    setLoading(false)
  }, [tenantId])

  useEffect(() => { if (tenantId) load() }, [tenantId, load])
  useEffect(() => { if (!loading && invites.length) fadeUp('.inv-row', 0.04) }, [loading, invites.length])

  useEffect(() => {
    if (open) { setEmail(''); setEmailError(''); setRole(roles[0] || 'student') }
  }, [open, roles])

  const createInvite = async () => {
    const clean = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { setEmailError('Enter a valid email address.'); return }
    setCreating(true)
    setEmailError('')
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('invites').insert({
      tenant_id: tenantId,
      email: clean,
      role,
      invited_by: user?.id || null,
    })
    setCreating(false)
    if (error) { toast.error(error.message); return }
    toast.success('Invite created — the link is in the list, ready to share')
    setOpen(false)
    load()
  }

  const revoke = async (inv: InviteRow) => {
    const { error } = await supabase.from('invites').update({ status: 'revoked' }).eq('id', inv.id)
    if (error) { toast.error(error.message); return }
    toast.success(`Invite for ${inv.email} revoked`)
    load()
  }

  const isExpired = (inv: InviteRow) => inv.status === 'pending' && new Date(inv.expires_at).getTime() < Date.now()

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)]">
          <Link2 className="w-3.5 h-3.5" /> {title}
          {!loading && <span className="normal-case tracking-normal">· {invites.filter(i => i.status === 'pending').length} pending</span>}
        </div>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 h-9 px-3.5 rounded-[10px] bg-[var(--brand)] text-white text-xs font-medium hover:opacity-90 transition">
          <UserPlus className="w-3.5 h-3.5" /> Invite someone
        </button>
      </div>

      <div className="flex items-start gap-2 text-xs text-[var(--muted-foreground)] bg-[var(--info-soft)] border border-[var(--info)]/20 rounded-[10px] p-2.5 mb-4">
        <Info className="w-3.5 h-3.5 flex-none mt-0.5 text-[var(--info)]" />
        <span>No email service is wired yet — copy the invite link and share it directly (WhatsApp, chat, SMS). Email delivery can be added later. Links expire after 14 days.</span>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => <div key={i} className="h-12 bg-[var(--surface-2)] rounded-[10px] animate-pulse" />)}
        </div>
      ) : loadError ? (
        <p className="text-sm text-[var(--danger)] py-3">Couldn&apos;t load invites: {loadError}</p>
      ) : invites.length === 0 ? (
        <p className="text-sm text-[var(--muted-foreground)] py-4 text-center">No invites yet. Invite an owner, teacher or student with the button above.</p>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {invites.map(inv => (
            <li key={inv.id} className="inv-row flex items-center gap-3 py-2.5 flex-wrap">
              <div className="w-8 h-8 rounded-full grid place-items-center text-xs font-semibold flex-none bg-[var(--surface-2)] text-[var(--muted-foreground)]">
                {inv.email.slice(0, 1).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{inv.email}</div>
                <div className="text-xs text-[var(--muted-foreground)]">
                  {inv.status === 'pending' && <>sent {fmtDate(inv.created_at)} · expires {fmtDate(inv.expires_at)}</>}
                  {inv.status === 'accepted' && <>accepted {inv.accepted_at ? fmtDate(inv.accepted_at) : ''}</>}
                  {inv.status === 'revoked' && <>revoked</>}
                  {isExpired(inv) && <span className="text-amber-700"> · expired</span>}
                </div>
              </div>
              <RoleBadge role={inv.role} />
              <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 border ${statusStyles[inv.status] || statusStyles.revoked}`}>{inv.status}</span>
              {inv.status === 'pending' && !isExpired(inv) && (
                <div className="flex gap-1 flex-none">
                  <button onClick={() => copyInviteLink(inv.token)} className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[9px] border border-[var(--border)] text-xs hover:bg-[var(--surface-2)] transition">
                    <Copy className="w-3.5 h-3.5" /> Copy link
                  </button>
                  <a href={inviteUrlFor(inv.token)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 h-8 px-2 rounded-[9px] border border-[var(--border)] text-xs hover:bg-[var(--surface-2)] transition" aria-label="Open invite page">
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <ConfirmButton title={`Revoke invite for ${inv.email}?`} description="The link will stop working immediately. You can always send a new one." confirmLabel="Revoke" onConfirm={() => revoke(inv)}>
                    <button className="h-8 px-2.5 rounded-[9px] border border-[var(--border)] text-xs text-[var(--danger)] hover:bg-[var(--danger-bg)] transition">
                      Revoke
                    </button>
                  </ConfirmButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-[16px]">
          <DialogHeader>
            <DialogTitle>Invite someone</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Email *</label>
              <input className={inputCls} type="email" value={email} onChange={e => { setEmail(e.target.value); setEmailError('') }} placeholder="name@example.com" autoFocus />
              {emailError && <p className="text-xs text-[var(--danger)] mt-1">{emailError}</p>}
            </div>
            <div>
              <label className={labelCls}>Role</label>
              <select className={inputCls} value={role} onChange={e => setRole(e.target.value)}>
                {roles.map(r => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
              </select>
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">Creates a shareable invite link valid for 14 days. No email is sent — copy the link after creating.</p>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setOpen(false)} className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">Cancel</button>
              <button onClick={createInvite} disabled={creating} className="h-10 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2">
                {creating && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                {creating ? 'Creating…' : 'Create invite'}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
