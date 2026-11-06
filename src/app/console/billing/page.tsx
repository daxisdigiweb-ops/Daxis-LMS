'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useTenant } from '@/lib/tenant/TenantContext'

export default function BillingPage(){
  const { currentTenant } = useTenant()
  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold mb-6">Billing & Subscriptions</h1>
      <div className="border p-4 rounded">
        <p className="mb-2">Tenant: {currentTenant?.name}</p>
        <p className="mb-4 text-[var(--muted)]">Plan: {currentTenant?.pack || 'starter'}</p>
        <button className="px-4 py-2 rounded text-white" style={{backgroundColor:'var(--brand)'}}>Upgrade Plan</button>
        <p className="mt-4 text-sm text-[var(--muted)]">Razorpay checkout integration scaffold. Webhooks for `payment.captured` will create `invoices` and upgrade `tenant.pack`.</p>
      </div>
    </ConsoleShell>
  )
}
