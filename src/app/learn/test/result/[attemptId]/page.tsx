'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { LearnShell } from '@/components/learn/LearnShell'
import { Leaderboard } from '@/components/tests/Leaderboard'
import { ResultView, type Result } from '@/components/tests/ResultView'
import { btnPrimary, dateTime, type LeaderboardRow } from '@/lib/tests/shared'

type Data = Result | { state: 'waiting'; title: string; test_id: string; results_at: string } | { state: 'in_progress'; title: string; test_id: string }

export default function ResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>()
  const { user } = useAuth()
  const [data, setData] = useState<Data | null>(null)
  const [rows, setRows] = useState<LeaderboardRow[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    const { data: d, error: e } = await supabase.rpc('test_result', { p_attempt: attemptId })
    if (e) return setError(e.code === '42501' ? 'This result is not available to you.' : "Couldn't load your result.")
    setData(d as Data)
    if ((d as Data).state === 'ready') {
      const { data: b } = await supabase.rpc('test_leaderboard', { p_test: (d as Data).test_id })
      setRows(b?.rows || [])
    }
  }, [attemptId])
  useEffect(() => { if (user) load() }, [user, load])

  return (
    <LearnShell active="tests">
      <div className="max-w-4xl">
        <Link href="/learn/test" className="inline-flex items-center gap-1 text-sm text-[var(--muted-foreground)] mb-3"><ChevronLeft className="w-4 h-4" /> All tests</Link>
        {error && <p role="alert" className="text-sm">{error} <button className="underline" onClick={load}>Try again</button></p>}
        {!data && !error && <p className="text-sm text-[var(--muted-foreground)]">Working out your result…</p>}
        {data && <h1 className="text-2xl font-bold mb-6 break-words">{data.title}</h1>}
        {data?.state === 'waiting' && (
          <div className="card p-6">
            <h2 className="font-semibold mb-1">Your test is submitted</h2>
            <p className="text-sm text-[var(--muted-foreground)]">Scores, ranks and answers come out {dateTime(data.results_at)}.</p>
          </div>
        )}
        {data?.state === 'in_progress' && (
          <div className="card p-6">
            <p className="text-sm mb-4">This test is still in progress.</p>
            <Link href={`/learn/test/${data.test_id}`} className={btnPrimary}>Continue test</Link>
          </div>
        )}
        {data?.state === 'ready' && (
          <ResultView result={data}>
            <section className="card p-5">
              <h2 className="text-lg font-semibold mb-3">Leaderboard</h2>
              <Leaderboard rows={rows} />
              <p className="text-xs text-[var(--muted-foreground)] mt-3">Ranks can change as more students finish. Equal scores share a rank.</p>
            </section>
          </ResultView>
        )}
      </div>
    </LearnShell>
  )
}
