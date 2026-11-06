import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const { prompt } = await req.json()
  // TODO: Call provider-agnostic AI gateway with tenant flag
  const answer = `AI response for: ${prompt}`
  return NextResponse.json({ answer })
}
