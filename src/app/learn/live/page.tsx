'use client'

import { Suspense, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { LearnShell } from '@/components/learn/LearnShell'
import { Video, Calendar, PlayCircle } from 'lucide-react'

type Session = { id: string; title: string; starts_at: string; duration_min: number; join_url: string | null; recording_url: string | null }

function fmt(d: string) {
  return new Date(d).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

function LiveInner() {
  const { user } = useAuth()
  const { currentTenantId } = useTenant()
  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user || !currentTenantId) return
    ;(async () => {
      const { data } = await supabase.from('live_sessions')
        .select('id, title, starts_at, duration_min, join_url, recording_url')
        .eq('tenant_id', currentTenantId).order('starts_at', { ascending: true })
      setSessions((data as Session[]) || [])
      setLoading(false)
    })()
  }, [user, currentTenantId])

  const now = Date.now()
  const upcoming = sessions.filter(s => new Date(s.starts_at).getTime() + s.duration_min * 60000 > now)
  const past = sessions.filter(s => new Date(s.starts_at).getTime() + s.duration_min * 60000 <= now)

  return (
    <>
      <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)] mb-1">LIVE</div>
      <h1 className="text-2xl font-bold mb-6">Live classes</h1>

      {loading ? (
        <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="card h-20 skeleton rounded-[16px]" />)}</div>
      ) : sessions.length === 0 ? (
        <div className="card p-10 text-center">
          <Video className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
          <h2 className="font-semibold mb-1">No live classes scheduled</h2>
          <p className="text-[var(--muted-foreground)]">When your institute schedules a live class, it&apos;ll appear here with a join link.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {upcoming.length > 0 && (
            <section>
              <h2 className="font-semibold mb-3">Upcoming</h2>
              <div className="space-y-3">
                {upcoming.map(s => {
                  const live = new Date(s.starts_at).getTime() <= now
                  return (
                    <div key={s.id} className="card p-4 flex items-center gap-4">
                      <div className="w-11 h-11 rounded-[12px] grid place-items-center bg-[var(--brand)]/10 text-[var(--brand)] flex-none"><Calendar className="w-5 h-5" /></div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{s.title}</div>
                        <div className="text-sm text-[var(--muted-foreground)]">{fmt(s.starts_at)} · {s.duration_min} min</div>
                      </div>
                      {s.join_url ? (
                        <a href={s.join_url} target="_blank" rel="noopener noreferrer" className={`flex-none h-10 px-4 rounded-[12px] text-sm font-medium inline-flex items-center ${live ? 'bg-[var(--brand)] text-white' : 'border border-[var(--border)]'}`}>
                          {live ? 'Join now' : 'Join link'}
                        </a>
                      ) : <span className="text-xs text-[var(--muted-foreground)] flex-none">Link coming soon</span>}
                    </div>
                  )
                })}
              </div>
            </section>
          )}
          {past.length > 0 && (
            <section>
              <h2 className="font-semibold mb-3">Recordings</h2>
              <div className="space-y-3">
                {past.map(s => (
                  <div key={s.id} className="card p-4 flex items-center gap-4">
                    <div className="w-11 h-11 rounded-[12px] grid place-items-center bg-[var(--surface-2)] text-[var(--muted-foreground)] flex-none"><PlayCircle className="w-5 h-5" /></div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{s.title}</div>
                      <div className="text-sm text-[var(--muted-foreground)]">{fmt(s.starts_at)}</div>
                    </div>
                    {s.recording_url
                      ? <a href={s.recording_url} target="_blank" rel="noopener noreferrer" className="flex-none h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm font-medium inline-flex items-center">Watch recording</a>
                      : <span className="text-xs text-[var(--muted-foreground)] flex-none">No recording</span>}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </>
  )
}

export default function LivePage() {
  return (
    <Suspense fallback={<div className="min-h-screen grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <LearnShell active="live"><LiveInner /></LearnShell>
    </Suspense>
  )
}
