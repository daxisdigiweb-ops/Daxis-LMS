'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, ChevronLeft, Pencil, Plus, X } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { useTenant } from '@/lib/tenant/TenantContext'
import { inputCls, labelCls, textareaCls } from '@/components/admin/bits'
import { QuestionDialog } from './QuestionDialog'
import { Loading } from './TestsManager'
import { BANK_COLUMNS, btnPlain, btnPrimary, isReady, KIND_LABEL, num, toLocalInput, type BankQuestion } from '@/lib/tests/shared'

type Test = {
  id: string; title: string; instructions: string | null; course_id: string | null; batch_id: string | null; series_id: string | null
  total_minutes: number; opens_at: string | null; closes_at: string | null; max_attempts: number; shuffle: boolean; status: string
}
type Linked = { id: string; section_id: string | null; position: number; question: BankQuestion }
type Named = { id: string; name: string; course_id?: string | null }
type Section = { id: string; title: string; position: number }

/** Settings, questions and publishing for one test. */
export function TestEditor({ id, base }: { id: string; base: string }) {
  const { currentTenantId: tenantId } = useTenant()
  const [test, setTest] = useState<Test | null>(null)
  const [missing, setMissing] = useState(false)
  const [linked, setLinked] = useState<Linked[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [courses, setCourses] = useState<Named[]>([])
  const [batches, setBatches] = useState<Named[]>([])
  const [series, setSeries] = useState<Named[]>([])
  const [attempts, setAttempts] = useState(0)
  const [busy, setBusy] = useState(false)

  const loadQuestions = useCallback(async () => {
    const [q, s] = await Promise.all([
      supabase.from('test_questions').select(`id, section_id, position, question:questions(${BANK_COLUMNS})`).eq('test_id', id).order('position').order('id'),
      supabase.from('test_sections').select('id, title, position').eq('test_id', id).order('position').order('id'),
    ])
    if (q.error) toast.error(`Couldn't load the questions: ${q.error.message}`)
    setLinked((q.data as unknown as Linked[]) || [])
    setSections((s.data as Section[]) || [])
  }, [id])

  useEffect(() => {
    if (!tenantId) return
    ;(async () => {
      const [t, c, b, s, a] = await Promise.all([
        supabase.from('tests').select('*').eq('id', id).eq('tenant_id', tenantId).maybeSingle(),
        supabase.from('courses').select('id, name:title').eq('tenant_id', tenantId).order('title'),
        supabase.from('batches').select('id, name, course_id').eq('tenant_id', tenantId).order('name'),
        supabase.from('test_series').select('id, name:title').eq('tenant_id', tenantId).order('title'),
        supabase.from('attempts').select('id', { count: 'exact', head: true }).eq('test_id', id),
      ])
      if (!t.data) return setMissing(true)
      setTest(t.data as Test)
      setCourses((c.data as Named[]) || [])
      setBatches((b.data as Named[]) || [])
      setSeries((s.data as Named[]) || [])
      setAttempts(a.count || 0)
      loadQuestions()
    })()
  }, [tenantId, id, loadQuestions])

  if (missing) return <p>This test doesn&apos;t exist. <Link className="underline" href={base === '/teach/tests' ? base : '/console/question-bank'}>Back to tests</Link></p>
  if (!test || !tenantId) return <Loading />

  const locked = attempts > 0
  const live = test.status === 'published'
  const notReady = linked.filter((l) => !isReady(l.question)).length
  const total = linked.reduce((sum, l) => sum + Number(l.question.marks), 0)
  const set = <K extends keyof Test>(key: K, value: Test[K]) => setTest((t) => t && { ...t, [key]: value })

  const saveSettings = async (status = test.status): Promise<boolean> => {
    if (!test.title.trim()) { toast.error('Give the test a name.'); return false }
    if (!(test.total_minutes >= 1 && test.total_minutes <= 600)) { toast.error('The time must be between 1 and 600 minutes.'); return false }
    if (!(test.max_attempts >= 1 && test.max_attempts <= 20)) { toast.error('Attempts must be between 1 and 20.'); return false }
    if (test.opens_at && test.closes_at && test.closes_at <= test.opens_at) { toast.error('The closing time must be after the opening time.'); return false }
    setBusy(true)
    const { error } = await supabase.from('tests').update({
      title: test.title.trim(), instructions: test.instructions?.trim() || null, course_id: test.course_id, batch_id: test.batch_id,
      series_id: test.series_id, total_minutes: test.total_minutes, opens_at: test.opens_at, closes_at: test.closes_at,
      max_attempts: test.max_attempts, shuffle: test.shuffle, status,
    }).eq('id', id)
    setBusy(false)
    if (error) { toast.error(error.message); return false }
    set('status', status)
    return true
  }
  const publish = async () => {
    if (await saveSettings(live ? 'draft' : 'published')) toast.success(live ? 'Test unpublished. Students can no longer start it.' : 'Test published')
  }

  const run = async (query: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await query
    if (error) toast.error(error.message)
    await loadQuestions()
  }
  const addQuestion = (questionId: string) => run(supabase.from('test_questions').insert({
    tenant_id: tenantId, test_id: id, question_id: questionId, position: Math.max(0, ...linked.map((l) => l.position + 1)),
    section_id: sections.length ? sections[sections.length - 1].id : null,
  }))
  const move = async (from: number, to: number) => {
    const order = [...linked]
    order.splice(to, 0, ...order.splice(from, 1))
    setLinked(order)
    // Older rows can share a position, so write every one that changed.
    const results = await Promise.all(order.flatMap((l, position) =>
      l.position === position ? [] : [supabase.from('test_questions').update({ position }).eq('id', l.id)]))
    const failed = results.find((r) => r.error)
    if (failed?.error) toast.error(failed.error.message)
    await loadQuestions()
  }

  return (
    <div className="pb-10">
      <Link href={base === '/teach/tests' ? base : '/console/question-bank'} className="inline-flex items-center gap-1 text-sm text-[var(--muted-foreground)] mb-3">
        <ChevronLeft className="w-4 h-4" /> All tests
      </Link>
      <div className="flex items-start gap-3 flex-wrap mb-6">
        <div className="flex-1 min-w-[14rem]">
          <h1 className="text-2xl font-bold break-words">{test.title}</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">{live ? 'Published' : 'Draft'} · {linked.length} questions · {num(total)} marks</p>
        </div>
        {locked && <Link href={`${base}/${id}/results`} className={btnPlain}>Results</Link>}
        <button className={live ? btnPlain : btnPrimary} onClick={publish} disabled={busy || (!live && (!linked.length || notReady > 0))}>{live ? 'Unpublish' : 'Publish test'}</button>
      </div>
      {!live && notReady > 0 && <Note>{notReady} {notReady === 1 ? 'question needs' : 'questions need'} options and a correct answer before you can publish.</Note>}
      {locked && <Note>Students have started this test, so its question list is locked. You can still correct a wrong answer key or marks: everyone&apos;s score updates by itself.</Note>}

      <div className="grid xl:grid-cols-[1fr_22rem] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <Questions {...{ linked, sections, locked, tenantId, testId: id, run, move, reload: loadQuestions }} />
          {!locked && <AddQuestions tenantId={tenantId} taken={new Set(linked.map((l) => l.question.id))} onAdd={addQuestion} />}
        </div>

        <section className="card p-5 space-y-4">
          <h2 className="font-semibold">Settings</h2>
          <Field label="Name" id="t-title"><input id="t-title" className={inputCls} value={test.title} onChange={(e) => set('title', e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Time (minutes)" id="t-min"><input id="t-min" className={inputCls} type="number" min="1" max="600" value={test.total_minutes || ''} onChange={(e) => set('total_minutes', Number(e.target.value))} /></Field>
            <Field label="Attempts allowed" id="t-att"><input id="t-att" className={inputCls} type="number" min="1" max="20" value={test.max_attempts || ''} onChange={(e) => set('max_attempts', Number(e.target.value))} /></Field>
          </div>
          <Field label="Course" id="t-course">
            <select id="t-course" className={inputCls} value={test.course_id || ''} onChange={(e) => { set('course_id', e.target.value || null); set('batch_id', null) }}>
              <option value="">All students</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Batch" id="t-batch">
            <select id="t-batch" className={inputCls} value={test.batch_id || ''} onChange={(e) => set('batch_id', e.target.value || null)}>
              <option value="">{test.course_id ? 'Everyone in the course' : 'No batch'}</option>
              {batches.filter((b) => !test.course_id || b.course_id === test.course_id).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Test series" id="t-series">
            <select id="t-series" className={inputCls} value={test.series_id || ''} onChange={(e) => set('series_id', e.target.value || null)}>
              <option value="">Not in a series</option>
              {series.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Opens (optional)" id="t-opens"><input id="t-opens" className={inputCls} type="datetime-local" value={toLocalInput(test.opens_at)} onChange={(e) => set('opens_at', e.target.value ? new Date(e.target.value).toISOString() : null)} /></Field>
          <Field label="Closes (optional)" id="t-closes"><input id="t-closes" className={inputCls} type="datetime-local" value={toLocalInput(test.closes_at)} onChange={(e) => set('closes_at', e.target.value ? new Date(e.target.value).toISOString() : null)} /></Field>
          <p className="text-xs text-[var(--muted-foreground)]">{test.closes_at ? 'Students see scores, ranks and answers after the closing time.' : 'With no closing time, students see scores, ranks and answers as soon as they finish.'}</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="w-4 h-4" checked={test.shuffle} onChange={(e) => set('shuffle', e.target.checked)} /> Mix the question order for each student</label>
          <Field label="Instructions for students (optional)" id="t-inst"><textarea id="t-inst" className={textareaCls} value={test.instructions || ''} onChange={(e) => set('instructions', e.target.value)} /></Field>
          <button className={`${btnPrimary} w-full`} disabled={busy} onClick={async () => { if (await saveSettings()) toast.success('Settings saved') }}>{busy ? 'Saving…' : 'Save settings'}</button>
        </section>
      </div>
    </div>
  )
}

function Questions({ linked, sections, locked, tenantId, testId, run, move, reload }: {
  linked: Linked[]; sections: Section[]; locked: boolean; tenantId: string; testId: string
  run: (q: PromiseLike<{ error: { message: string } | null }>) => Promise<void>
  move: (from: number, to: number) => void
  reload: () => void
}) {
  const [editing, setEditing] = useState<BankQuestion | null>(null)
  const [sectionName, setSectionName] = useState('')
  const addSection = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!sectionName.trim()) return
    await run(supabase.from('test_sections').insert({ tenant_id: tenantId, test_id: testId, title: sectionName.trim(), position: Math.max(0, ...sections.map((s) => s.position + 1)) }))
    setSectionName('')
  }
  return (
    <section className="card p-5">
      <h2 className="font-semibold mb-3">Questions in this test</h2>
      {!linked.length ? <p className="text-sm text-[var(--muted-foreground)]">None yet. Add some below.</p> : (
        <ol className="divide-y divide-[var(--border)]">
          {linked.map((l, i) => (
            <li key={l.id} className="py-3 flex items-start gap-3">
              <span className="text-sm text-[var(--muted-foreground)] tabular-nums w-6 flex-none">{i + 1}.</span>
              <div className="flex-1 min-w-0">
                <div className="text-sm whitespace-pre-wrap break-words line-clamp-2">{l.question.body}</div>
                <div className="text-xs text-[var(--muted-foreground)] mt-1">
                  {KIND_LABEL[l.question.kind] || l.question.kind} · +{num(l.question.marks)}{l.question.negative_marks > 0 && ` / −${num(l.question.negative_marks)}`}
                  {!isReady(l.question) && <span className="text-[var(--danger)]"> · needs options and a correct answer</span>}
                </div>
                {sections.length > 0 && !locked && (
                  <select aria-label={`Section for question ${i + 1}`} className="mt-2 text-xs border border-[var(--border)] rounded-[8px] h-8 px-2 bg-[var(--bg)]"
                    value={l.section_id || ''} onChange={(e) => run(supabase.from('test_questions').update({ section_id: e.target.value || null }).eq('id', l.id))}>
                    <option value="">No section</option>
                    {sections.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                  </select>
                )}
              </div>
              <div className="flex flex-none">
                {!locked && <>
                  <Icon label="Move up" disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp className="w-4 h-4" /></Icon>
                  <Icon label="Move down" disabled={i === linked.length - 1} onClick={() => move(i, i + 1)}><ArrowDown className="w-4 h-4" /></Icon>
                </>}
                <Icon label="Edit question" onClick={() => setEditing(l.question)}><Pencil className="w-4 h-4" /></Icon>
                {!locked && <Icon label="Remove from test" onClick={() => run(supabase.from('test_questions').delete().eq('id', l.id))}><X className="w-4 h-4" /></Icon>}
              </div>
            </li>
          ))}
        </ol>
      )}
      {!locked && (
        <div className="mt-4 pt-4 border-t border-[var(--border)]">
          <h3 className="text-sm font-medium mb-2">Sections (optional)</h3>
          {sections.length > 0 && (
            <ul className="flex gap-2 flex-wrap mb-2">
              {sections.map((s) => (
                <li key={s.id} className="inline-flex items-center gap-1 text-sm border border-[var(--border)] rounded-full pl-3 pr-1 h-8">
                  {s.title}<Icon label={`Remove section ${s.title}`} onClick={() => run(supabase.from('test_sections').delete().eq('id', s.id))}><X className="w-3.5 h-3.5" /></Icon>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={addSection} className="flex gap-2 max-w-sm">
            <input className={`${inputCls} !mt-0 !h-10`} aria-label="Section name" placeholder="e.g. Physics" value={sectionName} onChange={(e) => setSectionName(e.target.value)} />
            <button className={`${btnPlain} flex-none`} disabled={!sectionName.trim()}>Add section</button>
          </form>
        </div>
      )}
      <QuestionDialog open={!!editing} question={editing} onClose={() => setEditing(null)} tenantId={tenantId} onSaved={() => { toast.success('Question saved'); reload() }} />
    </section>
  )
}

function AddQuestions({ tenantId, taken, onAdd }: { tenantId: string; taken: Set<string>; onAdd: (id: string) => Promise<void> }) {
  const [search, setSearch] = useState('')
  const [rows, setRows] = useState<BankQuestion[]>([])
  const [open, setOpen] = useState(false)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let current = true
    const timer = setTimeout(async () => {
      let q = supabase.from('questions').select(BANK_COLUMNS).eq('tenant_id', tenantId)
      if (search.trim()) q = q.ilike('body', `%${search.trim()}%`)
      const { data } = await q.order('created_at', { ascending: false }).limit(100)
      if (current) setRows((data as unknown as BankQuestion[]) || [])
    }, 250)
    return () => { current = false; clearTimeout(timer) }
  }, [tenantId, search, version])
  const free = rows.filter((r) => !taken.has(r.id))
  return (
    <section className="card p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
        <h2 className="font-semibold">Add questions</h2>
        <button className={btnPrimary} onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> Write a new question</button>
      </div>
      <input className={`${inputCls} !mt-0 mb-3`} type="search" aria-label="Search your question bank" placeholder="Search your question bank" value={search} onChange={(e) => setSearch(e.target.value)} />
      {!free.length ? <p className="text-sm text-[var(--muted-foreground)]">{search ? 'No other questions match.' : 'Every question in your bank is already in this test.'}</p> : (
        <ul className="divide-y divide-[var(--border)] max-h-96 overflow-y-auto">
          {free.map((q) => (
            <li key={q.id} className="py-2.5 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-sm break-words line-clamp-2">{q.body}</div>
                <div className="text-xs text-[var(--muted-foreground)]">{KIND_LABEL[q.kind] || q.kind}{q.subject && ` · ${q.subject}`}{!isReady(q) && ' · incomplete'}</div>
              </div>
              <button className={btnPlain} onClick={() => onAdd(q.id)}>Add</button>
            </li>
          ))}
        </ul>
      )}
      <QuestionDialog open={open} question={null} onClose={() => setOpen(false)} tenantId={tenantId}
        onSaved={async (id) => { await onAdd(id); setVersion((v) => v + 1) }} />
    </section>
  )
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return <div><label className={labelCls} htmlFor={id}>{label}</label>{children}</div>
}
function Note({ children }: { children: React.ReactNode }) {
  return <p className="mb-5 text-sm rounded-[12px] border border-[var(--warning)]/30 bg-[var(--warning-soft)] text-amber-900 p-3">{children}</p>
}
function Icon({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className="p-2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] disabled:opacity-30">{children}</button>
}
