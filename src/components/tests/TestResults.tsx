'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ChevronLeft } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { btnPlain, num, type LeaderboardRow } from '@/lib/tests/shared'
import { Leaderboard } from './Leaderboard'
import { ResultView, type Result } from './ResultView'
import { Loading } from './TestsManager'

type Board = { title: string; takers: number; rows: LeaderboardRow[] }

function csvCell(value: unknown): string {
  const text = String(value ?? '')
  // A leading = + - @ would run as a formula in Excel. Real numbers are safe.
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** Staff view: everyone's rank, and each student's answers. */
export function TestResults({ id, base }: { id: string; base: string }) {
  const [board, setBoard] = useState<Board | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<Result | null>(null)

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.rpc('test_leaderboard', { p_test: id })
    if (e) setError(e.message)
    else setBoard(data as Board)
  }, [id])
  useEffect(() => { load() }, [load])

  const show = async (attemptId: string) => {
    const { data, error: e } = await supabase.rpc('test_result', { p_attempt: attemptId })
    if (e) return toast.error(e.message)
    setOpen(data as Result)
    window.scrollTo(0, 0)
  }
  const download = () => {
    if (!board) return
    const lines = [['Rank', 'Student', 'Email', 'Score', 'Out of', 'Percentile', 'Minutes'],
      ...board.rows.map((r) => [r.rank, r.name, r.email, Number(r.score), Number(r.max_score), Number(r.percentile), num((r.time_spent_sec || 0) / 60)])]
    const url = URL.createObjectURL(new Blob(['\ufeff' + lines.map((l) => l.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${board.title.replace(/[^\p{L}\p{N} _-]/gu, '')} results.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (error) return <p className="text-[var(--danger)]">{error}</p>
  if (!board) return <Loading />
  if (open) {
    return (
      <>
        <button className="inline-flex items-center gap-1 text-sm text-[var(--muted-foreground)] mb-3" onClick={() => setOpen(null)}><ChevronLeft className="w-4 h-4" /> All results</button>
        <h1 className="text-2xl font-bold mb-6">{open.student || 'Student'}: {open.title}</h1>
        <ResultView result={open} />
      </>
    )
  }
  return (
    <>
      <Link href={`${base}/${id}/edit`} className="inline-flex items-center gap-1 text-sm text-[var(--muted-foreground)] mb-3"><ChevronLeft className="w-4 h-4" /> Edit test</Link>
      <div className="flex items-start gap-3 flex-wrap mb-6">
        <div className="flex-1 min-w-[14rem]">
          <h1 className="text-2xl font-bold">{board.title}</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">{board.takers} {board.takers === 1 ? 'student has' : 'students have'} finished. First attempts only.</p>
        </div>
        {board.rows.length > 0 && <button className={btnPlain} onClick={download}>Download for Excel</button>}
      </div>
      <div className="card p-5"><Leaderboard rows={board.rows} staff onOpen={show} /></div>
    </>
  )
}
