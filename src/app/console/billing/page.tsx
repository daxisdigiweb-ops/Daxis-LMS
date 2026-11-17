'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useTenant } from '@/lib/tenant/TenantContext'

export default function BillingPage(){
  const { currentTenant } = useTenant()

  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold mb-6">Billing &amp; Subscriptions</h1>
      <div className="border p-4 rounded">
        <p className="mb-2">Tenant: {currentTenant?.name}</p>
        <p className="mb-4 text-[var(--muted)]">Plan: {currentTenant?.pack || 'starter'}</p>
        <p className="mt-4 text-sm text-[var(--muted)]">Online payments are coming soon — the payment gateway (PayGlocal) is pending approval. Plan upgrades and invoices will appear here once checkout goes live.</p>
      </div>
    </ConsoleShell>
  )
}
