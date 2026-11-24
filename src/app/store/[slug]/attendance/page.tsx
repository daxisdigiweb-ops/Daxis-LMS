'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { fadeUp } from '@/lib/motion'
import { CalendarCheck } from 'lucide-react'

type Institute = { id: string; name: string; branding: { logo_url?: string; primary?: string; accent?: string } | null }
type Record_ = { id: string; date: string; status: string; course_id: string | null }

const statusTone: Record<string, string> = {
  present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  absent: 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger)]/20',
  late: 'bg-amber-50 text-amber-700 border-amber-200',
  excused: 'bg-[var(--info-soft)] text-[var(--info)] border-[var(--info)]/20',
}

function setMeta(name: string, content: string) {
  if (typeof document === 'undefined') return
  let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute('name', name)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function fmtDate(d: string) {
  return new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

export default function AttendancePage() {
  const params = useParams()
  const slug = (params?.slug as string) || ''
  const [inst, setInst] = useState<Institute | null>(null)
  const [records, setRecords] = useState<Record_[]>([])
  const [courseTitles, setCourseTitles] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [missing, setMissing] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setMissing(false)
    const { data: instRows } = await supabase.from('public_institutes').select('*').eq('slug', slug).limit(1)
    const institute = (instRows?.[0] as Institute) || null
    if (!institute) { setMissing(true); setLoading(false); return }
    setInst(institute)

    const { data: rec } = await supabase
      .from('attendance_records')
      .select('id, date, status, course_id')
      .eq('tenant_id', institute.id)
      .order('date', { ascending: false })
      .limit(120)
    const rows = (rec as Record_[]) || []
    setRecords(rows)

    const courseIds = Array.from(new Set(rows.map(r => r.course_id).filter(Boolean) as string[]))
    if (courseIds.length) {
      const { data: crs } = await supabase.from('courses').select('id, title').in('id', courseIds)
      const map: Record<string, string> = {}
      ;(crs || []).forEach((c: { id: string; title: string }) => { map[c.id] = c.title })
      setCourseTitles(map)
    }
    setLoading(false)
  }, [slug])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (inst) {
      document.title = `${inst.name} — Attendance`
      setMeta('description', `Your attendance record at ${inst.name}.`)
    } else if (missing) {
      document.title = 'Institute not found'
    }
  }, [inst, missing])

  useEffect(() => {
    if (!loading && records.length) fadeUp('.at-card', 0.04)
  }, [loading, records])

  const summary = (() => {
    const counts = { present: 0, absent: 0, late: 0, excused: 0 }
    records.forEach(r => { if (r.status in counts) counts[r.status as keyof typeof counts]++ })
    const total = records.length
    const rate = total ? Math.round(((counts.present + counts.late) / total) * 100) : 0
    return { ...counts, total, rate }
  })()

  const b = inst?.branding || {}
  const brandStyle = { '--brand': b.primary || '#D93C3C', '--accent': b.accent || '#1A1F2E' } as React.CSSProperties

  if (missing) {
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--bg)] text-[var(--foreground)] px-6">
        <div className="text-center max-w-md">
          <div className="text-6xl font-bold text-[var(--muted-foreground)] mb-3">404</div>
          <h1 className="text-2xl font-semibold mb-2">Institute not found</h1>
          <Link href="/" className="inline-flex items-center h-11 px-5 rounded-[12px] bg-[var(--brand)] text-white font-medium">Back to home</Link>
        </div>
      </div>
    )
  }

  return (
    <div style={brandStyle} className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <header
        className="border-b border-[var(--border)]"
        style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--brand) 10%, var(--bg)), var(--bg))' }}
      >
        <div className="max-w-4xl mx-auto px-5 py-8 md:py-10">
          <div className="flex items-center gap-4">
            {b.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.logo_url} alt={inst?.name || ''} className="h-14 w-14 rounded-[14px] object-cover border border-[var(--border)] bg-white" />
            ) : (
              <div className="h-14 w-14 rounded-[14px] grid place-items-center text-white text-2xl font-bold" style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent))' }}>
                {(inst?.name || '?').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <div className="text-[11px] uppercase tracking-wide text-[var(--brand)] font-semibold">Attendance</div>
              <h1 className="text-2xl md:text-3xl font-bold leading-tight">{inst?.name}</h1>
              <p className="text-[var(--muted-foreground)] text-sm mt-1">Your day-by-day attendance record.</p>
            </div>
          </div>
          {!loading && (
            <div className="flex items-center gap-5 mt-5 text-sm">
              <Link href={`/store/${slug}`} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">Courses</Link>
              <Link href={`/store/${slug}/materials`} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">Study material</Link>
              <Link href={`/store/${slug}/attendance`} className="font-medium text-[var(--brand)]">Attendance</Link>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-5 py-8 space-y-5">
        {loading ? (
          <>
            <div className="card p-6 h-24 skeleton rounded-[var(--radius)]" />
            <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="h-16 w-full skeleton rounded-[12px]" />)}</div>
          </>
        ) : records.length === 0 ? (
          <div className="card p-12 text-center">
            <CalendarCheck className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
            <h2 className="text-lg font-semibold mb-1">No attendance yet</h2>
            <p className="text-[var(--muted-foreground)]">Once your institute marks attendance, your record will appear here.</p>
          </div>
        ) : (
          <>
            <div className="card p-5 at-card">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-4 flex-wrap text-sm">
                  <span><span className="text-lg font-bold text-emerald-600">{summary.present}</span> <span className="text-[var(--muted-foreground)]">present</span></span>
                  <span><span className="text-lg font-bold text-[var(--danger)]">{summary.absent}</span> <span className="text-[var(--muted-foreground)]">absent</span></span>
                  <span><span className="text-lg font-bold text-amber-600">{summary.late}</span> <span className="text-[var(--muted-foreground)]">late</span></span>
                  {summary.excused > 0 && <span><span className="text-lg font-bold text-[var(--info)]">{summary.excused}</span> <span className="text-[var(--muted-foreground)]">excused</span></span>}
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold">{summary.rate}%</div>
                  <div className="text-[11px] text-[var(--muted-foreground)]">attendance rate · {summary.total} day{summary.total === 1 ? '' : 's'} marked</div>
                </div>
              </div>
            </div>
            <div className="space-y-3">
              {records.map(r => (
                <div key={r.id} className="at-card card p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{fmtDate(r.date)}</div>
                    {r.course_id && courseTitles[r.course_id] && (
                      <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate">{courseTitles[r.course_id]}</div>
                    )}
                  </div>
                  <span className={`text-[11px] font-semibold rounded-full px-2.5 py-1 border capitalize ${statusTone[r.status] || statusTone.excused}`}>{r.status}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </main>

      <footer className="border-t border-[var(--border)] mt-8">
        <div className="max-w-4xl mx-auto px-5 py-6 text-sm text-[var(--muted-foreground)]">
          <span>© {new Date().getFullYear()} {inst?.name}</span>
        </div>
      </footer>
    </div>
  )
}
