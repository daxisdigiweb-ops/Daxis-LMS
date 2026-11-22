'use client'
import { ConsoleShell } from '@/components/ConsoleShell'
import { useTenant } from '@/lib/tenant/TenantContext'
import { supabase } from '@/lib/supabase/client'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ConfirmButton } from '@/components/admin/bits'
import { fadeUp } from '@/lib/motion'
import { Globe, Lock, Trash2 } from 'lucide-react'

const inputCls = 'w-full border border-[var(--border)] rounded-[12px] h-11 px-3 mt-1.5 bg-[var(--bg)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30 text-sm'
const labelCls = 'text-xs text-[var(--muted-foreground)] block'

function DomainInner() {
  const { currentTenantId } = useTenant()
  const [role, setRole] = useState('')
  const [loading, setLoading] = useState(true)
  const [domain, setDomain] = useState('')
  const [currentDomain, setCurrentDomain] = useState('')
  const [saving, setSaving] = useState(false)
  const [showDns, setShowDns] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!currentTenantId) return
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    const [{ data: mem }, { data: t }] = await Promise.all([
      supabase.from('memberships').select('role').eq('user_id', user?.id ?? '').eq('tenant_id', currentTenantId).eq('is_active', true).in('role', ['owner', 'admin', 'staff']).maybeSingle(),
      supabase.from('tenants').select('custom_domain').eq('id', currentTenantId).maybeSingle(),
    ])
    setRole((mem as any)?.role || '')
    const cd = (t as any)?.custom_domain || ''
    setCurrentDomain(cd)
    setDomain(cd)
    setLoading(false)
  }, [currentTenantId])

  useEffect(() => { load() }, [load])
  useEffect(() => { if (!loading) fadeUp('.domain-block', 0.06) }, [loading])

  const canManage = role === 'owner' || role === 'admin'

  const save = async () => {
    if (!currentTenantId) return
    setSaving(true)
    setError('')
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/api/tenant/custom-domain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
      body: JSON.stringify({ tenantId: currentTenantId, domain }),
    })
    const json = await res.json()
    setSaving(false)
    if (!res.ok) { setError(json.error || 'Could not save the domain.'); return }
    toast.success('Domain saved — finish the DNS setup to go live')
    setCurrentDomain(json.domain || '')
    setShowDns(true)
    load()
  }

  const remove = async () => {
    if (!currentTenantId) return
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/api/tenant/custom-domain', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
      body: JSON.stringify({ tenantId: currentTenantId }),
    })
    const json = await res.json()
    if (!res.ok) { toast.error(json.error || 'Could not remove the domain.'); return }
    toast.success('Custom domain removed')
    setShowDns(false)
    load()
  }

  return (
    <ConsoleShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Custom domain</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">Host your storefront on your own domain — e.g. learn.yourinstitute.com. Your D-Axis address keeps working too.</p>
      </div>

      {loading ? (
        <div className="card p-6 h-40 animate-pulse" />
      ) : !canManage ? (
        <div className="card p-6 domain-block flex items-start gap-3">
          <Lock className="w-5 h-5 text-[var(--muted-foreground)] flex-none mt-0.5" />
          <p className="text-sm text-[var(--muted-foreground)]">Custom domain settings are available to the institute owner and admins only.</p>
        </div>
      ) : (
        <div className="space-y-6 max-w-3xl">
          <div className="card p-5 domain-block">
            <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)]">
                <Globe className="w-3.5 h-3.5" /> Your domain
              </div>
              <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 border ${currentDomain ? 'text-emerald-700 bg-emerald-50 border-emerald-200' : 'text-amber-700 bg-amber-50 border-amber-200'}`}>
                {currentDomain ? 'Connected' : 'Not set'}
              </span>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-[var(--muted-foreground)]">Status</span>
                <span className="font-medium">{currentDomain ? `Connected: ${currentDomain}` : 'Not set'}</span>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <div>
                <label className={labelCls}>Your domain</label>
                <input
                  className={inputCls}
                  value={domain}
                  onChange={e => setDomain(e.target.value)}
                  placeholder="learn.yourinstitute.com"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              {error && <div className="text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-[12px] p-3">{error}</div>}
              <div className="flex items-center gap-2 flex-wrap">
                <button onClick={save} disabled={saving} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2">
                  {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                  {saving ? 'Saving…' : 'Save domain'}
                </button>
                {currentDomain && (
                  <ConfirmButton title="Remove this custom domain?" description="Your storefront will only be reachable at your D-Axis address until you connect a domain again." confirmLabel="Remove" onConfirm={remove}>
                    <button className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm text-[var(--danger)] hover:bg-[var(--danger-bg)] transition flex items-center gap-1.5">
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </ConfirmButton>
                )}
              </div>
            </div>
          </div>

          {showDns && (
            <div className="card p-5 domain-block">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-3">
                <Globe className="w-3.5 h-3.5" /> DNS setup
              </div>
              <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3 text-sm leading-relaxed">
                Add a CNAME record — <b>Host:</b> your subdomain, <b>Value:</b> <span className="font-mono text-xs">cname.vercel-dns.com</span>. For a root domain, add an A record to <span className="font-mono text-xs">76.76.21.21</span> instead. Your site goes live once DNS propagates.
              </div>
            </div>
          )}
        </div>
      )}
    </ConsoleShell>
  )
}

export default function DomainPage() {
  return <DomainInner />
}
