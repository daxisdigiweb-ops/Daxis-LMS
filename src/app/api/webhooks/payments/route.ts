import { NextResponse } from 'next/server'

// Generic payment webhook — disabled until a gateway is wired up here with
// signature verification. Razorpay events go to /api/webhooks/payments/razorpay.
export async function POST() {
  return NextResponse.json({ error: 'This payment webhook is not enabled.' }, { status: 501 })
}
