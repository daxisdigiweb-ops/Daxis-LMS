import { NextRequest } from 'next/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  try {
    const host = (new URL(req.url).searchParams.get('host') || '').trim().toLowerCase()
    if (!host || !/^[a-z0-9.-]{1,253}$/.test(host)) return Response.json({ slug: '', isActive: false })

    const supabase = getSupabaseAdminClient()
    const { data } = await supabase
      .from('tenants')
      .select('slug, status')
      .ilike('custom_domain', host)
      .limit(1)
      .maybeSingle()

    return Response.json(
      { slug: data?.slug || '', isActive: data ? ['active', 'trial'].includes(data.status) : false },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch {
    return Response.json({ slug: '', isActive: false })
  }
}
