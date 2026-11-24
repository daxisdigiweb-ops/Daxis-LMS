'use client'
import { ConsoleShell } from '@/components/ConsoleShell'
import { useTenant } from '@/lib/tenant/TenantContext'
import { supabase } from '@/lib/supabase/client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { fadeUp } from '@/lib/motion'
import { CalendarCheck, Lock, Save } from 'lucide-react'

const inputCls = 'w-full border border-[var(--border)] rounded-[12px] h-11 px-3 mt-1.5 bg-[var(--bg)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30 text-sm'
const labelCls = 'text-xs text-[var(--muted-foreground)] block'

type Student = { user_id: string; full_name: string; email: string | null }

const STATUSES = ['present', 'absent', 'late'] as const
type Status = typeof STATUSES[number] | 'excused'

const segmentActive: Record<string, string> = {
  present: 'bg-[var(--success-soft)] text-[var(--success)]',
  absent: 'bg-[var(--danger-bg)] text-[var(--danger)]',
  late: 'bg-[var(--warning-soft)] text-[var(--warning)]',
}

function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function AttendancePage() {
  const { currentTenant, currentTenantId } = useTenant()
  const [role, setRole] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [date, setDate] = useState(localToday)
  const [courseId, setCourseId] = useState('')
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([])
  const [roster, setRoster] = useState<Student[]>([])
  const [statuses, setStatuses] = useState<Record<string, Status>>({})

  const canManage = role === 'owner' || role === 'admin' || role === 'staff' || role === 'teacher' || role === 'instructor'

  const load = useCallback(async () => {
    if (!currentTenantId) return
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    const [{ data: mem }, { data: crs }] = await Promise.all([
      supabase.from('memberships').select('role').eq('user_id', user?.id ?? '').eq('tenant_id', currentTenantId).eq('is_active', true).in('role', ['owner', 'admin', 'staff', 'teacher', 'instructor']).maybeSingle(),
      supabase.from('courses').select('id, title').eq('tenant_id', currentTenantId).order('title'),
    ])
    setRole((mem as { role?: string } | null)?.role || '')
    setCourses((crs as { id: string; title: string }[]) || [])

    const rosterQ = courseId
      ? supabase.from('enrollments').select('user_id').eq('course_id', courseId).eq('tenant_id', currentTenantId).eq('status', 'active')
      : supabase.from('memberships').select('user_id').eq('tenant_id', currentTenantId).eq('role', 'student').eq('is_active', true)
    const [{ data: rows }, { data: rec }] = await Promise.all([
      rosterQ,
      supabase.from('attendance_records').select('student_id, status').eq('tenant_id', currentTenantId).eq('date', date),
    ])

    const userIds = Array.from(new Set((((rows || []) as unknown as { user_id: string }[])).map(r => r.user_id).filter(Boolean)))
    let profiles: { id: string; full_name: string | null; email: string | null }[] = []
    if (userIds.length) {
      const { data: profs } = await supabase.from('profiles').select('id, full_name, email').in('id', userIds)
      profiles = ((profs || []) as unknown as { id: string; full_name: string | null; email: string | null }[])
    }
    const byId = new Map(profiles.map(p => [p.id, p]))
    const list: Student[] = userIds.map(uid => {
      const p = byId.get(uid)
      return { user_id: uid, full_name: p?.full_name || p?.email || 'Student', email: p?.email || null }
    })
    list.sort((a, b) => a.full_name.localeCompare(b.full_name))
    setRoster(list)

    const map: Record<string, Status> = {}
    for (const r of (rec as { student_id: string; status: string }[]) || []) {
      map[r.student_id] = (STATUSES.includes(r.status as typeof STATUSES[number]) ? r.status : 'excused') as Status
    }
    setStatuses(map)
    setLoading(false)
  }, [currentTenantId, date, courseId])

  useEffect(() => { load() }, [load])
  useEffect(() => { if (!loading && roster.length) fadeUp('.att-block', 0.03) }, [loading, roster])

  const setStatus = (userId: string, next: Status) => setStatuses(prev => ({ ...prev, [userId]: next }))

  const summary = useMemo(() => {
    const counts = { present: 0, absent: 0, late: 0, excused: 0 }
    roster.forEach(s => {
      const v = statuses[s.user_id] || 'present'
      if (v in counts) counts[v as keyof typeof counts]++
    })
    return counts
  }, [roster, statuses])

  const save = async () => {
    if (!currentTenantId || roster.length === 0) return
    setSaving(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const rows = roster.map(s => ({
        tenant_id: currentTenantId,
        student_id: s.user_id,
        date,
        status: statuses[s.user_id] || 'present',
        course_id: courseId || null,
        marked_by: user?.id || null,
        updated_at: new Date().toISOString(),
      }))
      const { error } = await supabase.from('attendance_records').upsert(rows, { onConflict: 'tenant_id,student_id,date' })
      if (error) { toast.error(error.message); return }
      toast.success(`Attendance saved for ${roster.length} student${roster.length === 1 ? '' : 's'}`)
      load()
    } finally {
      setSaving(false)
    }
  }

  return (
    <ConsoleShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Attendance</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">Mark daily attendance for your students — today's marks are pre-filled if you saved earlier.</p>
      </div>

      {loading ? (
        <div className="card p-6 h-40 animate-pulse" />
      ) : !canManage ? (
        <div className="card p-6 flex items-start gap-3">
          <Lock className="w-5 h-5 text-[var(--muted-foreground)] flex-none mt-0.5" />
          <p className="text-sm text-[var(--muted-foreground)]">Attendance can be marked by the institute owner, admins and staff only.</p>
        </div>
      ) : (
        <div className="max-w-3xl space-y-5">
          <div className="card p-5">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Date</label>
                <input type="date" className={inputCls} value={date} onChange={e => setDate(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Course (optional)</label>
                <select className={inputCls} value={courseId} onChange={e => setCourseId(e.target.value)}>
                  <option value="">All students</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 flex-wrap mt-4 pt-4 border-t border-[var(--border)]">
              <div className="text-xs text-[var(--muted-foreground)]">
                {roster.length === 0 ? 'No students to mark yet.' : `${roster.length} student${roster.length === 1 ? '' : 's'} · `}
                {roster.length > 0 && (
                  <>
                    <span className="text-[var(--success)] font-medium">{summary.present} present</span>
                    {' · '}
                    <span className="text-[var(--danger)] font-medium">{summary.absent} absent</span>
                    {' · '}
                    <span className="text-[var(--warning)] font-medium">{summary.late} late</span>
                    {summary.excused > 0 && <> · {summary.excused} excused</>}
                  </>
                )}
              </div>
              <button onClick={save} disabled={saving || roster.length === 0} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2">
                {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? 'Saving…' : 'Save attendance'}
              </button>
            </div>
          </div>

          {roster.length === 0 ? (
            <div className="card p-10 text-center">
              <CalendarCheck className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
              <h2 className="text-lg font-semibold mb-1">No students found</h2>
              <p className="text-[var(--muted-foreground)] text-sm">{courseId ? 'No active enrollments in this course yet.' : 'Enroll students to start marking attendance.'}</p>
            </div>
          ) : (
            roster.map(s => {
              const val = statuses[s.user_id] || 'present'
              return (
                <div key={s.user_id} className="card p-4 att-block flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{s.full_name}</div>
                    {s.email && <div className="text-[11px] text-[var(--muted-foreground)] truncate">{s.email}</div>}
                    {val === 'excused' && <span className="text-[11px] font-semibold rounded-full px-2 py-0.5 mt-1 inline-block bg-[var(--info-soft)] text-[var(--info)]">Excused</span>}
                  </div>
                  <div className="inline-flex rounded-[10px] border border-[var(--border)] overflow-hidden flex-none">
                    {STATUSES.map(st => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatus(s.user_id, st)}
                        className={`px-3 py-1.5 text-xs capitalize transition-colors ${val === st ? `font-semibold ${segmentActive[st]}` : 'text-[var(--muted-foreground)] hover:bg-[var(--surface-2)]'}`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}
    </ConsoleShell>
  )
}
