'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BookOpen, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { Money } from '@/components/shared/Money'

type Institute = { id: string; slug: string; name: string; branding: { primary?: string; accent?: string } | null }
type CartCourse = { id: string; title: string; price_minor: number | null; currency: string | null }

export default function CartClient({ institute }: { institute: Institute }) {
  const router = useRouter()
  const cartKey = `cart:${institute.slug}`
  const brandVars = {
    '--brand': institute.branding?.primary || '#D93C3C',
    '--accent': institute.branding?.accent || '#1A1F2E',
  } as CSSProperties

  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<CartCourse[]>([])
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let ids: string[] = []
    try {
      const raw = localStorage.getItem(cartKey)
      const parsed = raw ? JSON.parse(raw) : []
      ids = Array.isArray(parsed) ? parsed.filter((x: unknown) => typeof x === 'string') : []
    } catch {
      ids = []
    }
    const params = new URLSearchParams(window.location.search)
    const addId = params.get('add')
    if (addId && !ids.includes(addId)) ids = [...ids, addId]
    if (addId) {
      window.history.replaceState(null, '', window.location.pathname)
      localStorage.setItem(cartKey, JSON.stringify(ids))
    }
    if (!ids.length) {
      setLoading(false)
      return
    }
    ;(async () => {
      const { data, error: qErr } = await supabase
        .from('public_courses')
        .select('id, title, price_minor, currency')
        .in('id', ids)
        .eq('tenant_id', institute.id)
      if (qErr) {
        setError(qErr.message)
        setLoading(false)
        return
      }
      const found = (data || []) as CartCourse[]
      localStorage.setItem(cartKey, JSON.stringify(found.map(c => c.id)))
      setItems(found)
      setLoading(false)
    })()
  }, [cartKey, institute.id])

  const removeItem = (id: string) => {
    const nextIds = items.filter(c => c.id !== id).map(c => c.id)
    localStorage.setItem(cartKey, JSON.stringify(nextIds))
    setItems(prev => prev.filter(c => c.id !== id))
  }

  const subtotal = items.reduce((s, c) => s + (c.price_minor || 0), 0)

  const checkout = async () => {
    setError('')
    setWorking(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push(`/auth/sign-in?as=student&next=${encodeURIComponent(`/store/${institute.slug}/cart`)}`)
        return
      }
      const { data: order, error: orderErr } = await supabase
        .from('orders')
        .insert({
          tenant_id: institute.id,
          buyer_id: user.id,
          status: 'pending',
          subtotal_minor: subtotal,
          total_minor: subtotal,
          currency: 'INR',
        })
        .select('id')
        .single()
      if (orderErr) {
        setError(orderErr.message)
        return
      }
      if (!order) {
        setError('Order could not be created. Please try again.')
        return
      }
      const { error: itemsErr } = await supabase.from('order_items').insert(
        items.map(c => ({
          tenant_id: institute.id,
          order_id: order.id,
          item_type: 'course',
          course_id: c.id,
          title: c.title,
          qty: 1,
          unit_price_minor: c.price_minor || 0,
          total_minor: c.price_minor || 0,
        }))
      )
      if (itemsErr) {
        setError(itemsErr.message)
        return
      }
      localStorage.removeItem(cartKey)
      router.push(`/store/${institute.slug}/cart/success`)
    } finally {
      setWorking(false)
    }
  }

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

      <main className="max-w-6xl mx-auto px-4 py-10">
        <h1 className="text-2xl font-bold">Your cart</h1>
        <p className="text-sm text-[var(--muted)] mt-1">Review your courses before checkout.</p>

        {error && (
          <div className="mt-6 text-sm text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 rounded-[12px] p-3">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-6 space-y-3">
            <div className="card h-20" />
            <div className="card h-20" />
          </div>
        ) : items.length === 0 ? (
          <div className="card p-12 text-center mt-6">
            <div className="w-14 h-14 rounded-full grid place-items-center mx-auto" style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}>
              <BookOpen className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-semibold mt-4">Your cart is empty</h2>
            <p className="text-sm text-[var(--muted)] mt-1">Browse the catalogue and add a course to get started.</p>
            <Link href={`/store/${institute.slug}`} className="inline-flex items-center justify-center mt-6 px-5 h-11 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium">
              Browse courses
            </Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-[1fr_340px] gap-8 mt-6 items-start">
            <div className="card divide-y divide-[var(--border)]">
              {items.map(c => (
                <div key={c.id} className="flex items-center gap-4 p-4">
                  <div className="w-16 h-16 rounded-[12px] shrink-0 grid place-items-center" style={{ background: 'linear-gradient(135deg, var(--brand-soft), var(--info-soft))', color: 'var(--brand)' }}>
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{c.title}</div>
                    <div className="text-xs text-[var(--muted)] mt-0.5">Online course</div>
                  </div>
                  <div className="font-semibold"><Money minor={c.price_minor} currency={c.currency || 'INR'} /></div>
                  <button onClick={() => removeItem(c.id)} className="text-[var(--muted)] hover:text-[var(--danger)] transition-colors p-2" aria-label={`Remove ${c.title} from cart`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <aside className="card p-6 lg:sticky lg:top-24">
              <h2 className="font-semibold">Order summary</h2>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">Subtotal</span>
                  <span><Money minor={subtotal} currency="INR" /></span>
                </div>
              </div>
              <div className="border-t border-[var(--border)] mt-4 pt-4 flex justify-between items-baseline">
                <span className="font-medium">Total</span>
                <span className="text-xl font-bold"><Money minor={subtotal} currency="INR" /></span>
              </div>
              <button
                onClick={checkout}
                disabled={working}
                className="mt-6 w-full h-11 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {working && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                {working ? 'Placing order…' : 'Proceed to checkout'}
              </button>
              <p className="text-xs text-[var(--muted)] mt-3 text-center">You will sign in to continue. You won&apos;t be charged — online payment is coming soon.</p>
            </aside>
          </div>
        )}
      </main>
    </div>
  )
}
