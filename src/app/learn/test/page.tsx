'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { FileText } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { LearnShell } from '@/components/learn/LearnShell'
import { btnPlain, btnPrimary, dateTime, num } from '@/lib/tests/shared'

export type MyTest = {
  id: string; title: string; instructions: string | null; minutes: number; opens_at: string | null; closes_at: string | null
  max_attempts: number; series_id: string | null; series_title: string | null; course_title: string | null
  questions: number; max_score: number; can_take: boolean; results_out: boolean
  attempts: { id: string; no: number; status: string; score: number | null }[]
}

export default function MyTestsPage() {
  const { user } = useAuth()
  const { currentTenantId } = useTenant()
  const [tests, setTests] = useState<MyTest[] | null>(null)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    if (!user || !currentTenantId) return
    setError(false)
    const { data, error: e } = await supabase.rpc('my_tests', { p_tenant: currentTenantId })
    if (e) setError(true)
    else setTests(data as MyTest[])
  }, [user, currentTenantId])
  useEffect(() => { load() }, [load])

  const series = [...new Map((tests || []).filter((t) => t.series_id && t.attempts.some((a) => a.status !== 'in_progress')).map((t) => [t.series_id!, t.series_title!]))]

  return (
    <LearnShell active="tests">
      <h1 className="text-2xl font-bold mb-6">Tests</h1>
      {error ? (
        <p className="text-sm">Couldn&apos;t load your tests. <button className="underline" onClick={load}>Try again</button></p>
      ) : !tests ? (
        <div className="space-y-3" aria-label="Loading">{[0, 1].map((i) => <div key={i} className="h-24 rounded-[16px] bg-[var(--surface-2)] animate-pulse" />)}</div>
      ) : !tests.length ? (
        <div className="card p-10 text-center">
          <FileText className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
          <h2 className="font-semibold mb-1">No tests yet</h2>
          <p className="text-[var(--muted-foreground)] text-sm">When your institute publishes a test for you, it appears here.</p>
        </div>
      ) : (
        <>
          {series.length > 0 && (
            <div className="flex gap-2 flex-wrap mb-5">
              {series.map(([id, title]) => <Link key={id} href={`/learn/test/series/${id}`} className={btnPlain}>{title}: overall rank</Link>)}
            </div>
          )}
          <ul className="space-y-3">{tests.map((t) => <TestCard key={t.id} t={t} />)}</ul>
        </>
      )}
    </LearnShell>
  )
}

function TestCard({ t }: { t: MyTest }) {
  const now = new Date()
  const open = t.attempts.find((a) => a.status === 'in_progress')
  const done = t.attempts.filter((a) => a.status !== 'in_progress')
  const last = done[done.length - 1]
  const early = !!t.opens_at && new Date(t.opens_at) > now
  const closed = !!t.closes_at && new Date(t.closes_at) <= now
  const canStart = t.can_take && !early && !closed && (!!open || t.attempts.length < t.max_attempts)
  const note = open ? 'In progress: your time is running'
    : early ? `Opens ${dateTime(t.opens_at)}`
    : last && !t.results_out ? `Submitted. Results come out ${dateTime(t.closes_at)}`
    : last ? `Your score: ${num(last.score)} / ${num(t.max_score)}`
    : closed ? 'Closed. You did not take this test.'
    : t.closes_at ? `Closes ${dateTime(t.closes_at)}` : 'Open now'
  return (
    <li className="card p-4 flex items-center gap-3 flex-wrap">
      <div className="flex-1 min-w-[12rem]">
        <div className="font-medium break-words">{t.title}</div>
        <div className="text-sm text-[var(--muted-foreground)]">
          {[t.series_title, t.course_title, `${t.questions} questions`, `${t.minutes} min`, `${num(t.max_score)} marks`].filter(Boolean).join(' · ')}
        </div>
        <div className={`text-sm mt-1 ${open ? 'text-[var(--brand)] font-medium' : ''}`}>{note}</div>
      </div>
      {last && t.results_out && <Link href={`/learn/test/result/${last.id}`} className={btnPlain}>Result and rank</Link>}
      {canStart && <Link href={`/learn/test/${t.id}`} className={btnPrimary}>{open ? 'Continue' : done.length ? 'Take again' : 'Start'}</Link>}
    </li>
  )
}
