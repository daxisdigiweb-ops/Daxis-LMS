'use client'

import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { inputCls, labelCls, textareaCls } from '@/components/admin/bits'
import { btnPlain, btnPrimary, KIND_LABEL, KINDS, type BankQuestion, type NumericKey, type QuestionKind } from '@/lib/tests/shared'

type Draft = {
  kind: QuestionKind
  body: string
  options: string[]
  correct: number[]
  value: string
  tolerance: string
  marks: string
  negative: string
  explanation: string
  difficulty: string
  subject: string
  topic: string
}

const EMPTY: Draft = {
  kind: 'mcq_single', body: '', options: ['', '', '', ''], correct: [], value: '', tolerance: '0',
  marks: '1', negative: '0', explanation: '', difficulty: 'medium', subject: '', topic: '',
}

function draftFrom(q: BankQuestion): Draft {
  const numeric = q.kind === 'numeric' ? (q.correct as NumericKey | null) : null
  return {
    kind: KINDS.includes(q.kind as QuestionKind) ? (q.kind as QuestionKind) : 'mcq_single',
    body: q.body,
    options: q.options?.length ? q.options : EMPTY.options,
    correct: Array.isArray(q.correct) ? q.correct : [],
    value: numeric?.value != null ? String(numeric.value) : '',
    tolerance: String(numeric?.tolerance ?? 0),
    marks: String(q.marks),
    negative: String(q.negative_marks),
    explanation: q.explanation || '',
    difficulty: q.difficulty || 'medium',
    subject: q.subject || '',
    topic: q.topic || '',
  }
}

/** Turns the form into a database row, or says what is missing. */
export function buildQuestion(d: Draft): { error: string } | { row: Record<string, unknown> } {
  const marks = Number(d.marks)
  const negative = Number(d.negative || 0)
  if (!d.body.trim()) return { error: 'Type the question.' }
  if (!(marks > 0)) return { error: 'Marks must be more than zero.' }
  if (!(negative >= 0)) return { error: 'Negative marks must be zero or more, for example 0.25.' }

  let options: string[] | null = null
  let correct: number[] | NumericKey
  if (d.kind === 'numeric') {
    const value = Number(d.value)
    const tolerance = Number(d.tolerance || 0)
    if (!d.value.trim() || !Number.isFinite(value)) return { error: 'Enter the correct number.' }
    if (!(tolerance >= 0)) return { error: 'The allowed difference must be zero or more.' }
    correct = { value, tolerance }
  } else if (d.kind === 'true_false') {
    options = ['True', 'False']
    correct = d.correct.slice(0, 1)
  } else {
    // Drop blank options and move the ticked answers along with them.
    const kept = d.options.map((text, i) => ({ text: text.trim(), i })).filter((o) => o.text)
    if (d.correct.some((i) => !d.options[i]?.trim())) return { error: 'The option marked correct is blank.' }
    if (kept.length < 2) return { error: 'Add at least two options.' }
    if (new Set(kept.map((o) => o.text)).size < kept.length) return { error: 'Two options are the same.' }
    options = kept.map((o) => o.text)
    correct = kept.flatMap((o, n) => (d.correct.includes(o.i) ? [n] : []))
  }
  if (Array.isArray(correct) && !correct.length) return { error: 'Mark the correct answer.' }

  return {
    row: {
      kind: d.kind, body: d.body.trim(), options, correct, marks, negative_marks: negative,
      explanation: d.explanation.trim() || null, difficulty: d.difficulty,
      subject: d.subject.trim() || null, topic: d.topic.trim() || null,
    },
  }
}

export function QuestionDialog({ open, onClose, tenantId, question, onSaved }: {
  open: boolean
  onClose: () => void
  tenantId: string
  question: BankQuestion | null
  onSaved: (id: string) => void
}) {
  const [d, setD] = useState<Draft>(EMPTY)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    // A new question keeps the last type, marks and subject: papers are typed in runs.
    setD((prev) => (question ? draftFrom(question)
      : { ...EMPTY, kind: prev.kind, marks: prev.marks, negative: prev.negative, subject: prev.subject, topic: prev.topic }))
  }, [open, question])

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setError('')
    setD((prev) => ({ ...prev, [key]: value }))
  }
  const tick = (i: number) =>
    set('correct', d.kind === 'mcq_multi'
      ? d.correct.includes(i) ? d.correct.filter((x) => x !== i) : [...d.correct, i].sort((a, b) => a - b)
      : [i])

  const save = async () => {
    const built = buildQuestion(d)
    if ('error' in built) return setError(built.error)
    setSaving(true)
    const query = question
      ? supabase.from('questions').update(built.row).eq('id', question.id)
      : supabase.from('questions').insert({ ...built.row, tenant_id: tenantId })
    const { data, error: saveError } = await query.select('id').single()
    setSaving(false)
    if (saveError) return setError(saveError.message)
    onSaved((data as { id: string }).id)
    onClose()
  }

  const choices = d.kind === 'true_false' ? ['True', 'False'] : d.options

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-[16px] max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{question ? 'Edit question' : 'New question'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <label className={labelCls} htmlFor="q-kind">Type</label>
            <select id="q-kind" className={inputCls} value={d.kind}
              onChange={(e) => { set('kind', e.target.value as QuestionKind); set('correct', []) }}>
              {KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="q-body">Question</label>
            <textarea id="q-body" className={textareaCls} value={d.body} onChange={(e) => set('body', e.target.value)} />
          </div>

          {d.kind === 'numeric' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} htmlFor="q-value">Correct number</label>
                <input id="q-value" className={inputCls} type="number" step="any" value={d.value} onChange={(e) => set('value', e.target.value)} />
              </div>
              <div>
                <label className={labelCls} htmlFor="q-tolerance">Allowed difference (±)</label>
                <input id="q-tolerance" className={inputCls} type="number" step="any" min="0" value={d.tolerance} onChange={(e) => set('tolerance', e.target.value)} />
              </div>
            </div>
          ) : (
            <fieldset>
              <legend className={labelCls}>
                {d.kind === 'mcq_multi' ? 'Options: tick every correct one' : 'Options: select the correct one'}
              </legend>
              <div className="space-y-2 mt-1.5">
                {choices.map((text, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type={d.kind === 'mcq_multi' ? 'checkbox' : 'radio'} name="q-correct" className="w-4 h-4 flex-none"
                      aria-label={`Option ${i + 1} is correct`} checked={d.correct.includes(i)} onChange={() => tick(i)}
                    />
                    {d.kind === 'true_false' ? <span className="text-sm">{text}</span> : (
                      <>
                        <input
                          className="w-full border border-[var(--border)] rounded-[12px] h-10 px-3 text-sm bg-[var(--bg)]"
                          aria-label={`Option ${i + 1}`} placeholder={`Option ${i + 1}`} value={text}
                          onChange={(e) => set('options', d.options.map((o, n) => (n === i ? e.target.value : o)))}
                        />
                        {d.options.length > 2 && (
                          <button
                            type="button" aria-label={`Remove option ${i + 1}`} className="p-2 text-[var(--muted-foreground)]"
                            onClick={() => {
                              set('options', d.options.filter((_, n) => n !== i))
                              set('correct', d.correct.filter((n) => n !== i).map((n) => (n > i ? n - 1 : n)))
                            }}
                          ><X className="w-4 h-4" /></button>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
              {d.kind !== 'true_false' && d.options.length < 8 && (
                <button type="button" className="mt-2 text-sm text-[var(--brand)] inline-flex items-center gap-1" onClick={() => set('options', [...d.options, ''])}>
                  <Plus className="w-4 h-4" /> Add option
                </button>
              )}
            </fieldset>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls} htmlFor="q-marks">Marks</label>
              <input id="q-marks" className={inputCls} type="number" step="any" min="0" value={d.marks} onChange={(e) => set('marks', e.target.value)} />
            </div>
            <div>
              <label className={labelCls} htmlFor="q-negative">Marks cut if wrong</label>
              <input id="q-negative" className={inputCls} type="number" step="any" min="0" value={d.negative} onChange={(e) => set('negative', e.target.value)} />
            </div>
            <div>
              <label className={labelCls} htmlFor="q-difficulty">Difficulty</label>
              <select id="q-difficulty" className={inputCls} value={d.difficulty} onChange={(e) => set('difficulty', e.target.value)}>
                <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="q-subject">Subject (optional)</label>
              <input id="q-subject" className={inputCls} value={d.subject} onChange={(e) => set('subject', e.target.value)} />
            </div>
            <div>
              <label className={labelCls} htmlFor="q-topic">Topic (optional)</label>
              <input id="q-topic" className={inputCls} value={d.topic} onChange={(e) => set('topic', e.target.value)} />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="q-explanation">Explanation, shown with the results (optional)</label>
            <textarea id="q-explanation" className={textareaCls} value={d.explanation} onChange={(e) => set('explanation', e.target.value)} />
          </div>

          {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className={btnPlain} onClick={onClose}>Cancel</button>
            <button type="button" className={btnPrimary} onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save question'}</button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
