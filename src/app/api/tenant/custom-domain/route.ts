import { NextRequest, NextResponse } from 'next/server'
import { getRequestUser } from '@/lib/supabase/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

type Body = { tenantId?: string; domain?: string }

const RESERVED_DOMAINS = ['daxislms.com', 'www.daxislms.com', 'app.daxis.store']

function normalizeDomain(raw: string) {
  let host = (raw || '').trim().toLowerCase()
  host = host.replace(/^https?:\/\//, '')
  host = host.split('/')[0].split('?')[0].split('#')[0]
  host = host.split(':')[0]
  host = host.replace(/\.+$/, '')
  return host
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

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Body
  const tenantId = body.tenantId || ''
  if (!tenantId) return NextResponse.json({ error: 'tenantId is required.' }, { status: 400 })

  const domain = normalizeDomain(body.domain || '')
  if (!domain || !domain.includes('.')) {
    return NextResponse.json({ error: 'Enter a valid domain, e.g. learn.yourinstitute.com.' }, { status: 400 })
  }
  if (RESERVED_DOMAINS.includes(domain)) {
    return NextResponse.json({ error: 'That domain is reserved.' }, { status: 400 })
  }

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
    return NextResponse.json({ error: 'Only the institute owner or an admin can manage the custom domain.' }, { status: 403 })
  }

  let admin
  try {
    admin = getSupabaseAdminClient()
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Server configuration missing.' }, { status: 503 })
  }

  const { data: clash } = await admin
    .from('tenants')
    .select('id')
    .ilike('custom_domain', domain)
    .neq('id', tenantId)
    .limit(1)
  if (clash && clash.length) {
    return NextResponse.json({ error: 'That domain is already connected to another institute.' }, { status: 400 })
  }

  const { error } = await admin
    .from('tenants')
    .update({ custom_domain: domain })
    .eq('id', tenantId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true, domain })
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
    return NextResponse.json({ error: 'Only the institute owner or an admin can manage the custom domain.' }, { status: 403 })
  }

  let admin
  try {
    admin = getSupabaseAdminClient()
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Server configuration missing.' }, { status: 503 })
  }

  const { error } = await admin
    .from('tenants')
    .update({ custom_domain: null })
    .eq('id', tenantId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true })
}
