'use client'

import { useEffect, useState } from 'react'
import { Mail } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'

type Status = { resendKey: boolean; fromAddress: boolean; cronSecret: boolean; sent: number; failed: number }

/** Shows super admins whether the email service is ready to send. */
export function EmailStatusCard() {
  const [status, setStatus] = useState<Status | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    ;(async () => {
      const { data } = await supabase.auth.getSession()
      const res = await fetch('/api/admin/email-status', {
        headers: { Authorization: `Bearer ${data.session?.access_token || ''}` },
      })
      const body = await res.json()
      if (!body.ok) throw new Error(body.error)
      setStatus(body)
    })().catch(() => setFailed(true))
  }, [])

  const rows = status && [
    { ok: status.resendKey, name: 'RESEND_API_KEY', use: 'needed to send any email' },
    { ok: status.fromAddress, name: 'EMAIL_FROM_ADDRESS', use: 'the sender address; no-reply@daxislms.com is used if missing' },
    { ok: status.cronSecret, name: 'CRON_SECRET', use: 'needed for the morning class reminders' },
  ]

  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4">
        <Mail className="w-3.5 h-3.5" /> Email service
      </div>
      {failed && <p className="text-sm text-[var(--danger)]">Couldn&apos;t check the email service. Reload to try again.</p>}
      {!failed && !status && <p className="text-sm text-[var(--muted-foreground)]">Checking…</p>}
      {status && rows && (
        <>
          <ul className="space-y-3 text-sm">
            {rows.map((r) => (
              <li key={r.name} className="flex items-start gap-2.5">
                <span className={`mt-1.5 w-2 h-2 rounded-full flex-none ${r.ok ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                <span>
                  <b>{r.name}</b>: {r.ok ? 'added' : 'missing'} <span className="text-[var(--muted-foreground)]">({r.use})</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-[var(--muted-foreground)]">
            Last 7 days: {status.sent} sent, {status.failed} failed.
          </p>
        </>
      )}
    </div>
  )
}
