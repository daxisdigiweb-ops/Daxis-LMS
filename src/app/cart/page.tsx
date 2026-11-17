'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useTenant } from '@/lib/tenant/TenantContext'

export default function CartPage() {
  const { currentTenantId } = useTenant()
  const [items] = useState([{ id:'1', title:'Course A', priceMinor: 49900 }])
  const total = items.reduce((s,i)=>s+i.priceMinor,0)

  const createOrder = async () => {
    if (!currentTenantId) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data, error } = await supabase.from('orders').insert({
      tenant_id: currentTenantId,
      user_id: user.id,
      amount_minor: total,
      currency: 'INR',
      status: 'pending'
    }).select().single()
    if (!error && data) {
      // TODO: create gateway order once payments go live
      alert('Order created: '+data.id)
    }
  }

  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-2xl font-bold mb-4">Cart</h1>
      {items.map(i=>(
        <div key={i.id} className="flex justify-between border-b py-2">
          <span>{i.title}</span>
          <span>₹{(i.priceMinor/100).toFixed(2)}</span>
        </div>
      ))}
      <div className="text-right font-semibold mt-4">Total: ₹{(total/100).toFixed(2)}</div>
      <button onClick={createOrder} className="mt-4 px-4 py-2 rounded text-white" style={{backgroundColor:'var(--brand)'}}>Checkout</button>
      <p className="text-sm text-[var(--muted)] mt-2">Order recorded as pending — online payment and enrolment unlock once payments go live.</p>
    </div>
  )
}
