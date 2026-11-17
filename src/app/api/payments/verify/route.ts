import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const data = await req.json()
  // TODO: Verify signature with the payment gateway (PayGlocal) once approved
  return NextResponse.json({ verified:true })
}
