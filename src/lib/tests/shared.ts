/** Types and small helpers shared by the staff and student test screens. */

export type QuestionKind = 'mcq_single' | 'mcq_multi' | 'true_false' | 'numeric'
export type NumericKey = { value: number; tolerance?: number }
/** Option positions for choice questions, a number for numeric ones. */
export type Response = number[] | number | null

export const KIND_LABEL: Record<string, string> = {
  mcq_single: 'Single correct',
  mcq_multi: 'Multiple correct',
  true_false: 'True / False',
  numeric: 'Numeric',
}
export const KINDS = Object.keys(KIND_LABEL) as QuestionKind[]

export type BankQuestion = {
  id: string
  body: string
  kind: string
  options: string[] | null
  correct: number[] | NumericKey | null
  explanation: string | null
  marks: number
  negative_marks: number
  difficulty: string | null
  subject: string | null
  topic: string | null
}
export const BANK_COLUMNS =
  'id, body, kind, options, correct, explanation, marks, negative_marks, difficulty, subject, topic'

export type LeaderboardRow = {
  rank: number
  name: string
  score: number
  max_score?: number
  percentile?: number
  time_spent_sec?: number
  taken?: number
  me: boolean
  attempt_id?: string | null
  email?: string | null
}

export const btn =
  'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[12px] text-sm font-medium transition disabled:opacity-60 disabled:cursor-not-allowed'
export const btnPrimary = `${btn} bg-[var(--brand)] text-white hover:opacity-90`
export const btnPlain = `${btn} border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-2)]`

export function hasAnswer(r: Response | undefined): boolean {
  return Array.isArray(r) ? r.length > 0 : typeof r === 'number'
}

/** 12, 10.75 — never 10.750000001 */
export function num(n: number | null | undefined): string {
  return n == null ? '–' : String(Math.round(Number(n) * 100) / 100)
}

export function duration(sec: number | null | undefined): string {
  if (sec == null) return '–'
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return h ? `${h}h ${m}m` : m ? `${m}m ${s}s` : `${s}s`
}

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
  })
}

/** ISO time -> value for <input type="datetime-local"> in the viewer's time zone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

/** Can the server score this question? Mirrors question_ready() in the database. */
export function isReady(q: Pick<BankQuestion, 'kind' | 'options' | 'correct'>): boolean {
  if (q.kind === 'numeric') {
    return !!q.correct && !Array.isArray(q.correct) && typeof q.correct.value === 'number'
  }
  if (!KINDS.includes(q.kind as QuestionKind)) return false
  return (
    Array.isArray(q.options) && q.options.length >= 2 && q.options.every((o) => typeof o === 'string' && !!o.trim()) &&
    Array.isArray(q.correct) && q.correct.length > 0
  )
}
