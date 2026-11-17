import { NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/lib/supabase/server'

export async function POST(req: Request) {
  const body = await req.text()
  const sig = req.headers.get('x-payment-signature') || ''
  // TODO: verify signature with the payment gateway (PayGlocal) once approved
  const supabase = await getSupabaseServerClient()
  // Idempotent processing: upsert payment based on gateway payment id
  // Parse body, find order_id, create append-only ledger entry in payments / ledger tables
  // Update order status, issue invoice

  return NextResponse.json({ received: true })
}
