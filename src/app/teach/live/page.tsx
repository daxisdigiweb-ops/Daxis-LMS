'use client'

import { Suspense, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { TeachShell } from '@/components/teach/TeachShell'
import LiveModal from '@/components/teach/live-modal'
import { fmtDateTime, ConfirmButton } from '@/components/teach/bits'
import { fadeUp } from '@/lib/motion'
import { Calendar, Video, Plus, Pencil, Trash2, ExternalLink } from 'lucide-react'

type Session = {
  id: string
  title: string
  starts_at: string
  duration_min: number | null
  join_url: string | null
  recording_url: string | null
  course_id: string | null
}

function LiveInner() {
  const { user } = useAuth()
  const { currentTenant } = useTenant()
  const [sessions, setSessions] = useState<Session[]>([])
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Session | null>(null)

  const load = async () => {
    if (!user || !currentTenant) return
    const tid = currentTenant.id
    const [{ data: sess }, { data: crs }] = await Promise.all([
      supabase.from('live_sessions').select('id, title, starts_at, duration_min, join_url, recording_url, course_id').eq('tenant_id', tid).order('starts_at', { ascending: false }),
      supabase.from('courses').select('id, title').eq('tenant_id', tid).order('title'),
    ])
    setSessions((sess as Session[]) || [])
    setCourses(crs || [])
    setLoading(false)
  }

  useEffect(() => {
    if (!user || !currentTenant) return
    load()
  }, [user, currentTenant])

  useEffect(() => { if (!loading) fadeUp('.teach-reveal', 0.06) }, [loading])

  const del = async (s: Session) => {
    const { error } = await supabase.from('live_sessions').delete().eq('id', s.id)
    if (error) { toast.error(error.message); return }
    toast.success('Class deleted')
    load()
  }

  const now = Date.now()
  const upcoming = sessions.filter(s => new Date(s.starts_at).getTime() + (s.duration_min || 0) * 60000 >= now).sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())
  const past = sessions.filter(s => new Date(s.starts_at).getTime() + (s.duration_min || 0) * 60000 < now)
  const courseTitle = (id: string | null) => courses.find(c => c.id === id)?.title

  const Row = ({ s, isPast }: { s: Session; isPast: boolean }) => (
    <div className="flex items-center gap-4 p-4">
      <div className={`w-11 h-11 rounded-[12px] grid place-items-center flex-none ${isPast ? 'bg-[var(--surface-2)] text-[var(--muted-foreground)]' : 'bg-[var(--brand)]/10 text-[var(--brand)]'}`}>
        {isPast ? <Video className="w-5 h-5" /> : <Calendar className="w-5 h-5" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-medium truncate">{s.title}</div>
        <div className="text-sm text-[var(--muted-foreground)] truncate">
          {fmtDateTime(s.starts_at)} · {s.duration_min || 60} min{courseTitle(s.course_id) ? ` · ${courseTitle(s.course_id)}` : ''}
        </div>
      </div>
      <div className="flex items-center gap-2 flex-none">
        {s.join_url && !isPast && (
          <a href={s.join_url} target="_blank" rel="noopener noreferrer" className="h-9 px-3 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition">
            Join <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
        {s.recording_url && isPast && (
          <a href={s.recording_url} target="_blank" rel="noopener noreferrer" className="h-9 px-3 rounded-[12px] border border-[var(--border)] text-sm font-medium inline-flex items-center gap-1.5 hover:bg-[var(--surface-2)] transition">
            Recording <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
        <button onClick={() => { setEditing(s); setModalOpen(true) }} className="h-9 w-9 grid place-items-center rounded-[12px] border border-[var(--border)] hover:bg-[var(--surface-2)] transition" aria-label={`Edit ${s.title}`}>
          <Pencil className="w-4 h-4" />
        </button>
        <ConfirmButton title="Delete live class?" description={`\u201C${s.title}\u201D will be permanently removed.`} onConfirm={() => del(s)}>
          <button className="h-9 w-9 grid place-items-center rounded-[12px] border border-[var(--border)] text-[var(--danger)] hover:bg-[var(--danger-bg)] transition" aria-label={`Delete ${s.title}`}>
            <Trash2 className="w-4 h-4" />
          </button>
        </ConfirmButton>
      </div>
    </div>
  )

  return (
    <>
      <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)] mb-1 teach-reveal">SCHEDULE</div>
          <h1 className="text-2xl font-bold teach-reveal">Live classes</h1>
        </div>
        <button onClick={() => { setEditing(null); setModalOpen(true) }} className="teach-reveal inline-flex items-center gap-2 h-10 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 transition">
          <Plus className="w-4 h-4" /> Schedule class
        </button>
      </div>

      {currentTenant && <LiveModal open={modalOpen} onOpenChange={setModalOpen} tenantId={currentTenant.id} session={editing} courses={courses} onSaved={load} />}

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <div key={i} className="card h-20 skeleton rounded-[16px]" />)}
        </div>
      ) : sessions.length === 0 ? (
        <div className="card p-10 text-center teach-reveal">
          <Video className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
          <h2 className="font-semibold mb-1">No live classes yet</h2>
          <p className="text-sm text-[var(--muted-foreground)] mb-5">Schedule a class and share the join link with your students.</p>
          <button onClick={() => { setEditing(null); setModalOpen(true) }} className="inline-flex items-center gap-2 h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium">
            <Plus className="w-4 h-4" /> Schedule class
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {upcoming.length > 0 && (
            <section className="teach-reveal">
              <h2 className="font-semibold mb-3">Upcoming</h2>
              <div className="card divide-y divide-[var(--border)] overflow-hidden">
                {upcoming.map(s => <Row key={s.id} s={s} isPast={false} />)}
              </div>
            </section>
          )}
          {past.length > 0 && (
            <section className="teach-reveal">
              <h2 className="font-semibold mb-3">Past</h2>
              <div className="card divide-y divide-[var(--border)] overflow-hidden">
                {past.map(s => <Row key={s.id} s={s} isPast />)}
              </div>
            </section>
          )}
        </div>
      )}
    </>
  )
}

export default function TeachLivePage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <TeachShell active="live"><LiveInner /></TeachShell>
    </Suspense>
  )
}
