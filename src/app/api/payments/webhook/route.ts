import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await getSupabaseServerClient()
  const body = await req.text()
  // TODO: Verify webhook signature using the gateway secret (PayGlocal — pending approval)
  const event = JSON.parse(body)
  if (event.event === 'payment.captured') {
    const orderId = event.payload.payment.entity.order_id
    const { data: invoice } = await supabase.from('invoices').select('*').eq('gateway_order_id', orderId).single()
    if (invoice) {
      await supabase.from('invoices').update({ status:'paid' }).eq('id', invoice.id)
      // Upgrade tenant plan and activate features
      await supabase.from('tenants').update({ pack: invoice.plan_id }).eq('id', invoice.tenant_id)
    }
  }
  return NextResponse.json({ received:true })
}
