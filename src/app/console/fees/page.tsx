'use client'
import { ConsoleShell } from '@/components/ConsoleShell'
import { useTenant } from '@/lib/tenant/TenantContext'
import { supabase } from '@/lib/supabase/client'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ConfirmButton } from '@/components/admin/bits'
import { fadeUp } from '@/lib/motion'
import { CreditCard, Copy, KeyRound, Link2, Lock, ShieldCheck, Wallet, ExternalLink } from 'lucide-react'

type Settings = {
  provider: string
  key_id: string
  is_active: boolean
  updated_at: string
}

const PROVIDERS = [
  { id: 'razorpay', label: 'Razorpay', ready: true, hint: 'UPI, cards, netbanking, wallets' },
  { id: 'cashfree', label: 'Cashfree', ready: false, hint: 'Coming next' },
  { id: 'easebuzz', label: 'Easebuzz', ready: false, hint: 'Coming next' },
]

const inputCls = 'w-full border border-[var(--border)] rounded-[12px] h-11 px-3 mt-1.5 bg-[var(--bg)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30 text-sm'
const labelCls = 'text-xs text-[var(--muted-foreground)] block'

function maskKey(keyId: string) {
  if (!keyId) return '—'
  return keyId.length > 14 ? `${keyId.slice(0, 14)}••••••` : keyId
}

function FeesInner() {
  const { currentTenant, currentTenantId } = useTenant()
  const [settings, setSettings] = useState<Settings | null>(null)
  const [role, setRole] = useState('')
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [provider, setProvider] = useState('razorpay')
  const [keyId, setKeyId] = useState('')
  const [keySecret, setKeySecret] = useState('')
  const [webhookSecret, setWebhookSecret] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!currentTenantId) return
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    const [{ data: s }, { data: mem }] = await Promise.all([
      supabase.from('tenant_payment_settings').select('provider, key_id, is_active, updated_at').eq('tenant_id', currentTenantId).maybeSingle(),
      supabase.from('memberships').select('role').eq('user_id', user?.id ?? '').eq('tenant_id', currentTenantId).eq('is_active', true).in('role', ['owner', 'admin', 'staff']).maybeSingle(),
    ])
    setSettings((s as Settings) || null)
    setRole((mem as any)?.role || '')
    setLoading(false)
  }, [currentTenantId])

  useEffect(() => { load() }, [load])
  useEffect(() => { if (!loading) fadeUp('.fee-block', 0.06) }, [loading])

  const canManage = role === 'owner' || role === 'admin'
  const webhookUrl = typeof window !== 'undefined' ? `${window.location.origin}/api/webhooks/payments/razorpay` : '/api/webhooks/payments/razorpay'

  const save = async () => {
    if (!currentTenantId) return
    setSaving(true)
    setError('')
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/api/payments/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
      body: JSON.stringify({ tenantId: currentTenantId, provider, keyId, keySecret, webhookSecret }),
    })
    const json = await res.json()
    setSaving(false)
    if (!res.ok) { setError(json.error || 'Could not save the gateway connection.'); return }
    if (json.warning) toast.warning(json.warning)
    else toast.success('Gateway connected — register the webhook URL in your Razorpay dashboard')
    setEditing(false)
    setKeySecret('')
    setWebhookSecret('')
    load()
  }

  const disconnect = async () => {
    if (!currentTenantId) return
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/api/payments/connect', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
      body: JSON.stringify({ tenantId: currentTenantId }),
    })
    const json = await res.json()
    if (!res.ok) { toast.error(json.error || 'Could not disconnect.'); return }
    toast.success('Gateway disconnected')
    setSettings(null)
    setEditing(true)
    load()
  }

  const toggleActive = async (next: boolean) => {
    if (!currentTenantId) return
    const { error } = await supabase.from('tenant_payment_settings').update({ is_active: next, updated_at: new Date().toISOString() }).eq('tenant_id', currentTenantId)
    if (error) { toast.error(error.message); return }
    toast.success(next ? 'Checkout enabled' : 'Checkout paused')
    load()
  }

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(`${label} copied`)
    } catch {
      toast.error('Could not copy — select the text and copy manually')
    }
  }

  return (
    <ConsoleShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Fees &amp; Payments</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">Connect your own payment gateway — students pay you directly; money never routes through D-Axis.</p>
      </div>

      {loading ? (
        <div className="card p-6 h-40 animate-pulse" />
      ) : !canManage ? (
        <div className="card p-6 fee-block flex items-start gap-3">
          <Lock className="w-5 h-5 text-[var(--muted-foreground)] flex-none mt-0.5" />
          <p className="text-sm text-[var(--muted-foreground)]">Payment gateway settings are available to the institute owner and admins only.</p>
        </div>
      ) : (
        <div className="space-y-6 max-w-3xl">
          {settings && !editing ? (
            <div className="card p-5 fee-block">
              <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)]">
                  <Wallet className="w-3.5 h-3.5" /> Connected gateway
                </div>
                <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 border ${settings.is_active ? 'text-emerald-700 bg-emerald-50 border-emerald-200' : 'text-amber-700 bg-amber-50 border-amber-200'}`}>
                  {settings.is_active ? 'Active' : 'Paused'}
                </span>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between gap-3"><span className="text-[var(--muted-foreground)]">Provider</span><span className="font-medium capitalize">{settings.provider}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[var(--muted-foreground)]">Key ID</span><span className="font-mono text-xs">{maskKey(settings.key_id)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[var(--muted-foreground)]">Key secret</span><span className="text-xs text-[var(--muted-foreground)]">stored server-side only — never shown again</span></div>
              </div>

              <div className="mt-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)] flex items-center gap-1.5"><Link2 className="w-3 h-3" /> Webhook URL — register this in your Razorpay dashboard</div>
                  <button onClick={() => copy(webhookUrl, 'Webhook URL')} className="inline-flex items-center gap-1.5 h-7 px-2 rounded-[8px] border border-[var(--border)] text-xs hover:bg-[var(--surface-2)] transition flex-none">
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
                <div className="text-xs font-mono break-all mt-1.5">{webhookUrl}</div>
                <div className="text-[11px] text-[var(--muted-foreground)] mt-1.5">Event to subscribe: <b>payment.captured</b></div>
              </div>

              <div className="flex items-center justify-between gap-3 mt-4 flex-wrap">
                <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                  <input type="checkbox" checked={settings.is_active} onChange={e => toggleActive(e.target.checked)} className="accent-[var(--brand)] w-4 h-4" />
                  Checkout live on the storefront
                </label>
                <div className="flex gap-2">
                  <button onClick={() => { setProvider(settings.provider); setKeyId(settings.key_id); setEditing(true) }} className="h-9 px-3.5 rounded-[10px] border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-2)] transition">Update keys</button>
                  <ConfirmButton title="Disconnect the payment gateway?" description="Students will see the 'online payment coming soon' state at checkout until you connect again. Stored secrets are deleted from the server." confirmLabel="Disconnect" onConfirm={disconnect}>
                    <button className="h-9 px-3.5 rounded-[10px] border border-[var(--border)] text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-bg)] transition">Disconnect</button>
                  </ConfirmButton>
                </div>
              </div>
            </div>
          ) : (
            <div className="card p-5 fee-block">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4">
                <CreditCard className="w-3.5 h-3.5" /> Connect your payment gateway
              </div>
              <div className="grid sm:grid-cols-3 gap-2.5 mb-5">
                {PROVIDERS.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!p.ready}
                    onClick={() => setProvider(p.id)}
                    className={`rounded-[12px] border p-3 text-left transition ${provider === p.id && p.ready ? 'border-[var(--brand)] bg-[var(--brand)]/5' : 'border-[var(--border)]'} ${p.ready ? 'hover:border-[var(--brand)]/50 cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}
                  >
                    <div className="text-sm font-semibold flex items-center gap-1.5">{p.label}{p.ready && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />}</div>
                    <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">{p.hint}</div>
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                <div>
                  <label className={labelCls}>Key ID (publishable) *</label>
                  <input className={inputCls} value={keyId} onChange={e => setKeyId(e.target.value)} placeholder="rzp_test_•••••••• or rzp_live_••••••••" autoComplete="off" />
                </div>
                <div>
                  <label className={labelCls}>Key Secret * <span className="text-[10px]">(stored server-side only, never sent back to the browser)</span></label>
                  <input className={inputCls} type="password" value={keySecret} onChange={e => setKeySecret(e.target.value)} placeholder="••••••••••••••••" autoComplete="new-password" />
                </div>
                <div>
                  <label className={labelCls}>Webhook Secret <span className="text-[10px]">(recommended — from the Razorpay dashboard webhook settings)</span></label>
                  <input className={inputCls} type="password" value={webhookSecret} onChange={e => setWebhookSecret(e.target.value)} placeholder="••••••••••••••••" autoComplete="new-password" />
                </div>
                {error && <div className="text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-[12px] p-3">{error}</div>}
                <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
                  <p className="text-xs text-[var(--muted-foreground)] flex items-start gap-1.5 max-w-md">
                    <KeyRound className="w-3.5 h-3.5 flex-none mt-0.5" />
                    Secrets are verified with Razorpay and stored with server-side encryption of access (service role only). You&apos;ll be able to replace them via “Update keys”.
                  </p>
                  <div className="flex gap-2">
                    {settings && <button onClick={() => setEditing(false)} className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">Cancel</button>}
                    <button onClick={save} disabled={saving} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2">
                      {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                      {saving ? 'Verifying…' : 'Save & connect'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="card p-5 fee-block">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-3">
              <ExternalLink className="w-3.5 h-3.5" /> How it works
            </div>
            <ol className="text-sm space-y-2 text-[var(--muted-foreground)] list-decimal list-inside">
              <li>Create a Razorpay account for your institute and copy the Key ID, Key Secret and webhook secret.</li>
              <li>Connect them above — secrets are stored server-side only, your browser never keeps them.</li>
              <li>Register the webhook URL shown above in your Razorpay dashboard (event: payment.captured).</li>
              <li>Students pay on your storefront checkout — money goes straight to your Razorpay account, and enrollment happens automatically.</li>
            </ol>
          </div>
        </div>
      )}
    </ConsoleShell>
  )
}

export default function FeesPage() {
  return <FeesInner />
}
