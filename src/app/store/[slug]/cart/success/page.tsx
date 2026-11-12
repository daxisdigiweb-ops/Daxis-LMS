import { notFound } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'
import type { CSSProperties } from 'react'
import { getSupabaseServerClient } from '@/lib/supabase/server'

export default async function CartSuccessPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const sb = await getSupabaseServerClient()
  const { data: inst } = await sb
    .from('public_institutes')
    .select('id, slug, name, branding')
    .eq('slug', slug)
    .maybeSingle()
  if (!inst) notFound()
  const institute = inst as { id: string; slug: string; name: string; branding: { primary?: string; accent?: string } | null }
  const b = institute.branding || {}
  const brandVars = {
    '--brand': b.primary || '#D93C3C',
    '--accent': b.accent || '#1A1F2E',
  } as CSSProperties

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]" style={brandVars}>
      <header className="sticky top-0 z-40 backdrop-blur bg-[var(--bg)]/80 border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href={`/store/${institute.slug}`} className="flex items-center gap-2 font-semibold">
            <div className="w-8 h-8 rounded-lg bg-[var(--brand)] grid place-items-center text-white font-bold">{institute.name.charAt(0).toUpperCase()}</div>
            <span>{institute.name}</span>
          </Link>
          <Link href={`/store/${institute.slug}`} className="text-sm text-[var(--muted)] hover:text-[var(--brand)]">Continue shopping</Link>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-16">
        <div className="card p-10 text-center">
          <div className="w-16 h-16 rounded-full grid place-items-center mx-auto" style={{ background: 'var(--success-soft)', color: 'var(--success-strong)' }}>
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold mt-5">Order placed</h1>
          <p className="text-[var(--muted)] mt-2">Order placed — online payment is coming soon.</p>
          <p className="text-xs text-[var(--muted)] mt-4">No payment was collected. You will get access to your courses once online payment launches.</p>
          <Link href={`/store/${institute.slug}`} className="inline-flex items-center justify-center mt-6 px-5 h-11 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium">
            Back to store
          </Link>
        </div>
      </main>
    </div>
  )
}
