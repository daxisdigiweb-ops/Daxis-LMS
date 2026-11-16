'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { TeachShell } from '@/components/teach/TeachShell'
import CourseEditorPanel from '@/components/teach/course-editor'
import { StatusBadge, fmtPrice, inputCls, PageHeader, NewCourseButton, ScheduleClassButton } from '@/components/teach/bits'
import { fadeUp } from '@/lib/motion'
import { BookOpen, Users, Plus, Pencil, Rocket, RotateCcw, Search } from 'lucide-react'

type Course = {
  id: string
  title: string
  subtitle: string | null
  description: string | null
  thumbnail_url: string | null
  status: string | null
  price_minor: number | null
  is_free: boolean | null
  currency: string | null
  language: string | null
  created_at: string
}

function CoursesInner() {
  const { user } = useAuth()
  const { currentTenant } = useTenant()
  const search = useSearchParams()
  const [courses, setCourses] = useState<Course[]>([])
  const [counts, setCounts] = useState<Record<string, { students: number; lessons: number; avg: number }>>({})
  const [loading, setLoading] = useState(true)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<Course | null>(null)
  const [toggling, setToggling] = useState('')
  const [q, setQ] = useState('')

  useEffect(() => {
    if (search.get('new') === '1') setEditorOpen(true)
  }, [search])

  const load = async () => {
    if (!user || !currentTenant) return
    const tid = currentTenant.id
    const [{ data: crs }, { data: enr }, { data: les }, { data: prog }] = await Promise.all([
      supabase.from('courses').select('id, title, subtitle, description, thumbnail_url, status, price_minor, is_free, currency, language, created_at').eq('tenant_id', tid).order('created_at', { ascending: false }),
      supabase.from('enrollments').select('course_id, user_id').eq('tenant_id', tid).eq('status', 'active'),
      supabase.from('lessons').select('id, course_id').eq('tenant_id', tid),
      supabase.from('lesson_progress').select('user_id, lesson_id').eq('tenant_id', tid).not('completed_at', 'is', null),
    ])
    const doneByUser: Record<string, Set<string>> = {}
    ;(prog || []).forEach((p: any) => { (doneByUser[p.user_id] ||= new Set()).add(p.lesson_id) })
    const lesBy: Record<string, string[]> = {}
    ;(les || []).forEach((l: any) => { (lesBy[l.course_id] ||= []).push(l.id) })
    const c: Record<string, { students: number; lessons: number; avg: number }> = {}
    ;(crs || []).forEach((r: any) => {
      const enrolled = (enr || []).filter((e: any) => e.course_id === r.id)
      const ls = lesBy[r.id] || []
      let sum = 0
      enrolled.forEach((e: any) => {
        const done = (doneByUser[e.user_id] || new Set())
        sum += ls.length ? ls.filter(id => done.has(id)).length / ls.length : 0
      })
      c[r.id] = { students: enrolled.length, lessons: ls.length, avg: enrolled.length && ls.length ? Math.round((sum / enrolled.length) * 100) : 0 }
    })
    setCourses((crs as Course[]) || [])
    setCounts(c)
    setLoading(false)
  }

  useEffect(() => {
    if (!user || !currentTenant) return
    load()
  }, [user, currentTenant])

  useEffect(() => { if (!loading) fadeUp('.teach-reveal', 0.06) }, [loading])

  const togglePublish = async (c: Course) => {
    setToggling(c.id)
    const next = c.status === 'published' ? 'draft' : 'published'
    const { error } = await supabase.from('courses').update({ status: next }).eq('id', c.id)
    setToggling('')
    if (error) { toast.error(error.message); return }
    setCourses(prev => prev.map(x => x.id === c.id ? { ...x, status: next } : x))
    toast.success(next === 'published' ? 'Course published' : 'Course unpublished')
  }

  const filtered = courses.filter(c => !q || c.title.toLowerCase().includes(q.toLowerCase()) || (c.subtitle || '').toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      <PageHeader
        title="Courses"
        subtitle="Manage your institute's catalogue — create courses, build curricula and publish."
        actions={<><NewCourseButton onClick={() => { setEditing(null); setEditorOpen(true) }} /><ScheduleClassButton href="/teach/live" /></>}
      />

      {courses.length > 0 && (
        <div className="relative mb-4 teach-reveal">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search courses…" className={inputCls + ' !mt-0 pl-9'} />
        </div>
      )}

      {currentTenant && <CourseEditorPanel open={editorOpen} onOpenChange={setEditorOpen} tenantId={currentTenant.id} course={editing} onSaved={load} />}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => <div key={i} className="card h-40 skeleton rounded-[16px]" />)}
        </div>
      ) : courses.length === 0 ? (
        <div className="card p-10 text-center teach-reveal">
          <BookOpen className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
          <h2 className="font-semibold mb-1">No courses yet</h2>
          <p className="text-sm text-[var(--muted-foreground)] mb-5">Create your first course, add sections and lessons, then publish it.</p>
          <button onClick={() => { setEditing(null); setEditorOpen(true) }} className="inline-flex items-center gap-2 h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium">
            <Plus className="w-4 h-4" /> New course
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(c => (
            <div key={c.id} className="teach-reveal card p-4 flex flex-col hover:shadow-[var(--shadow-lg)] hover:-translate-y-1 transition-all">
              <div className="flex items-start justify-between gap-2 mb-3">
                {c.thumbnail_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.thumbnail_url} alt={c.title} className="w-11 h-11 rounded-[12px] object-cover" />
                ) : (
                  <div className="w-11 h-11 rounded-[12px] grid place-items-center text-white font-bold" style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent,#1A1F2E))' }}>{c.title.slice(0, 2).toUpperCase()}</div>
                )}
                <StatusBadge status={c.status} />
              </div>
              <div className="font-medium line-clamp-2">{c.title}</div>
              {c.subtitle && <div className="text-xs text-[var(--muted-foreground)] mt-1 line-clamp-1">{c.subtitle}</div>}
              <div className="text-sm text-[var(--muted-foreground)] mt-2 flex items-center gap-3">
                <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {counts[c.id]?.students || 0}</span>
                <span className="inline-flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" /> {counts[c.id]?.lessons || 0} lessons</span>
                <span className="font-medium text-[var(--foreground)]">{fmtPrice(c.is_free ? 0 : c.price_minor, c.currency)}</span>
              </div>
              <div className="mt-3">
                <div className="h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
                  <div className="h-full bg-[var(--brand)] rounded-full transition-all duration-700" style={{ width: `${counts[c.id]?.avg || 0}%` }} />
                </div>
                <div className="text-[11px] text-[var(--muted-foreground)] mt-1">{counts[c.id]?.avg ? `${counts[c.id].avg}% avg completion` : 'No student progress yet'}</div>
              </div>
              <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[var(--border)]">
                <Link href={`/teach/courses/${c.id}`} className="flex-1 h-9 rounded-[12px] bg-[var(--brand)]/10 text-[var(--brand)] text-sm font-medium inline-flex items-center justify-center hover:bg-[var(--brand)]/15 transition">
                  Manage content
                </Link>
                <button
                  onClick={() => { setEditing(c); setEditorOpen(true) }}
                  className="h-9 w-9 grid place-items-center rounded-[12px] border border-[var(--border)] hover:bg-[var(--surface-2)] transition"
                  aria-label={`Edit ${c.title}`}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => togglePublish(c)}
                  disabled={toggling === c.id}
                  className="h-9 w-9 grid place-items-center rounded-[12px] border border-[var(--border)] hover:bg-[var(--surface-2)] transition disabled:opacity-50"
                  aria-label={c.status === 'published' ? `Unpublish ${c.title}` : `Publish ${c.title}`}
                >
                  {c.status === 'published' ? <RotateCcw className="w-4 h-4" /> : <Rocket className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {!loading && courses.length > 0 && filtered.length === 0 && (
        <div className="card p-8 text-center text-sm text-[var(--muted-foreground)] teach-reveal">No courses match “{q}”.</div>
      )}
    </>
  )
}

export default function TeachCoursesPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <TeachShell active="courses"><CoursesInner /></TeachShell>
    </Suspense>
  )
}
