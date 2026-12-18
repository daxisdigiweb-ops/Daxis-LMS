import { NextResponse } from 'next/server'

// PayGlocal webhook — disabled until the gateway is approved.
// It must verify the gateway's signature before it marks any invoice paid
// or changes a tenant's plan. Until that exists, refuse every call.
export async function POST() {
  return NextResponse.json({ error: 'This payment webhook is not enabled.' }, { status: 501 })
}
