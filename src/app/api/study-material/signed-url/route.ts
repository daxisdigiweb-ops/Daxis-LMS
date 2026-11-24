import { NextRequest, NextResponse } from 'next/server'
import { getRequestUser } from '@/lib/supabase/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  const user = await getRequestUser(req)
  if (!user) return NextResponse.json({ error: 'Sign in to open study materials.' }, { status: 401 })

  const body = (await req.json().catch(() => ({}))) as { materialId?: string }
  const materialId = body.materialId || ''
  if (!materialId) return NextResponse.json({ error: 'materialId is required.' }, { status: 400 })

  let admin
  try {
    admin = getSupabaseAdminClient()
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error)?.message || 'Server configuration missing.' }, { status: 503 })
  }

  const { data: material } = await admin
    .from('study_materials')
    .select('id, tenant_id, file_path, is_published')
    .eq('id', materialId)
    .maybeSingle()
  if (!material || !material.is_published) {
    return NextResponse.json({ error: 'Material not found.' }, { status: 404 })
  }

  const { data: mem } = await admin
    .from('memberships')
    .select('id')
    .eq('user_id', user.id)
    .eq('tenant_id', material.tenant_id)
    .eq('is_active', true)
    .limit(1)
  if (!mem || mem.length === 0) {
    return NextResponse.json({ error: 'Only enrolled members of this institute can open its material.' }, { status: 403 })
  }

  if (!material.file_path) {
    return NextResponse.json({ error: 'This material opens as a link, not a file.' }, { status: 400 })
  }

  const { data, error } = await admin.storage.from('course-media').createSignedUrl(material.file_path, 60 * 60)
  if (error || !data) {
    return NextResponse.json({ error: error?.message || 'Could not open the file.' }, { status: 500 })
  }
  return NextResponse.json({ url: data.signedUrl })
}
