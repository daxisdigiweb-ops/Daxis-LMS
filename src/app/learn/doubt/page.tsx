'use client'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { MessageCircleQuestion, Send, Loader2, Sparkles, ChevronLeft } from 'lucide-react'
import { toast } from 'sonner'
import { LearnShell } from '@/components/learn/LearnShell'
import { DoubtThread } from '@/components/doubts/DoubtThread'
import { RichText } from '@/components/doubts/RichText'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { notifyDoubtEvent } from '@/lib/doubts/data'
import { STATUS_CLASS, STATUS_LABEL, type DoubtStatus } from '@/lib/doubts/types'
import { fadeUp } from '@/lib/motion'

type DoubtListItem = {
  id: string
  body: string
  status: DoubtStatus
  created_at: string
  course_title: string | null
  reply_count: number
  last_staff_reply_at: string | null
  last_reply_at: string | null
}

const inputCls =
  'w-full border border-[var(--border)] rounded-[12px] h-11 px-3 bg-[var(--bg)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30 text-sm'

const textareaCls =
  'w-full border border-[var(--border)] rounded-[12px] px-3 py-2.5 bg-[var(--bg)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30 text-sm min-h-[90px] resize-y'

/** localStorage is best-effort: private mode / quota errors must never break the page */
function readSeen(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeSeen(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* ignore */
  }
}

function timeAgo(d: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(d).getTime()) / 1000))
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const days = Math.floor(h / 24)
  if (days < 30) return `${days}d ago`
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

function DoubtsInner() {
  const { user } = useAuth()
  const { currentTenantId } = useTenant()
  const searchParams = useSearchParams()

  const [items, setItems] = useState<DoubtListItem[]>([])
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [openId, setOpenId] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [body, setBody] = useState('')
  const [courseId, setCourseId] = useState('')
  const [sending, setSending] = useState(false)

  const load = useCallback(async () => {
    if (!user || !currentTenantId) return
    setLoading(true)
    try {
      const { data: rows } = await supabase
        .from('doubts')
        .select('id, body, status, created_at, course_id')
        .eq('tenant_id', currentTenantId)
        .eq('asked_by', user.id)
        .order('created_at', { ascending: false })

      const list = (rows || []) as any[]
      const ids = list.map(d => d.id)

      const [repliesRes, coursesRes] = await Promise.all([
        ids.length
          ? supabase
              .from('doubt_replies')
              .select('id, doubt_id, created_at, author_id, is_internal_note')
              .in('doubt_id', ids)
          : Promise.resolve({ data: [] as any[] }),
        supabase.from('courses').select('id, title').eq('tenant_id', currentTenantId),
      ])

      const replies = (repliesRes.data || []) as any[]
      const courseTitle = new Map<string, string>()
      ;(coursesRes.data || []).forEach((c: any) => courseTitle.set(c.id, c.title))

      const out: DoubtListItem[] = list.map(d => {
        const mine = replies.filter(r => r.doubt_id === d.id)
        const staff = mine.filter(r => r.author_id !== user.id && !r.is_internal_note)
        const lastStaff = staff.map(r => r.created_at).sort().pop() || null
        const lastAny = mine.map(r => r.created_at).sort().pop() || null
        return {
          id: d.id,
          body: d.body,
          status: (d.status || 'open') as DoubtStatus,
          created_at: d.created_at,
          course_title: d.course_id ? courseTitle.get(d.course_id) || null : null,
          reply_count: mine.filter(r => !r.is_internal_note).length,
          last_staff_reply_at: lastStaff,
          last_reply_at: lastAny,
        }
      })

      setItems(out)
      setCourses((coursesRes.data || []) as { id: string; title: string }[])
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [user, currentTenantId])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!loading) fadeUp('.learn-doubt-row', 0.03)
  }, [loading])

  // deep link from a notification
  useEffect(() => {
    const d = searchParams.get('d')
    if (d) {
      setOpenId(d)
      markSeen(d)
    }
  }, [searchParams])

  const hasNewAnswer = (d: DoubtListItem) => {
    if (!d.last_staff_reply_at) return false
    const seen = readSeen(`doubt:seen:${d.id}`)
    if (!seen) return true
    return new Date(d.last_staff_reply_at).getTime() > new Date(seen).getTime()
  }

  const markSeen = (id: string) => {
    writeSeen(`doubt:seen:${id}`, new Date().toISOString())
    // badges are derived from localStorage, so a re-render refreshes them
    setItems(prev => [...prev])
  }

  const ask = async () => {
    if (!user || !currentTenantId || !body.trim()) return
    setSending(true)
    try {
      const { data, error } = await supabase
        .from('doubts')
        .insert({
          tenant_id: currentTenantId,
          asked_by: user.id,
          course_id: courseId || null,
          body: body.trim(),
          status: 'open',
        })
        .select('id')
        .maybeSingle()
      if (error) throw error
      setBody('')
      setCourseId('')
      await load()
      toast.success('Doubt sent to your institute')
      if (data?.id) {
        // the student has seen their own question, so only later staff
        // answers should light up the "New answer" badge
        writeSeen(`doubt:seen:${data.id as string}`, new Date().toISOString())
        await notifyDoubtEvent('new_doubt', data.id as string)
      }
    } catch (e: any) {
      toast.error(e?.message || 'Could not send your doubt')
    } finally {
      setSending(false)
      setAsking(false)
    }
  }

  const openCount = useMemo(() => items.filter(d => d.status === 'open').length, [items])

  if (openId) {
    return (
      <>
        <button
          onClick={() => {
            markSeen(openId)
            setOpenId(null)
          }}
          className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition mb-4"
        >
          <ChevronLeft className="w-4 h-4" /> Back to my doubts
        </button>
        <DoubtThread doubtId={openId} scope="student" isStaff={false} canAssign={false} />
      </>
    )
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-5">
        <div className="text-[11px] uppercase tracking-wide text-[var(--brand)] mb-1 flex items-center gap-1.5">
          <MessageCircleQuestion className="w-3.5 h-3.5" /> Q&amp;A
        </div>
        <h1 className="text-2xl font-bold">My Doubts</h1>
        <p className="text-sm text-[var(--muted)] mt-1">
          Ask a question and follow the conversation with your institute.
          {openCount > 0 && ` ${openCount} ${openCount === 1 ? 'doubt is' : 'doubs are'} still open.`}
        </p>
      </div>

      {/* Ask */}
      <div className="card p-4 mb-5">
        {!asking ? (
          <button
            onClick={() => setAsking(true)}
            className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 transition"
          >
            <MessageCircleQuestion className="w-4 h-4" /> Ask a new doubt
          </button>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="text-xs text-[var(--muted-foreground)] block mb-1.5">Course (optional)</label>
              <select value={courseId} onChange={e => setCourseId(e.target.value)} className={inputCls}>
                <option value="">General question</option>
                {courses.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-[var(--muted-foreground)] block mb-1.5">Your question</label>
              <textarea
                value={body}
                onChange={e => setBody(e.target.value)}
                rows={4}
                placeholder="Describe what you are stuck on…"
                className={textareaCls}
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => {
                  setAsking(false)
                  setBody('')
                }}
                className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition"
              >
                Cancel
              </button>
              <button
                onClick={ask}
                disabled={sending || !body.trim()}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 transition disabled:opacity-60"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Send doubt
              </button>
            </div>
          </div>
        )}
      </div>

      {/* List */}
      {loading ? (
        <div className="card divide-y divide-[var(--border)] overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 skeleton" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="card p-10 text-center">
          <MessageCircleQuestion className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
          <h2 className="font-semibold mb-1">No doubts yet</h2>
          <p className="text-sm text-[var(--muted-foreground)]">
            When something is unclear, ask your instructor here — you will get the answer in this thread.
          </p>
        </div>
      ) : (
        <div className="card divide-y divide-[var(--border)] overflow-hidden">
          {items.map(d => {
            const isNew = hasNewAnswer(d)
            return (
              <button
                key={d.id}
                onClick={() => {
                  setOpenId(d.id)
                  markSeen(d.id)
                }}
                className="learn-doubt-row w-full text-left p-4 hover:bg-[var(--surface-2)]/60 transition"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 border ${STATUS_CLASS[d.status]}`}>
                    {STATUS_LABEL[d.status]}
                  </span>
                  {d.course_title && (
                    <span className="text-[11px] text-[var(--muted-foreground)] truncate max-w-[220px]">{d.course_title}</span>
                  )}
                  {isNew && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[var(--success-soft)] text-[var(--success)] border border-[color-mix(in_srgb,var(--success)_30%,transparent)]">
                      <Sparkles className="w-3 h-3" /> New answer
                    </span>
                  )}
                  <span className="text-[11px] text-[var(--muted-foreground)] ml-auto">{timeAgo(d.created_at)}</span>
                </div>
                <div className="mt-2 text-sm line-clamp-2">
                  <RichText text={d.body} />
                </div>
                <div className="text-[11px] text-[var(--muted-foreground)] mt-1.5">
                  {d.reply_count} {d.reply_count === 1 ? 'reply' : 'replies'}
                  {d.last_staff_reply_at && ` · last answer ${timeAgo(d.last_staff_reply_at)}`}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function LearnDoubtsPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <LearnShell active="doubts">
        <DoubtsInner />
      </LearnShell>
    </Suspense>
  )
}
