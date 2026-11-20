'use client'

import { Suspense, useEffect, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { Trash2, ShoppingCart, Lock } from 'lucide-react'

type Institute = { id: string; slug: string; name: string; branding: any }
type Course = {
  id: string; title: string; slug: string; thumbnail_url: string | null
  price_minor: number; currency: string; is_free: boolean
}

function inr(minor: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(minor / 100)
}
const cartKey = (slug: string) => `cart:${slug}`

function readCart(slug: string): string[] {
  try {
    const raw = localStorage.getItem(cartKey(slug))
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []
  } catch { return [] }
}
function writeCart(slug: string, ids: string[]) {
  try { localStorage.setItem(cartKey(slug), JSON.stringify([...new Set(ids)])) } catch { /* ignore */ }
}

function CartInner() {
  const params = useParams()
  const router = useRouter()
  const search = useSearchParams()
  const slug = (params?.slug as string) || ''
  const addId = search.get('add')

  const [inst, setInst] = useState<Institute | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [ids, setIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [missing, setMissing] = useState(false)
  const [user, setUser] = useState<any>(null)
  const [placing, setPlacing] = useState(false)
  const [error, setError] = useState('')

  // Merge ?add into the cart, then clean the URL
  useEffect(() => {
    const current = readCart(slug)
    if (addId && !current.includes(addId)) {
      current.push(addId)
      writeCart(slug, current)
      router.replace(`/store/${slug}/cart`)
    }
    setIds(current)
  }, [slug, addId, router])

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUser(data.user)) }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true); setMissing(false)
      const { data: instRows } = await supabase.from('public_institutes').select('*').eq('slug', slug).limit(1)
      const institute = (instRows?.[0] as Institute) || null
      if (!active) return
      if (!institute) { setMissing(true); setLoading(false); return }
      setInst(institute)
      if (ids.length === 0) { setCourses([]); setLoading(false); return }
      const { data: cRows } = await supabase
        .from('public_courses')
        .select('id, title, slug, thumbnail_url, price_minor, currency, is_free')
        .eq('tenant_id', institute.id)
        .in('id', ids)
      if (!active) return
      // keep only still-published courses, preserve cart order
      const found = (cRows as Course[]) || []
      const ordered = ids.map((id) => found.find((c) => c.id === id)).filter(Boolean) as Course[]
      setCourses(ordered)
      // prune any dropped ids from storage
      if (ordered.length !== ids.length) writeCart(slug, ordered.map((c) => c.id))
      setLoading(false)
    })()
    return () => { active = false }
  }, [slug, ids])

  const subtotal = courses.reduce((s, c) => s + (c.is_free ? 0 : c.price_minor), 0)

  const remove = (id: string) => {
    const next = ids.filter((x) => x !== id)
    writeCart(slug, next)
    setIds(next)
  }

  const openRazorpay = (data: any) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => {
      const rzp = new (window as any).Razorpay({
        key: data.keyId,
        amount: data.amountMinor,
        currency: data.currency,
        order_id: data.gatewayOrderId,
        name: data.tenantName || inst?.name || 'D-Axis',
        description: 'Course purchase',
        prefill: { email: user?.email || '', name: user?.user_metadata?.full_name || '' },
        theme: { color: (inst?.branding?.primary) || '#D93C3C' },
        handler: async (resp: any) => {
          const { data: { session } } = await supabase.auth.getSession()
          const v = await fetch('/api/payments/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
            body: JSON.stringify({
              tenantId: inst!.id,
              provider: 'razorpay',
              gatewayOrderId: resp.razorpay_order_id,
              gatewayPaymentId: resp.razorpay_payment_id,
              signature: resp.razorpay_signature,
            }),
          })
          if (v.ok) {
            writeCart(slug, [])
            router.push(`/store/${slug}/cart/success?order=${data.orderId}&paid=1`)
          } else {
            const j = await v.json().catch(() => ({}))
            setError(j.error || 'Payment received but verification failed — the institute will confirm your enrollment. Keep your payment receipt.')
            setPlacing(false)
          }
        },
        modal: { ondismiss: () => { setPlacing(false); setError('Payment cancelled — your order is saved as pending.') } },
      })
      rzp.on('payment.failed', () => {
        setPlacing(false)
        setError('Payment failed. Your order is saved as pending — try again anytime.')
      })
      rzp.open()
    }
    script.onerror = () => { setPlacing(false); setError('Could not load the payment gateway. Check your connection and try again.') }
    document.body.appendChild(script)
  }

  const checkout = async () => {
    if (!inst || !user || courses.length === 0) return
    setPlacing(true); setError('')
    const { data: order, error: oErr } = await supabase
      .from('orders')
      .insert({ tenant_id: inst.id, buyer_id: user.id, status: 'pending', subtotal_minor: subtotal, total_minor: subtotal, currency: 'INR' })
      .select()
      .single()
    if (oErr || !order) { setError(oErr?.message || 'Could not create your order.'); setPlacing(false); return }
    const items = courses.map((c) => ({
      tenant_id: inst.id, order_id: order.id, item_type: 'course', course_id: c.id,
      title: c.title, qty: 1, unit_price_minor: c.is_free ? 0 : c.price_minor, total_minor: c.is_free ? 0 : c.price_minor,
    }))
    const { error: iErr } = await supabase.from('order_items').insert(items)
    if (iErr) { setError(iErr.message); setPlacing(false); return }

    const { data: gw } = await supabase
      .from('tenant_payment_settings')
      .select('provider, is_active')
      .eq('tenant_id', inst.id)
      .maybeSingle()

    if (gw?.is_active && gw.provider === 'razorpay' && subtotal > 0) {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
        body: JSON.stringify({ tenantId: inst.id, orderId: order.id }),
      })
      const json = await res.json()
      if (!res.ok) { setError(json.error || 'Could not start the payment.'); setPlacing(false); return }
      openRazorpay(json)
      return
    }

    writeCart(slug, [])
    router.push(`/store/${slug}/cart/success?order=${order.id}`)
  }

  const b = inst?.branding || {}
  const brandStyle = { '--brand': b.primary || '#D93C3C', '--accent': b.accent || '#1A1F2E' } as React.CSSProperties

  if (missing) {
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--bg)] text-[var(--foreground)] px-6">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-semibold mb-2">Store not found</h1>
          <Link href="/" className="text-[var(--brand)] underline">Back to home</Link>
        </div>
      </div>
    )
  }

  return (
    <div style={brandStyle} className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <header className="border-b border-[var(--border)]" style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--brand) 10%, var(--bg)), var(--bg))' }}>
        <div className="max-w-5xl mx-auto px-5 py-7 flex items-center gap-3">
          <ShoppingCart className="w-6 h-6 text-[var(--brand)]" />
          <div>
            <h1 className="text-xl md:text-2xl font-bold leading-tight">Your cart</h1>
            <Link href={`/store/${slug}`} className="text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)]">← Continue browsing {inst?.name}</Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 py-8 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8">
        <div className="min-w-0">
          {loading ? (
            <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="h-24 w-full skeleton rounded-[12px]" />)}</div>
          ) : courses.length === 0 ? (
            <div className="card p-12 text-center">
              <ShoppingCart className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
              <h2 className="text-lg font-semibold mb-1">Your cart is empty</h2>
              <p className="text-[var(--muted-foreground)] mb-5">Browse courses and add them to your cart.</p>
              <Link href={`/store/${slug}`} className="inline-flex items-center h-11 px-5 rounded-[12px] bg-[var(--brand)] text-white font-medium">Browse courses</Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {courses.map((c) => (
                <li key={c.id} className="card p-3 flex items-center gap-4">
                  {c.thumbnail_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.thumbnail_url} alt={c.title} className="h-16 w-24 rounded-[10px] object-cover flex-none" />
                  ) : (
                    <div className="h-16 w-24 rounded-[10px] grid place-items-center text-white flex-none" style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent))' }}>
                      <span className="text-xl font-bold opacity-90">{c.title.charAt(0).toUpperCase()}</span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <Link href={`/store/${slug}/${c.slug}`} className="font-medium leading-snug line-clamp-2 hover:text-[var(--brand)]">{c.title}</Link>
                  </div>
                  <div className="text-right flex-none">
                    <div className="font-semibold">{c.is_free ? 'Free' : inr(c.price_minor)}</div>
                    <button onClick={() => remove(c.id)} className="mt-1 text-xs text-[var(--muted-foreground)] hover:text-[var(--danger)] inline-flex items-center gap-1">
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-6 h-fit">
          <div className="card p-5">
            <h2 className="font-semibold mb-4">Order summary</h2>
            <div className="flex justify-between text-sm mb-2">
              <span className="text-[var(--muted-foreground)]">Subtotal ({courses.length} item{courses.length === 1 ? '' : 's'})</span>
              <span>{inr(subtotal)}</span>
            </div>
            <div className="flex justify-between font-bold text-lg pt-3 mt-2 border-t border-[var(--border)]">
              <span>Total</span><span>{inr(subtotal)}</span>
            </div>

            {error && <div className="mt-4 text-sm text-[var(--danger)] bg-[var(--danger-bg,transparent)] border border-[var(--danger)]/20 rounded-[10px] p-2">{error}</div>}

            {user ? (
              <button
                onClick={checkout}
                disabled={placing || courses.length === 0}
                className="mt-5 inline-flex items-center justify-center w-full h-12 rounded-[12px] bg-[var(--brand)] text-white font-semibold hover:opacity-90 transition disabled:opacity-50"
              >
                {placing ? 'Placing order…' : 'Proceed to checkout'}
              </button>
            ) : (
              <Link
                href={`/auth/sign-in?as=student&next=${encodeURIComponent(`/store/${slug}/cart`)}`}
                className={`mt-5 inline-flex items-center justify-center gap-2 w-full h-12 rounded-[12px] bg-[var(--brand)] text-white font-semibold hover:opacity-90 transition ${courses.length === 0 ? 'opacity-50 pointer-events-none' : ''}`}
              >
                <Lock className="w-4 h-4" /> Sign in to checkout
              </Link>
            )}
            <p className="mt-3 text-xs text-[var(--muted-foreground)] text-center">Secure checkout — you&apos;ll pay the institute directly via its own payment gateway.</p>
          </div>
        </aside>
      </main>
    </div>
  )
}

export default function CartPage() {
  return (
    <Suspense fallback={<div className="min-h-screen grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <CartInner />
    </Suspense>
  )
}
