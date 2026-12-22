'use client'

import { useState } from 'react'
import { hasAnswer, num, type NumericKey, type Response } from '@/lib/tests/shared'

export type ReviewItem = {
  id: string; body: string; kind: string; options: string[] | null; correct: number[] | NumericKey
  explanation: string | null; solution_video_url: string | null; section: string | null
  marks: number; response: Response; awarded: number | null; is_correct: boolean | null
}
type Filter = 'all' | 'wrong' | 'skipped' | 'correct'

export const outcome = (r: ReviewItem): Exclude<Filter, 'all'> =>
  !hasAnswer(r.response) ? 'skipped' : r.is_correct ? 'correct' : 'wrong'

const TAG = {
  correct: { text: 'Correct', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  wrong: { text: 'Wrong', cls: 'text-red-700 bg-red-50 border-red-200' },
  skipped: { text: 'Not answered', cls: 'text-[var(--muted-foreground)] bg-[var(--surface-2)] border-[var(--border)]' },
}

/** Every question with the student's answer, the right answer and the explanation. */
export function AttemptReview({ items, mine: ownerLabel = 'Your answer' }: { items: ReviewItem[]; mine?: string }) {
  const [filter, setFilter] = useState<Filter>('all')
  const count = (f: Filter) => (f === 'all' ? items.length : items.filter((r) => outcome(r) === f).length)
  const shown = items.map((r, i) => ({ r, n: i + 1 })).filter(({ r }) => filter === 'all' || outcome(r) === filter)
  const labels: Record<Filter, string> = { all: 'All', wrong: 'Wrong', skipped: 'Not answered', correct: 'Correct' }

  return (
    <section>
      <h2 className="text-lg font-semibold mb-3">Answers</h2>
      <div className="flex gap-2 mb-4 overflow-x-auto">
        {(Object.keys(labels) as Filter[]).map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}
            className={`px-3 h-8 rounded-full text-sm whitespace-nowrap ${filter === f ? 'bg-[var(--brand)] text-white' : 'border border-[var(--border)] bg-[var(--surface)]'}`}>
            {labels[f]} ({count(f)})
          </button>
        ))}
      </div>
      {!shown.length && <p className="text-sm text-[var(--muted-foreground)]">None.</p>}
      <ol className="space-y-4">
        {shown.map(({ r, n }) => {
          const o = outcome(r)
          const key = r.kind === 'numeric' ? (r.correct as NumericKey) : null
          const picked = Array.isArray(r.response) ? r.response : []
          return (
            <li key={r.id} className="card p-5">
              <div className="flex items-center gap-2 flex-wrap text-xs mb-2">
                <span className="font-semibold">Question {n}</span>
                {r.section && <span className="text-[var(--muted-foreground)]">{r.section}</span>}
                <span className={`rounded-full px-2 py-0.5 border ${TAG[o].cls}`}>{TAG[o].text}</span>
                <span className="ml-auto text-[var(--muted-foreground)] tabular-nums">{num(r.awarded ?? 0)} of {num(r.marks)}</span>
              </div>
              <p className="text-sm whitespace-pre-wrap break-words mb-3">{r.body}</p>
              {key ? (
                <p className="text-sm">
                  {ownerLabel}: <b>{typeof r.response === 'number' ? r.response : 'none'}</b> · Correct answer: <b>{key.value}</b>
                  {!!key.tolerance && ` (± ${key.tolerance})`}
                </p>
              ) : (
                <ul className="space-y-2">
                  {(r.options || []).map((text, i) => {
                    const right = (r.correct as number[]).includes(i)
                    const mine = picked.includes(i)
                    return (
                      <li key={i} className={`text-sm rounded-[10px] border px-3 py-2 flex gap-3 justify-between ${right ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : mine ? 'border-red-300 bg-red-50 text-red-900' : 'border-[var(--border)]'}`}>
                        <span className="break-words min-w-0">{text}</span>
                        <span className="text-xs flex-none self-center">{[mine && ownerLabel, right && 'Correct answer'].filter(Boolean).join(' · ')}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
              {r.explanation && <p className="mt-3 text-sm whitespace-pre-wrap break-words bg-[var(--surface-2)] rounded-[10px] p-3"><b>Explanation:</b> {r.explanation}</p>}
              {r.solution_video_url && /^https?:\/\//i.test(r.solution_video_url) && (
                <a className="mt-3 inline-block text-sm text-[var(--brand)] underline" href={r.solution_video_url} target="_blank" rel="noopener noreferrer">Watch the solution</a>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
