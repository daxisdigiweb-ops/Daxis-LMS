'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useEffect } from 'react'

export default function BillingPage(){
  const { currentTenant } = useTenant()

  useEffect(() => {
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.async = true
    document.body.appendChild(s)
  }, [])

  const upgrade = async () => {
    const res = await fetch('/api/payments/create-order', {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify({ tenantId: currentTenant?.id, planId:'growth', amount: 4999 })
    })
    const { order } = await res.json()
    const options = {
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      amount: order.amount,
      currency: order.currency,
      name: 'D-Axis LMS',
      description: 'Plan upgrade',
      order_id: order.id,
      handler: async function (response:any){
        await fetch('/api/payments/verify', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(response) })
        alert('Payment successful')
      }
    }
    const rzp = new (window as any).Razorpay(options)
    rzp.open()
  }

  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold mb-6">Billing & Subscriptions</h1>
      <div className="border p-4 rounded">
        <p className="mb-2">Tenant: {currentTenant?.name}</p>
        <p className="mb-4 text-[var(--muted)]">Plan: {currentTenant?.pack || 'starter'}</p>
        <button onClick={upgrade} className="px-4 py-2 rounded text-white" style={{backgroundColor:'var(--brand)'}}>Upgrade Plan</button>
        <p className="mt-4 text-sm text-[var(--muted)]">Razorpay checkout integration scaffold. Webhooks for `payment.captured` will create `invoices` and upgrade `tenant.pack`.</p>
      </div>
    </ConsoleShell>
  )
}
