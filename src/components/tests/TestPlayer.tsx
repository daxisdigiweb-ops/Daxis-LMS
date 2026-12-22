'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { ConfirmButton } from '@/components/admin/bits'
import { btnPlain, btnPrimary, hasAnswer, KIND_LABEL, num, type Response } from '@/lib/tests/shared'

type Question = {
  id: string; body: string; kind: string; options: string[] | null; marks: number; negative_marks: number
  section: string | null; response: Response; marked: boolean; seq: number
}
export type Paper = { attempt_id: string; title: string; seconds_left: number; questions: Question[] }
type Answer = { response: Response; marked: boolean }

const CLOSED = 'P0002' // the server has already closed this attempt

const clock = (s: number) =>
  [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':')

export function TestPlayer({ paper, onDone }: { paper: Paper; onDone: () => void }) {
  const { questions, attempt_id: attemptId } = paper
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, Answer>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, { response: q.response, marked: q.marked }])))
  const [seen, setSeen] = useState<Set<string>>(() => new Set(questions.filter((q) => q.seq > 0).map((q) => q.id)))
  const [left, setLeft] = useState(paper.seconds_left)
  const [unsaved, setUnsaved] = useState(0)
  const [offline, setOffline] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  // Answers waiting to reach the server. Only the newest one per question matters.
  const queue = useRef(new Map<string, Answer & { seq: number }>())
  const lastSeq = useRef(Math.max(0, ...questions.map((q) => q.seq)))
  const flushing = useRef<Promise<void> | null>(null)
  const finished = useRef(false)
  const submitted = useRef(false)

  const finish = useCallback(() => {
    if (finished.current) return
    finished.current = true
    onDone()
  }, [onDone])

  const flush = useCallback((): Promise<void> => {
    if (flushing.current) return flushing.current
    const work = (async () => {
      while (queue.current.size) {
        const [questionId, a] = queue.current.entries().next().value!
        const { error } = await supabase.rpc('save_answer', {
          p_attempt: attemptId, p_question: questionId, p_response: a.response, p_marked: a.marked, p_seq: a.seq,
        })
        if (error?.code === CLOSED) { queue.current.clear(); setUnsaved(0); finish(); return }
        if (error) { setOffline(true); return } // stays queued, retried below
        setOffline(false)
        // Keep it queued if the student changed this answer while it was saving.
        if (queue.current.get(questionId)?.seq === a.seq) queue.current.delete(questionId)
        setUnsaved(queue.current.size)
      }
    })().finally(() => { flushing.current = null })
    flushing.current = work
    return work
  }, [attemptId, finish])

  const submit = useCallback(async () => {
    if (submitted.current) return
    submitted.current = true
    setSubmitting(true)
    setSubmitError('')
    await flush()
    if (queue.current.size) await flush() // an answer given while the first flush was ending
    if (finished.current) return
    if (queue.current.size) {
      submitted.current = false
      setSubmitting(false)
      setSubmitError("Your last answers haven't been saved yet. Check your connection and submit again.")
      return
    }
    const { error } = await supabase.rpc('submit_test', { p_attempt: attemptId })
    if (error) {
      submitted.current = false
      setSubmitting(false)
      setSubmitError("Couldn't submit. Check your connection and try again.")
      return
    }
    finish()
  }, [attemptId, flush, finish])

  // The clock follows elapsed time, so a sleeping tab or phone catches up.
  useEffect(() => {
    const end = Date.now() + paper.seconds_left * 1000
    const tick = () => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000)))
    const timer = setInterval(tick, 500)
    return () => clearInterval(timer)
  }, [paper.seconds_left])

  const timeUp = left === 0
  useEffect(() => {
    if (!timeUp) return
    submit()
    // Keeps trying while offline. The server also closes the attempt by itself.
    const retry = setInterval(submit, 5000)
    return () => clearInterval(retry)
  }, [timeUp, submit])

  useEffect(() => {
    const retry = setInterval(() => { if (queue.current.size) flush() }, 4000)
    const warn = (e: BeforeUnloadEvent) => { if (queue.current.size) e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => { clearInterval(retry); window.removeEventListener('beforeunload', warn) }
  }, [flush])

  const q = questions[index]
  useEffect(() => { setSeen((s) => (s.has(q.id) ? s : new Set(s).add(q.id))) }, [q.id])

  const change = (patch: Partial<Answer>) => {
    if (submitting || timeUp) return
    const next = { ...answers[q.id], ...patch }
    setAnswers((all) => ({ ...all, [q.id]: next }))
    lastSeq.current = Math.max(Date.now(), lastSeq.current + 1)
    queue.current.set(q.id, { ...next, seq: lastSeq.current })
    setUnsaved(queue.current.size)
    flush()
  }

  const a = answers[q.id]
  const picked = Array.isArray(a.response) ? a.response : []
  const pick = (i: number) => change({
    response: q.kind === 'mcq_multi' ? (picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i].sort((x, y) => x - y)) : [i],
  })
  const answered = questions.filter((x) => hasAnswer(answers[x.id].response)).length
  const markedCount = questions.filter((x) => answers[x.id].marked).length
  const go = (i: number) => { setIndex(i); window.scrollTo(0, 0) }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <header className="sticky top-0 z-10 bg-[var(--surface)] border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-4">
          <div className="flex-1 min-w-0">
            <div className="font-semibold truncate">{paper.title}</div>
            <div role="status" className={`text-xs ${offline ? 'text-[var(--danger)]' : 'text-[var(--muted-foreground)]'}`}>
              {offline ? 'Not saved yet. Retrying…' : unsaved ? 'Saving…' : 'All answers saved'}
            </div>
          </div>
          <div role="timer" aria-label="Time left" className={`font-mono text-lg font-semibold tabular-nums ${left <= 300 ? 'text-[var(--danger)]' : ''}`}>{clock(left)}</div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-4 grid lg:grid-cols-[1fr_19rem] gap-4 items-start">
        <main className="card p-5 min-w-0">
          <div className="flex items-baseline gap-x-3 gap-y-1 flex-wrap text-sm mb-4">
            <h1 className="font-semibold">Question {index + 1} of {questions.length}</h1>
            {q.section && <span className="text-[var(--muted-foreground)]">{q.section}</span>}
            <span className="text-[var(--muted-foreground)]">{KIND_LABEL[q.kind]}</span>
            <span className="ml-auto text-[var(--muted-foreground)] tabular-nums">+{num(q.marks)}{q.negative_marks > 0 && ` / −${num(q.negative_marks)}`}</span>
          </div>
          <p className="whitespace-pre-wrap break-words mb-5">{q.body}</p>

          {q.kind === 'numeric' ? (
            <NumberAnswer key={q.id} value={typeof a.response === 'number' ? a.response : null} onChange={(response) => change({ response })} />
          ) : (
            <fieldset className="space-y-3">
              <legend className="sr-only">{q.kind === 'mcq_multi' ? 'Choose every correct option' : 'Choose one option'}</legend>
              {q.kind === 'mcq_multi' && <p className="text-sm text-[var(--muted-foreground)]">Choose every correct option.</p>}
              {(q.options || []).map((text, i) => (
                <label key={i} className={`flex items-center gap-3 border rounded-[12px] p-3.5 cursor-pointer ${picked.includes(i) ? 'border-[var(--brand)] bg-[var(--brand)]/5' : 'border-[var(--border)]'}`}>
                  <input type={q.kind === 'mcq_multi' ? 'checkbox' : 'radio'} name={q.id} className="w-4 h-4 flex-none" checked={picked.includes(i)} onChange={() => pick(i)} />
                  <span className="text-sm break-words min-w-0">{text}</span>
                </label>
              ))}
            </fieldset>
          )}

          <div className="flex gap-2 flex-wrap mt-6">
            <button className={btnPlain} disabled={index === 0} onClick={() => go(index - 1)}>Previous</button>
            <button className={btnPlain} disabled={!hasAnswer(a.response)} onClick={() => change({ response: null })}>Clear answer</button>
            <button className={btnPlain} aria-pressed={a.marked} onClick={() => change({ marked: !a.marked })}>{a.marked ? 'Remove review mark' : 'Mark for review'}</button>
            <button className={`${btnPrimary} ml-auto`} disabled={index === questions.length - 1} onClick={() => go(index + 1)}>Next</button>
          </div>
        </main>

        <aside className="card p-5">
          <h2 className="font-semibold mb-1">Questions</h2>
          <p className="text-sm text-[var(--muted-foreground)] mb-3">{answered} answered, {questions.length - answered} left{markedCount > 0 && `, ${markedCount} marked`}</p>
          <div className="grid grid-cols-8 sm:grid-cols-10 lg:grid-cols-6 gap-2 max-h-72 overflow-y-auto p-0.5">
            {questions.map((x, i) => {
              const done = hasAnswer(answers[x.id].response)
              const marked = answers[x.id].marked
              const state = [done ? 'answered' : seen.has(x.id) ? 'not answered' : 'not opened', marked && 'marked for review'].filter(Boolean).join(', ')
              const cls = marked ? 'bg-violet-600 text-white' : done ? 'bg-emerald-600 text-white' : seen.has(x.id) ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-[var(--surface-2)]'
              return (
                <button key={x.id} aria-label={`Question ${i + 1}, ${state}`} aria-current={i === index || undefined} onClick={() => go(i)}
                  className={`relative h-9 rounded-[8px] text-xs tabular-nums ${cls} ${i === index ? 'ring-2 ring-offset-1 ring-[var(--foreground)]' : ''}`}>
                  {i + 1}
                  {marked && done && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-white" />}
                </button>
              )
            })}
          </div>
          <ul className="grid grid-cols-2 gap-1.5 mt-4 text-xs text-[var(--muted-foreground)]">
            {[['bg-emerald-600', 'Answered'], ['bg-red-50 border border-red-200', 'Not answered'], ['bg-violet-600', 'Marked'], ['bg-[var(--surface-2)]', 'Not opened']].map(([c, t]) => (
              <li key={t} className="flex items-center gap-2"><span className={`w-3 h-3 rounded-[4px] ${c}`} />{t}</li>
            ))}
          </ul>
          <ConfirmButton title="Submit your test?" confirmLabel="Submit test" onConfirm={submit}
            description={answered < questions.length ? `You have not answered ${questions.length - answered} of ${questions.length} questions. You can't change anything after submitting.` : "You have answered every question. You can't change anything after submitting."}>
            <button className={`${btnPrimary} w-full mt-5`} disabled={submitting}>{submitting ? 'Submitting…' : 'Submit test'}</button>
          </ConfirmButton>
          {submitError && <p role="alert" className="text-sm text-[var(--danger)] mt-2">{submitError}</p>}
        </aside>
      </div>
    </div>
  )
}

/** Keeps what is typed ("-", "2.") while only sending real numbers. */
function NumberAnswer({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value == null ? '' : String(value))
  const sent = useRef(value)
  useEffect(() => { // "Clear answer" empties the box
    if (value === null && sent.current !== null) setText('')
    sent.current = value
  }, [value])
  return (
    <div>
      <label htmlFor="number-answer" className="text-sm text-[var(--muted-foreground)]">Type your answer as a number</label>
      <input
        id="number-answer" inputMode="decimal" autoComplete="off" value={text}
        className="block mt-1.5 w-48 border border-[var(--border)] rounded-[12px] h-11 px-3 tabular-nums bg-[var(--bg)]"
        onChange={(e) => {
          const next = e.target.value.replace(',', '.')
          if (!/^-?\d*\.?\d*$/.test(next)) return
          setText(next)
          const n = /\d/.test(next) ? Number(next) : null
          sent.current = n
          if (n !== value) onChange(n)
        }}
      />
    </div>
  )
}
