import { AttemptReview, outcome, type ReviewItem } from './AttemptReview'
import { duration, num } from '@/lib/tests/shared'

export type Result = {
  state: 'ready'; test_id: string; title: string; attempt_no: number; score: number; max_score: number
  time_spent_sec: number; auto_submitted: boolean; rank: number | null; percentile: number | null; takers: number
  student: string | null; review: ReviewItem[]
}

/** Score, rank and section totals for one attempt, then every answer. */
export function ResultView({ result: r, children }: { result: Result; children?: React.ReactNode }) {
  const count = (o: string) => r.review.filter((i) => outcome(i) === o).length
  const sections = [...new Set(r.review.map((i) => i.section))]
  const facts: [string, string][] = [
    ['Rank', r.rank ? `${r.rank} of ${r.takers}` : 'Not ranked'],
    ['Percentile', num(r.percentile)],
    ['Correct', String(count('correct'))],
    ['Wrong', String(count('wrong'))],
    ['Not answered', String(count('skipped'))],
    ['Time taken', duration(r.time_spent_sec)],
  ]
  return (
    <div className="space-y-6">
      <section className="card p-6">
        <p className="text-sm text-[var(--muted-foreground)]">Score</p>
        <p className="text-4xl font-bold tabular-nums">{num(r.score)}<span className="text-lg font-medium text-[var(--muted-foreground)]"> / {num(r.max_score)}</span></p>
        <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mt-5">
          {facts.map(([k, v]) => <div key={k}><dt className="text-xs text-[var(--muted-foreground)]">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}
        </dl>
        {r.auto_submitted && <p className="text-sm text-[var(--muted-foreground)] mt-4">Time ran out, so this was submitted automatically.</p>}
        {!r.rank && <p className="text-sm text-[var(--muted-foreground)] mt-4">Only the first attempt counts for the rank.</p>}
      </section>
      {sections.length > 1 && (
        <section className="card p-5">
          <h2 className="font-semibold mb-3">By section</h2>
          <ul className="divide-y divide-[var(--border)]">
            {sections.map((s) => {
              const items = r.review.filter((i) => i.section === s)
              return (
                <li key={s || '-'} className="py-2 flex justify-between text-sm">
                  <span>{s || 'Other questions'}</span>
                  <span className="tabular-nums">{num(items.reduce((t, i) => t + Number(i.awarded || 0), 0))} / {num(items.reduce((t, i) => t + Number(i.marks), 0))}</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {children}
      <AttemptReview items={r.review} mine={r.student != null ? "Student's answer" : undefined} />
    </div>
  )
}
