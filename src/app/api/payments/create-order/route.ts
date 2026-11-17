import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const { tenantId, planId, amount } = await req.json()
  const supabase = await getSupabaseServerClient()
  // TODO: Validate tenant + plan, check user auth
  // Gateway order creation (PayGlocal — pending approval):
  // const order = await gateway.orders.create({ amount: amount*100, currency:'INR', receipt:`${tenantId}-${Date.now()}` })
  // For MVP, return mock
  const order = { id: 'order_mock_' + Date.now(), amount: amount*100, currency:'INR', receipt:`${tenantId}-${Date.now()}` }
  // Persist pending invoice
  await supabase.from('invoices').insert({ tenant_id: tenantId, plan_id: planId, amount, status:'pending', gateway_order_id: order.id })
  return NextResponse.json({ order })
}
