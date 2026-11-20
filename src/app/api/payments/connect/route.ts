import { NextRequest, NextResponse } from 'next/server'
import { getRequestUser } from '@/lib/supabase/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

type Body = {
  tenantId?: string
  provider?: string
  keyId?: string
  keySecret?: string
  webhookSecret?: string
}

async function requireTenantAdmin(req: NextRequest, tenantId: string) {
  const user = await getRequestUser(req)
  if (!user) return { error: 'not_signed_in' as const }
  const admin = getSupabaseAdminClient()
  const { data: mem } = await admin
    .from('memberships')
    .select('role')
    .eq('user_id', user.id)
    .eq('tenant_id', tenantId)
    .eq('is_active', true)
    .in('role', ['owner', 'admin'])
    .maybeSingle()
  if (!mem) return { error: 'forbidden' as const, user }
  return { user }
}

async function checkRazorpayCredentials(keyId: string, keySecret: string): Promise<{ ok: boolean; reason?: 'invalid' | 'unreachable' }> {
  try {
    const res = await fetch('https://api.razorpay.com/v1/payments?count=1', {
      headers: { Authorization: 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64') },
      signal: AbortSignal.timeout(8000),
    })
    if (res.status === 401) return { ok: false, reason: 'invalid' }
    return { ok: true }
  } catch {
    return { ok: false, reason: 'unreachable' }
  }
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Body
  const tenantId = body.tenantId || ''
  const provider = body.provider || ''
  const keyId = (body.keyId || '').trim()
  const keySecret = (body.keySecret || '').trim()
  const webhookSecret = (body.webhookSecret || '').trim()

  if (!tenantId) return NextResponse.json({ error: 'tenantId is required.' }, { status: 400 })
  if (!['razorpay', 'cashfree', 'easebuzz'].includes(provider)) {
    return NextResponse.json({ error: 'Unknown provider.' }, { status: 400 })
  }
  if (provider !== 'razorpay') {
    return NextResponse.json({ error: 'Only Razorpay can be connected right now — Cashfree and Easebuzz are coming next.' }, { status: 400 })
  }
  if (!/^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId)) {
    return NextResponse.json({ error: 'Key ID looks invalid — it should start with rzp_test_ or rzp_live_.' }, { status: 400 })
  }
  if (!keySecret) return NextResponse.json({ error: 'Key Secret is required.' }, { status: 400 })

  let gate
  try {
    gate = await requireTenantAdmin(req, tenantId)
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Server configuration missing.' }, { status: 503 })
  }
  if ('error' in gate && gate.error === 'not_signed_in') {
    return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })
  }
  if ('error' in gate && gate.error === 'forbidden') {
    return NextResponse.json({ error: 'Only the institute owner or an admin can connect a payment gateway.' }, { status: 403 })
  }

  let admin
  try {
    admin = getSupabaseAdminClient()
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Server configuration missing.' }, { status: 503 })
  }

  let verified = false
  let warning = ''
  if (provider === 'razorpay') {
    const check = await checkRazorpayCredentials(keyId, keySecret)
    if (!check.ok && check.reason === 'invalid') {
      return NextResponse.json({ error: 'Razorpay rejected these credentials — double-check the Key ID and Key Secret.' }, { status: 400 })
    }
    if (!check.ok && check.reason === 'unreachable') {
      warning = 'Saved, but the credentials could not be verified right now (gateway unreachable).'
    } else {
      verified = true
    }
  }

  const now = new Date().toISOString()
  const { error: sErr } = await admin.from('tenant_payment_settings').upsert(
    { tenant_id: tenantId, provider, key_id: keyId, is_active: true, updated_at: now },
    { onConflict: 'tenant_id' }
  )
  if (sErr) return NextResponse.json({ error: sErr.message }, { status: 500 })

  const { error: secErr } = await admin.from('tenant_payment_secrets').upsert(
    { tenant_id: tenantId, provider, key_secret: keySecret, webhook_secret: webhookSecret || null, updated_at: now },
    { onConflict: 'tenant_id' }
  )
  if (secErr) {
    await admin.from('tenant_payment_settings').delete().eq('tenant_id', tenantId)
    return NextResponse.json({ error: 'Could not store the secrets: ' + secErr.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, verified, warning: warning || undefined })
}

export async function DELETE(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Body
  const tenantId = body.tenantId || ''
  if (!tenantId) return NextResponse.json({ error: 'tenantId is required.' }, { status: 400 })

  let gate
  try {
    gate = await requireTenantAdmin(req, tenantId)
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Server configuration missing.' }, { status: 503 })
  }
  if ('error' in gate && gate.error === 'not_signed_in') {
    return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })
  }
  if ('error' in gate && gate.error === 'forbidden') {
    return NextResponse.json({ error: 'Only the institute owner or an admin can disconnect the gateway.' }, { status: 403 })
  }

  let admin
  try {
    admin = getSupabaseAdminClient()
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Server configuration missing.' }, { status: 503 })
  }

  const { error } = await admin
    .from('tenant_payment_secrets')
    .delete()
    .eq('tenant_id', tenantId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  await admin.from('tenant_payment_settings').delete().eq('tenant_id', tenantId)

  return NextResponse.json({ ok: true })
}
