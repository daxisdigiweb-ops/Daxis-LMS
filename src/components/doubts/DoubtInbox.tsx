'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  Search,
  MessageCircleQuestion,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Filter,
  X,
} from 'lucide-react'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { supabase } from '@/lib/supabase/client'
import { fetchDoubtCounts, fetchDoubts, fetchInstituteTeachers, initialsOf } from '@/lib/doubts/data'
import {
  DOUBT_STATUSES,
  PAGE_SIZE,
  STATUS_CLASS,
  STATUS_LABEL,
  type DoubtFilters,
  type DoubtRow,
  type DoubtStatus,
} from '@/lib/doubts/types'
import { fadeUp } from '@/lib/motion'

const inputCls =
  'w-full border border-[var(--border)] rounded-[12px] h-11 px-3 bg-[var(--bg)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30 text-sm'
const labelCls = 'text-xs text-[var(--muted-foreground)] block'

function timeAgo(d: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(d).getTime()) / 1000))
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const days = Math.floor(h / 24)
  if (days < 30) return `${days}d ago`
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export function DoubtInbox({
  scope,
  baseHref,
}: {
  scope: 'admin' | 'teacher'
  baseHref: string
}) {
  const { user } = useAuth()
  const { currentTenant } = useTenant()
  const tenantId = currentTenant?.id

  const [rows, setRows] = useState<DoubtRow[]>([])
  const [counts, setCounts] = useState({ open: 0, answered: 0, resolved: 0, all: 0 })
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [newestFirst, setNewestFirst] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([])
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([])

  const [filters, setFilters] = useState<DoubtFilters>({
    status: 'open',
    courseId: '',
    batchId: '',
    assignedTeacherId: '',
    from: '',
    to: '',
    query: '',
  })

  useEffect(() => {
    if (!tenantId) return
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const [list, c] = await Promise.all([fetchDoubts(tenantId), fetchDoubtCounts(tenantId)])
        if (cancelled) return
        setRows(list)
        setCounts(c)
      } catch {
        if (!cancelled) setRows([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [tenantId])

  useEffect(() => {
    if (!tenantId) return
    const load = async () => {
      const [{ data: c }, { data: b }] = await Promise.all([
        supabase.from('courses').select('id, title').eq('tenant_id', tenantId),
        supabase.from('batches').select('id, name').eq('tenant_id', tenantId),
      ])
      setCourses((c || []) as { id: string; title: string }[])
      setBatches((b || []) as { id: string; name: string }[])
    }
    load()
  }, [tenantId])

  useEffect(() => {
    if (!loading) fadeUp('.doubt-row', 0.02)
  }, [loading, filters.status, page])

  const filtered = useMemo(() => {
    const q = filters.query.trim().toLowerCase()
    let list = rows.filter(r => {
      if (filters.status !== 'all' && r.status !== filters.status) return false
      if (filters.courseId && r.course_id !== filters.courseId) return false
      if (filters.batchId && r.batch_id !== filters.batchId) return false
      if (filters.assignedTeacherId && r.assigned_teacher_id !== filters.assignedTeacherId) return false
      if (filters.from && new Date(r.created_at) < new Date(filters.from)) return false
      if (filters.to) {
        const to = new Date(filters.to)
        to.setHours(23, 59, 59, 999)
        if (new Date(r.created_at) > to) return false
      }
      if (q) {
        const haystack = `${r.body} ${r.student_name}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })

    list = list.sort((a, b) => {
      if (a.status === 'open' && b.status !== 'open') return -1
      if (b.status === 'open' && a.status !== 'open') return 1
      const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      return newestFirst ? -diff : diff
    })

    return list
  }, [rows, filters, newestFirst])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const activeFilterCount =
    (filters.courseId ? 1 : 0) +
    (filters.batchId ? 1 : 0) +
    (filters.assignedTeacherId ? 1 : 0) +
    (filters.from ? 1 : 0) +
    (filters.to ? 1 : 0)

  const tabs: { key: DoubtStatus | 'all'; label: string; count: number }[] = [
    { key: 'open', label: 'Open', count: counts.open },
    { key: 'answered', label: 'Answered', count: counts.answered },
    { key: 'resolved', label: 'Resolved', count: counts.resolved },
    { key: 'all', label: 'All', count: counts.all },
  ]

  return (
    <div>
      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-[14px] bg-[var(--surface-2)] w-full sm:w-auto sm:inline-flex overflow-x-auto">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => {
              setFilters(f => ({ ...f, status: t.key }))
              setPage(1)
            }}
            className={`flex-1 sm:flex-none whitespace-nowrap px-3.5 h-9 rounded-[11px] text-sm transition ${
              filters.status === t.key
                ? 'bg-[var(--surface)] font-semibold text-[var(--foreground)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            {t.label}
            <span
              className={`ml-1.5 text-xs font-semibold ${
                filters.status === t.key ? 'text-[var(--brand)]' : 'text-[var(--muted-foreground)]'
              }`}
            >
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* Search + filters */}
      <div className="mt-4 flex flex-col sm:flex-row gap-2 sm:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
          <input
            value={filters.query}
            onChange={e => {
              setFilters(f => ({ ...f, query: e.target.value }))
              setPage(1)
            }}
            placeholder="Search question text or student name…"
            className={`${inputCls} pl-9`}
          />
        </div>
        <button
          onClick={() => setShowFilters(v => !v)}
          className={`inline-flex items-center justify-center gap-2 h-11 px-4 rounded-[12px] border text-sm transition ${
            showFilters || activeFilterCount
              ? 'border-[var(--brand)] text-[var(--brand)] bg-[var(--brand-soft)]'
              : 'border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
          }`}
        >
          <Filter className="w-4 h-4" />
          Filters
          {activeFilterCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-[var(--brand)] text-white text-[11px] grid place-items-center font-semibold">
              {activeFilterCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setNewestFirst(v => !v)}
          title={newestFirst ? 'Oldest first' : 'Newest first'}
          className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-[12px] border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition"
        >
          <ArrowUpDown className="w-4 h-4" />
          {newestFirst ? 'Newest' : 'Oldest'}
        </button>
      </div>

      {showFilters && (
        <div className="card p-4 mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={labelCls}>Course</label>
            <select
              value={filters.courseId}
              onChange={e => {
                setFilters(f => ({ ...f, courseId: e.target.value }))
                setPage(1)
              }}
              className={inputCls}
            >
              <option value="">All courses</option>
              {courses.map(c => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Batch</label>
            <select
              value={filters.batchId}
              onChange={e => {
                setFilters(f => ({ ...f, batchId: e.target.value }))
                setPage(1)
              }}
              className={inputCls}
            >
              <option value="">All batches</option>
              {batches.map(b => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          {scope === 'admin' && (
            <div>
              <label className={labelCls}>Assigned teacher</label>
              <AssignedTeacherFilter
                value={filters.assignedTeacherId}
                onChange={v => {
                  setFilters(f => ({ ...f, assignedTeacherId: v }))
                  setPage(1)
                }}
                tenantId={tenantId}
              />
            </div>
          )}
          <div>
            <label className={labelCls}>Asked from</label>
            <input
              type="date"
              value={filters.from}
              onChange={e => {
                setFilters(f => ({ ...f, from: e.target.value }))
                setPage(1)
              }}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Asked until</label>
            <input
              type="date"
              value={filters.to}
              onChange={e => {
                setFilters(f => ({ ...f, to: e.target.value }))
                setPage(1)
              }}
              className={inputCls}
            />
          </div>
          {activeFilterCount > 0 && (
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
              <button
                onClick={() =>
                  setFilters(f => ({ ...f, courseId: '', batchId: '', assignedTeacherId: '', from: '', to: '' }))
                }
                className="inline-flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                <X className="w-3.5 h-3.5" /> Clear filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="card divide-y divide-[var(--border)] rounded-[16px] mt-4 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[76px] skeleton" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center mt-4">
          <MessageCircleQuestion className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
          <h2 className="font-semibold mb-1">
            {filters.status === 'open' ? 'No pending doubts — great job!' : 'No doubts here'}
          </h2>
          <p className="text-sm text-[var(--muted-foreground)]">
            {filters.status === 'open'
              ? 'Every question from your students has been answered.'
              : 'Try a different tab or clear your filters.'}
          </p>
        </div>
      ) : (
        <>
          <div className="card divide-y divide-[var(--border)] rounded-[16px] mt-4 overflow-hidden">
            {paged.map(d => (
              <Link
                key={d.id}
                href={`${baseHref}/${d.id}`}
                className="doubt-row flex items-start gap-3 p-4 hover:bg-[var(--surface-2)]/60 transition"
              >
                <div
                  className="w-9 h-9 rounded-full grid place-items-center text-white text-xs font-semibold flex-none mt-0.5"
                  style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent,#1A1F2E))' }}
                >
                  {initialsOf(d.student_name)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold truncate">{d.student_name}</span>
                    <span
                      className={`text-[11px] font-semibold rounded-full px-2 py-0.5 border ${STATUS_CLASS[d.status]}`}
                    >
                      {STATUS_LABEL[d.status]}
                    </span>
                    {d.assigned_teacher_id && (
                      <span className="text-[11px] text-[var(--muted-foreground)]">
                        → {d.teacher_name || 'Teacher'}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--muted)] mt-1 line-clamp-2">{d.body}</p>
                  <div className="text-[11px] text-[var(--muted-foreground)] mt-1.5 flex items-center gap-2 flex-wrap">
                    <span>{d.course_title || 'General'}</span>
                    {d.lesson_title && (
                      <>
                        <span>·</span>
                        <span className="truncate max-w-[220px]">{d.lesson_title}</span>
                      </>
                    )}
                    {d.batch_name && (
                      <>
                        <span>·</span>
                        <span>{d.batch_name}</span>
                      </>
                    )}
                    <span>·</span>
                    <span>{timeAgo(d.created_at)}</span>
                    {d.reply_count > 0 && (
                      <>
                        <span>·</span>
                        <span>
                          {d.reply_count} {d.reply_count === 1 ? 'reply' : 'replies'}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {pageCount > 1 && (
            <div className="flex items-center justify-between mt-4">
              <span className="text-xs text-[var(--muted-foreground)]">
                Page {safePage} of {pageCount} · {filtered.length} doubts
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="w-9 h-9 grid place-items-center rounded-[12px] border border-[var(--border)] disabled:opacity-40 hover:bg-[var(--surface-2)] transition"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPage(p => Math.min(pageCount, p + 1))}
                  disabled={safePage >= pageCount}
                  className="w-9 h-9 grid place-items-center rounded-[12px] border border-[var(--border)] disabled:opacity-40 hover:bg-[var(--surface-2)] transition"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {user && !loading && filtered.length > 0 && (
        <div className="text-[11px] text-[var(--muted-foreground)] mt-4">
          Showing {paged.length} of {filtered.length} doubts you have access to.
        </div>
      )}
    </div>
  )
}

function AssignedTeacherFilter({
  value,
  onChange,
  tenantId,
}: {
  value: string
  onChange: (v: string) => void
  tenantId?: string
}) {
  const [teachers, setTeachers] = useState<{ id: string; name: string }[]>([])
  useEffect(() => {
    if (!tenantId) return
    let cancelled = false
    fetchInstituteTeachers(tenantId).then(list => {
      if (!cancelled) setTeachers(list)
    })
    return () => {
      cancelled = true
    }
  }, [tenantId])

  return (
    <select value={value} onChange={e => onChange(e.target.value)} className={inputCls}>
      <option value="">Anyone</option>
      {teachers.map(t => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </select>
  )
}
