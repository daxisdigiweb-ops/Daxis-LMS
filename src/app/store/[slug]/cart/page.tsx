import { notFound } from 'next/navigation'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import CartClient from './cart-client'

export default async function CartPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const sb = await getSupabaseServerClient()
  const { data: inst } = await sb
    .from('public_institutes')
    .select('id, slug, name, branding')
    .eq('slug', slug)
    .maybeSingle()
  if (!inst) notFound()
  return <CartClient institute={inst as { id: string; slug: string; name: string; branding: { primary?: string; accent?: string } | null }} />
}
