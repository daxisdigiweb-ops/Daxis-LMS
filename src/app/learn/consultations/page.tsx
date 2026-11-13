'use client'

import { Suspense, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { LearnShell } from '@/components/learn/LearnShell'
import { MessageCircle, Clock, CalendarCheck } from 'lucide-react'

type Booking = { id: string; starts_at: string; ends_at: string; status: string; join_url: string | null; session_types: { title: string } | null }
type SType = { id: string; title: string; description: string | null; duration_min: number; price_minor: number; is_active: boolean }

function inr(m: number) { return m === 0 ? 'Free' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(m / 100) }
function fmt(d: string) { return new Date(d).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) }

function ConsultInner() {
  const { user } = useAuth()
  const { currentTenantId } = useTenant()
  const [bookings, setBookings] = useState<Booking[]>([])
  const [types, setTypes] = useState<SType[]>([])
  const [loading, setLoading] = useState(true)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!user || !currentTenantId) return
    ;(async () => {
      const [{ data: bk }, { data: st }] = await Promise.all([
        supabase.from('bookings').select('id, starts_at, ends_at, status, join_url, session_types(title)').eq('learner_id', user.id).order('starts_at', { ascending: false }),
        supabase.from('session_types').select('id, title, description, duration_min, price_minor, is_active').eq('tenant_id', currentTenantId).eq('is_active', true),
      ])
      setBookings((bk as any) || [])
      setTypes((st as SType[]) || [])
      setLoading(false)
    })()
  }, [user, currentTenantId])

  return (
    <>
      <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)] mb-1">1-ON-1</div>
      <h1 className="text-2xl font-bold mb-6">Consultations</h1>

      {loading ? (
        <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="card h-24 skeleton rounded-[16px]" />)}</div>
      ) : (
        <div className="space-y-8">
          {bookings.length > 0 && (
            <section>
              <h2 className="font-semibold mb-3">Your bookings</h2>
              <div className="space-y-3">
                {bookings.map(b => (
                  <div key={b.id} className="card p-4 flex items-center gap-4">
                    <div className="w-11 h-11 rounded-[12px] grid place-items-center bg-[var(--brand)]/10 text-[var(--brand)] flex-none"><CalendarCheck className="w-5 h-5" /></div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{b.session_types?.title || 'Consultation'}</div>
                      <div className="text-sm text-[var(--muted-foreground)]">{fmt(b.starts_at)}</div>
                    </div>
                    <span className="flex-none text-xs px-2.5 py-1 rounded-full bg-[var(--surface-2)] text-[var(--muted-foreground)] capitalize">{b.status.replace(/_/g, ' ')}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="font-semibold mb-3">Book a consultation</h2>
            {types.length === 0 ? (
              <div className="card p-10 text-center">
                <MessageCircle className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
                <h3 className="font-semibold mb-1">No consultations available yet</h3>
                <p className="text-[var(--muted-foreground)]">Your institute hasn&apos;t opened any 1-on-1 slots yet. Check back soon.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {types.map(t => (
                  <div key={t.id} className="card p-5">
                    <div className="font-semibold">{t.title}</div>
                    {t.description && <p className="text-sm text-[var(--muted-foreground)] mt-1 line-clamp-2">{t.description}</p>}
                    <div className="flex items-center gap-3 mt-3 text-sm">
                      <span className="inline-flex items-center gap-1 text-[var(--muted-foreground)]"><Clock className="w-4 h-4" /> {t.duration_min} min</span>
                      <span className="font-semibold">{inr(t.price_minor)}</span>
                    </div>
                    <button onClick={() => setNote(t.id)} className="mt-4 w-full h-10 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90">Book</button>
                    {note === t.id && <p className="mt-2 text-xs text-[var(--muted-foreground)]">Online booking opens once payments go live. For now, contact your institute to schedule.</p>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  )
}

export default function ConsultationsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <LearnShell active="consultations"><ConsultInner /></LearnShell>
    </Suspense>
  )
}
