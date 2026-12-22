'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { useTenant } from '@/lib/tenant/TenantContext'
import { ConfirmButton, inputCls, PageHeader } from '@/components/admin/bits'
import { QuestionDialog } from './QuestionDialog'
import { Leaderboard } from './Leaderboard'
import { BANK_COLUMNS, btnPlain, btnPrimary, dateTime, isReady, KIND_LABEL, num, type BankQuestion, type LeaderboardRow } from '@/lib/tests/shared'

type TestRow = {
  id: string; title: string; total_minutes: number; status: string; closes_at: string | null; series_id: string | null
  test_questions: { count: number }[]; attempts: { count: number }[]
}
type Series = { id: string; title: string }
type Tab = 'tests' | 'questions' | 'series'

const TABS: { key: Tab; label: string }[] = [
  { key: 'tests', label: 'Tests' }, { key: 'questions', label: 'Question bank' }, { key: 'series', label: 'Test series' },
]
const PAGE = 50

/** Tests, question bank and test series. `base` is where the test pages live. */
export function TestsManager({ base }: { base: string }) {
  const { currentTenantId } = useTenant()
  const [tab, setTab] = useState<Tab>('tests')
  return (
    <>
      <PageHeader title="Tests" subtitle="Build tests, manage your question bank and group tests into a series." />
      <div className="flex gap-2 mb-6 overflow-x-auto" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={`px-4 h-9 rounded-full text-sm whitespace-nowrap ${tab === t.key ? 'bg-[var(--brand)] text-white font-medium' : 'border border-[var(--border)] bg-[var(--surface)]'}`}>
            {t.label}
          </button>
        ))}
      </div>
      {currentTenantId && tab === 'tests' && <TestList tenantId={currentTenantId} base={base} />}
      {currentTenantId && tab === 'questions' && <QuestionBank tenantId={currentTenantId} />}
      {currentTenantId && tab === 'series' && <SeriesList tenantId={currentTenantId} />}
    </>
  )
}

function TestList({ tenantId, base }: { tenantId: string; base: string }) {
  const router = useRouter()
  const [tests, setTests] = useState<TestRow[] | null>(null)
  const [title, setTitle] = useState('')
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('tests')
      .select('id, title, total_minutes, status, closes_at, series_id, test_questions(count), attempts(count)')
      .eq('tenant_id', tenantId).order('created_at', { ascending: false })
    if (error) toast.error(`Couldn't load tests: ${error.message}`)
    setTests((data as TestRow[]) || [])
  }, [tenantId])
  useEffect(() => { load() }, [load])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setCreating(true)
    const { data, error } = await supabase.from('tests').insert({ tenant_id: tenantId, title: title.trim() }).select('id').single()
    setCreating(false)
    if (error) return toast.error(error.message)
    router.push(`${base}/${(data as { id: string }).id}/edit`)
  }
  const remove = async (id: string) => {
    const { error } = await supabase.from('tests').delete().eq('id', id)
    if (error) return toast.error(error.message)
    load()
  }

  return (
    <>
      <form onSubmit={create} className="flex gap-2 mb-5 max-w-xl">
        <input className={`${inputCls} !mt-0 !h-10`} aria-label="New test name" placeholder="New test name, e.g. Physics mock 1" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className={`${btnPrimary} flex-none`} disabled={creating || !title.trim()}><Plus className="w-4 h-4" /> Create test</button>
      </form>
      {!tests ? <Loading /> : !tests.length ? <Empty>No tests yet. Name your first one above.</Empty> : (
        <ul className="space-y-3">
          {tests.map((t) => {
            const attempts = t.attempts[0]?.count || 0
            const closed = !!t.closes_at && new Date(t.closes_at) <= new Date()
            const status = t.status !== 'published' ? 'Draft' : closed ? 'Closed' : 'Live'
            return (
              <li key={t.id} className="card p-4 flex items-center gap-3 flex-wrap">
                <div className="flex-1 min-w-[12rem]">
                  <div className="font-medium">{t.title}</div>
                  <div className="text-sm text-[var(--muted-foreground)]">
                    {status} · {t.test_questions[0]?.count || 0} questions · {t.total_minutes} min · {attempts} {attempts === 1 ? 'attempt' : 'attempts'}
                    {t.closes_at && ` · ${closed ? 'closed' : 'closes'} ${dateTime(t.closes_at)}`}
                  </div>
                </div>
                {attempts > 0 && <Link href={`${base}/${t.id}/results`} className={btnPlain}>Results</Link>}
                <Link href={`${base}/${t.id}/edit`} className={btnPlain}>Edit</Link>
                <ConfirmButton title={`Delete "${t.title}"?`} confirmLabel="Delete test" onConfirm={() => remove(t.id)}
                  description={attempts ? `This also deletes ${attempts} student ${attempts === 1 ? 'attempt' : 'attempts'} and their results. It can't be undone.` : "The questions stay in your question bank. This can't be undone."}>
                  <button className="p-2 text-[var(--muted-foreground)] hover:text-[var(--danger)]" aria-label={`Delete ${t.title}`}><Trash2 className="w-4 h-4" /></button>
                </ConfirmButton>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

function QuestionBank({ tenantId }: { tenantId: string }) {
  const [rows, setRows] = useState<BankQuestion[] | null>(null)
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [total, setTotal] = useState(0)
  const [editing, setEditing] = useState<BankQuestion | null>(null)
  const [open, setOpen] = useState(false)

  const load = useCallback(async () => {
    let q = supabase.from('questions').select(BANK_COLUMNS, { count: 'exact' }).eq('tenant_id', tenantId)
    if (search.trim()) q = q.ilike('body', `%${search.trim()}%`)
    const { data, count, error } = await q.order('created_at', { ascending: false }).range(0, limit - 1)
    if (error) toast.error(`Couldn't load questions: ${error.message}`)
    setRows((data as unknown as BankQuestion[]) || [])
    setTotal(count || 0)
  }, [tenantId, search, limit])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])

  const remove = async (id: string) => {
    const { error } = await supabase.from('questions').delete().eq('id', id)
    if (error) return toast.error(error.code === '23503' ? 'This question is used in a test. Remove it from the test first.' : error.message)
    load()
  }

  return (
    <>
      <div className="flex gap-2 mb-5 max-w-xl">
        <input className={`${inputCls} !mt-0 !h-10`} type="search" aria-label="Search questions" placeholder="Search questions" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className={`${btnPrimary} flex-none`} onClick={() => { setEditing(null); setOpen(true) }}><Plus className="w-4 h-4" /> New question</button>
      </div>
      {!rows ? <Loading /> : !rows.length ? <Empty>{search ? 'No questions match your search.' : 'No questions yet. Add your first one above.'}</Empty> : (
        <ul className="space-y-3">
          {rows.map((q) => (
            <li key={q.id} className="card p-4 flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-sm whitespace-pre-wrap break-words line-clamp-3">{q.body}</div>
                <div className="text-xs text-[var(--muted-foreground)] mt-1">
                  {KIND_LABEL[q.kind] || q.kind} · +{num(q.marks)}{q.negative_marks > 0 && ` / −${num(q.negative_marks)}`}
                  {q.subject && ` · ${q.subject}`}{q.topic && ` · ${q.topic}`}
                  {!isReady(q) && <span className="text-[var(--danger)]"> · needs options and a correct answer</span>}
                </div>
              </div>
              <button className="p-2 text-[var(--muted-foreground)]" aria-label="Edit question" onClick={() => { setEditing(q); setOpen(true) }}><Pencil className="w-4 h-4" /></button>
              <ConfirmButton title="Delete this question?" description="It will be removed from your question bank. This can't be undone." onConfirm={() => remove(q.id)}>
                <button className="p-2 text-[var(--muted-foreground)] hover:text-[var(--danger)]" aria-label="Delete question"><Trash2 className="w-4 h-4" /></button>
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
      {total > limit && <button className={`${btnPlain} mt-4`} onClick={() => setLimit((l) => l + PAGE)}>Show more ({total - limit} left)</button>}
      <QuestionDialog open={open} onClose={() => setOpen(false)} tenantId={tenantId} question={editing} onSaved={() => { toast.success('Question saved'); load() }} />
    </>
  )
}

function SeriesList({ tenantId }: { tenantId: string }) {
  const [series, setSeries] = useState<Series[] | null>(null)
  const [tests, setTests] = useState<{ id: string; title: string; series_id: string | null }[]>([])
  const [title, setTitle] = useState('')
  const [board, setBoard] = useState<{ id: string; rows: LeaderboardRow[]; max: number; tests: number } | null>(null)

  const load = useCallback(async () => {
    const [s, t] = await Promise.all([
      supabase.from('test_series').select('id, title').eq('tenant_id', tenantId).order('created_at', { ascending: false }),
      supabase.from('tests').select('id, title, series_id').eq('tenant_id', tenantId).not('series_id', 'is', null).order('created_at'),
    ])
    if (s.error) toast.error(`Couldn't load series: ${s.error.message}`)
    setSeries((s.data as Series[]) || [])
    setTests((t.data as typeof tests) || [])
  }, [tenantId])
  useEffect(() => { load() }, [load])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const { error } = await supabase.from('test_series').insert({ tenant_id: tenantId, title: title.trim() })
    if (error) return toast.error(error.message)
    setTitle('')
    load()
  }
  const remove = async (id: string) => {
    const { error } = await supabase.from('test_series').delete().eq('id', id)
    if (error) return toast.error(error.message)
    load()
  }
  const show = async (id: string) => {
    if (board?.id === id) return setBoard(null)
    const { data, error } = await supabase.rpc('series_leaderboard', { p_series: id })
    if (error) return toast.error(error.message)
    setBoard({ id, rows: data.rows, max: data.max_score || 0, tests: data.tests })
  }

  return (
    <>
      <p className="text-sm text-[var(--muted-foreground)] mb-3">Create a series here, then choose it in each test&apos;s settings. Students get one overall rank across the whole series.</p>
      <form onSubmit={create} className="flex gap-2 mb-5 max-w-xl">
        <input className={`${inputCls} !mt-0 !h-10`} aria-label="New series name" placeholder="New series name, e.g. NEET 2027 full mocks" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className={`${btnPrimary} flex-none`} disabled={!title.trim()}><Plus className="w-4 h-4" /> Create series</button>
      </form>
      {!series ? <Loading /> : !series.length ? <Empty>No test series yet.</Empty> : (
        <ul className="space-y-3">
          {series.map((s) => {
            const mine = tests.filter((t) => t.series_id === s.id)
            return (
              <li key={s.id} className="card p-4">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex-1 min-w-[12rem]">
                    <div className="font-medium">{s.title}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">{mine.length ? mine.map((t) => t.title).join(', ') : 'No tests added yet'}</div>
                  </div>
                  {mine.length > 0 && <button className={btnPlain} onClick={() => show(s.id)}>{board?.id === s.id ? 'Hide ranks' : 'Overall ranks'}</button>}
                  <ConfirmButton title={`Delete "${s.title}"?`} description="The tests and their results stay. Only the grouping and overall rank go." onConfirm={() => remove(s.id)}>
                    <button className="p-2 text-[var(--muted-foreground)] hover:text-[var(--danger)]" aria-label={`Delete ${s.title}`}><Trash2 className="w-4 h-4" /></button>
                  </ConfirmButton>
                </div>
                {board?.id === s.id && (
                  <div className="mt-4">
                    <p className="text-sm text-[var(--muted-foreground)] mb-2">Results are out for {board.tests} {board.tests === 1 ? 'test' : 'tests'}, {num(board.max)} marks in total.</p>
                    <Leaderboard rows={board.rows} staff />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

export function Loading() {
  return <div className="space-y-3" aria-label="Loading">{[0, 1, 2].map((i) => <div key={i} className="h-16 rounded-[16px] bg-[var(--surface-2)] animate-pulse" />)}</div>
}
export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="card p-10 text-center text-sm text-[var(--muted-foreground)]">{children}</div>
}
