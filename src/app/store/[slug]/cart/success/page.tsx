'use client'

import { Suspense, useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { CheckCircle2 } from 'lucide-react'

type Institute = { id: string; slug: string; name: string; branding: any }

function SuccessInner() {
  const params = useParams()
  const search = useSearchParams()
  const slug = (params?.slug as string) || ''
  const orderId = search.get('order') || ''
  const [inst, setInst] = useState<Institute | null>(null)

  useEffect(() => {
    supabase.from('public_institutes').select('*').eq('slug', slug).limit(1).then(({ data }) => setInst((data?.[0] as Institute) || null))
  }, [slug])

  const b = inst?.branding || {}
  const brandStyle = { '--brand': b.primary || '#D93C3C', '--accent': b.accent || '#1A1F2E' } as React.CSSProperties

  return (
    <div style={brandStyle} className="min-h-screen grid place-items-center bg-[var(--bg)] text-[var(--foreground)] px-6">
      <div className="card p-10 text-center max-w-md w-full">
        <CheckCircle2 className="w-14 h-14 text-[var(--brand)] mx-auto mb-4" />
        <h1 className="text-2xl font-bold mb-2">Order placed</h1>
        <p className="text-[var(--muted-foreground)] mb-1">Thank you — your order has been recorded{inst ? ` with ${inst.name}` : ''}.</p>
        <p className="text-[var(--muted-foreground)] mb-6">Online payment is coming soon; the institute will confirm your enrollment.</p>
        {orderId && <div className="text-xs text-[var(--muted-foreground)] mb-6">Order reference: <span className="font-mono">{orderId.slice(0, 8)}</span></div>}
        <Link href={`/store/${slug}`} className="inline-flex items-center justify-center h-11 px-5 rounded-[12px] bg-[var(--brand)] text-white font-medium">Back to store</Link>
      </div>
    </div>
  )
}

export default function SuccessPage() {
  return (
    <Suspense fallback={<div className="min-h-screen grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <SuccessInner />
    </Suspense>
  )
}
