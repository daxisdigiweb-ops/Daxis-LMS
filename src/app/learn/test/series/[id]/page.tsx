'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { LearnShell } from '@/components/learn/LearnShell'
import { Leaderboard } from '@/components/tests/Leaderboard'
import { num, type LeaderboardRow } from '@/lib/tests/shared'

type Board = { title: string; tests: number; max_score: number | null; takers: number; rows: LeaderboardRow[] }

export default function SeriesPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const [board, setBoard] = useState<Board | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!user) return
    supabase.rpc('series_leaderboard', { p_series: id }).then(({ data, error: e }) => (e ? setError(true) : setBoard(data as Board)))
  }, [user, id])

  return (
    <LearnShell active="tests">
      <div className="max-w-4xl">
        <Link href="/learn/test" className="inline-flex items-center gap-1 text-sm text-[var(--muted-foreground)] mb-3"><ChevronLeft className="w-4 h-4" /> All tests</Link>
        {error && <p role="alert" className="text-sm">The overall rank isn&apos;t available to you yet.</p>}
        {!board && !error && <p className="text-sm text-[var(--muted-foreground)]">Loading…</p>}
        {board && (
          <>
            <h1 className="text-2xl font-bold break-words">{board.title}</h1>
            <p className="text-sm text-[var(--muted-foreground)] mt-1 mb-6">
              Overall rank from {board.tests} {board.tests === 1 ? 'test' : 'tests'}, {num(board.max_score)} marks. {board.takers} {board.takers === 1 ? 'student' : 'students'} so far.
            </p>
            <div className="card p-5">
              {board.tests ? <Leaderboard rows={board.rows} /> : <p className="text-sm">Results aren&apos;t out for any test in this series yet.</p>}
            </div>
            <p className="text-xs text-[var(--muted-foreground)] mt-3">First attempts only. A test you skip counts as zero.</p>
          </>
        )}
      </div>
    </LearnShell>
  )
}
