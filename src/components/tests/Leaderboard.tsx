import { duration, num, type LeaderboardRow } from '@/lib/tests/shared'

/** One table for a test (percentile, time) and for a series (tests taken). */
export function Leaderboard({ rows, staff = false, onOpen }: {
  rows: LeaderboardRow[]
  staff?: boolean
  onOpen?: (attemptId: string) => void
}) {
  if (!rows.length) return <p className="text-sm text-[var(--muted-foreground)]">No one has finished yet.</p>
  const isSeries = rows[0].taken != null
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-[var(--muted-foreground)] border-b border-[var(--border)]">
            <th className="py-2 pr-3 font-medium">Rank</th>
            <th className="py-2 pr-3 font-medium">Student</th>
            <th className="py-2 pr-3 font-medium text-right">Score</th>
            <th className="py-2 pr-3 font-medium text-right">{isSeries ? 'Tests taken' : 'Percentile'}</th>
            {!isSeries && <th className="py-2 pr-3 font-medium text-right">Time</th>}
            {onOpen && <th><span className="sr-only">Answers</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.attempt_id || i} className={`border-b border-[var(--border)] last:border-0 ${r.me ? 'bg-[var(--brand)]/10 font-medium' : ''}`}>
              <td className="py-2.5 pr-3 pl-1 tabular-nums">{r.rank}</td>
              <td className="py-2.5 pr-3">
                {r.name}{r.me && ' (you)'}
                {staff && r.email && <span className="block text-xs text-[var(--muted-foreground)]">{r.email}</span>}
              </td>
              <td className="py-2.5 pr-3 text-right tabular-nums">{num(r.score)}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">{isSeries ? r.taken : num(r.percentile)}</td>
              {!isSeries && <td className="py-2.5 pr-3 text-right tabular-nums whitespace-nowrap">{duration(r.time_spent_sec)}</td>}
              {onOpen && (
                <td className="py-2.5 text-right">
                  {r.attempt_id && <button className="text-[var(--brand)] underline underline-offset-4" onClick={() => onOpen(r.attempt_id!)}>Answers</button>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
