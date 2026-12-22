'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { Switch } from '@/components/ui/switch'
import { inputCls, labelCls } from '@/components/admin/bits'

type Toggles = { receipts: boolean; welcome: boolean; class_reminders: boolean; doubt_alerts: boolean }

const ALL_ON: Toggles = { receipts: true, welcome: true, class_reminders: true, doubt_alerts: true }

const ROWS: { key: keyof Toggles; label: string; hint: string }[] = [
  { key: 'welcome', label: 'Welcome email', hint: 'Sent when someone joins your institute.' },
  { key: 'receipts', label: 'Payment receipts', hint: 'Sent to the student after a successful payment.' },
  { key: 'class_reminders', label: 'Class reminders', hint: 'Sent each morning to students with a class that day.' },
  { key: 'doubt_alerts', label: 'Doubt alerts', hint: 'Sent to staff for new doubts, and to students for answers.' },
]

/** Institute admins choose which emails go out, and where replies go. */
export function EmailSettingsCard({ tenantId }: { tenantId: string }) {
  const [toggles, setToggles] = useState<Toggles>(ALL_ON)
  const [contactEmail, setContactEmail] = useState('')
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [saving, setSaving] = useState(false)
  const [emailError, setEmailError] = useState('')

  const load = useCallback(async () => {
    setState('loading')
    const { data, error } = await supabase
      .from('tenant_email_settings')
      .select('receipts, welcome, class_reminders, doubt_alerts, contact_email')
      .eq('tenant_id', tenantId)
      .maybeSingle()
    if (error) return setState('failed')
    // No row yet means every email is on.
    if (data) {
      const { contact_email, ...rest } = data as Toggles & { contact_email: string | null }
      setToggles(rest)
      setContactEmail(contact_email || '')
    }
    setState('ready')
  }, [tenantId])

  useEffect(() => {
    load()
  }, [load])

  const save = async () => {
    const email = contactEmail.trim()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setEmailError('Enter a valid email address.')
    setEmailError('')
    setSaving(true)
    const { error } = await supabase
      .from('tenant_email_settings')
      .upsert({ tenant_id: tenantId, ...toggles, contact_email: email || null }, { onConflict: 'tenant_id' })
    setSaving(false)
    if (error) toast.error('Could not save. Only institute admins and staff can change email settings.')
    else toast.success('Email settings saved')
  }

  return (
    <section className="card p-5 max-w-xl">
      <h2 className="text-lg font-semibold mb-1">Emails</h2>
      <p className="text-sm text-[var(--muted-foreground)] mb-4">Choose which emails your institute sends.</p>

      {state === 'loading' && <div className="h-48 bg-[var(--surface-2)] rounded-[10px] animate-pulse" />}

      {state === 'failed' && (
        <p className="text-sm text-[var(--danger)]">
          Couldn&apos;t load your email settings.{' '}
          <button onClick={load} className="underline">Try again</button>
        </p>
      )}

      {state === 'ready' && (
        <>
          <ul className="divide-y divide-[var(--border)]">
            {ROWS.map((row) => (
              <li key={row.key} className="flex items-center justify-between gap-4 py-3">
                <label htmlFor={`email-${row.key}`} className="min-w-0">
                  <span className="block text-sm font-medium">{row.label}</span>
                  <span className="block text-xs text-[var(--muted-foreground)]">{row.hint}</span>
                </label>
                <Switch
                  id={`email-${row.key}`}
                  checked={toggles[row.key]}
                  onCheckedChange={(on) => setToggles((t) => ({ ...t, [row.key]: on }))}
                />
              </li>
            ))}
          </ul>
          <div className="mt-3 mb-4">
            <label htmlFor="email-contact" className={labelCls}>Replies go to</label>
            <input
              id="email-contact"
              className={inputCls}
              type="email"
              value={contactEmail}
              onChange={(e) => {
                setContactEmail(e.target.value)
                setEmailError('')
              }}
              placeholder="office@yourinstitute.com"
            />
            {emailError && <p className="text-xs text-[var(--danger)] mt-1">{emailError}</p>}
          </div>
          <button onClick={save} disabled={saving} className="h-10 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60">
            {saving ? 'Saving…' : 'Save email settings'}
          </button>
        </>
      )}
    </section>
  )
}
