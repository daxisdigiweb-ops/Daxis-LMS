'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useTenant } from '@/lib/tenant/TenantContext'
import Link from 'next/link'
import { fadeUp } from '@/lib/motion'
import { Search, BookOpen } from 'lucide-react'
import { Money } from '@/components/shared/Money'

export default function CoursesPage() {
  const { currentTenantId } = useTenant()
  const [courses, setCourses] = useState<any[]>([])
  const [lessonCounts, setLessonCounts] = useState<Record<string,number>>({})
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')

  const refresh = async () => {
    if (!currentTenantId) return
    setLoading(true)
    const { data } = await supabase.from('courses').select('*').eq('tenant_id', currentTenantId).order('created_at', { ascending: false })
    setCourses(data ?? [])
    const { data: lessons } = await supabase.from('lessons').select('course_id').eq('tenant_id', currentTenantId)
    const counts:Record<string,number> = {}
    ;(lessons||[]).forEach((l:any)=>{ counts[l.course_id]=(counts[l.course_id]||0)+1 })
    setLessonCounts(counts)
    setLoading(false)
  }

  useEffect(() => { refresh() }, [currentTenantId])
  useEffect(()=>{ if (!loading) fadeUp('.row-item',0.03) },[loading, courses.length])

  const slugify = (s:string) => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
  const createCourse = async () => {
    if (!currentTenantId || !title.trim()) return
    setError('')
    let base = slugify(title.trim())
    let slug = base
    let suffix = 2
    while (true) {
      const { data: existing } = await supabase.from('courses').select('slug').eq('tenant_id', currentTenantId).eq('slug', slug).maybeSingle()
      if (!existing) break
      slug = `${base}-${suffix++}`
    }
    const { error: insErr } = await supabase.from('courses').insert({ tenant_id: currentTenantId, title: title.trim(), slug, status: 'draft' })
    if (insErr) { setError(insErr.message || 'Failed to create course'); return }
    setTitle('')
    setShowModal(false)
    await refresh()
  }

  const initials = (t:string)=> t.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase()
  const fmtDate = (d?:string)=> d ? new Date(d).toLocaleDateString('en-IN',{ day:'numeric', month:'short', year:'numeric' }) : '—'
  const statusStyle = (s:string)=> {
    if (s==='published') return 'bg-[var(--success-soft)] text-[var(--success)]'
    if (s==='draft') return 'bg-[var(--surface-2)] text-[var(--muted)]'
    return 'bg-[var(--muted)]/10 text-[var(--muted)]'
  }

  return (
    <ConsoleShell>
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-[var(--muted)] mb-1">YOUR WORKSPACE</div>
          <h1 className="text-2xl font-bold">Courses</h1>
          <p className="text-[var(--muted)] text-sm mt-1">Create and manage learning experiences for your students.</p>
        </div>
        <button onClick={()=>setShowModal(true)} className="px-4 h-11 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium">+ New course</button>
      </div>

      <div className="card p-4 mb-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"/>
            <input placeholder="Search courses..." className="w-full h-11 pl-9 pr-3 rounded-[12px] border border-[var(--border)] bg-white text-sm"/>
          </div>
          <select className="h-11 rounded-[12px] border border-[var(--border)] bg-white text-sm px-3"><option>All status</option></select>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-[16px] w-[90%] max-w-md p-6">
            <h2 className="text-lg font-semibold mb-4">New Course</h2>
            <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Course title" className="w-full h-11 border border-[var(--border)] rounded-[12px] px-3 mb-3"/>
            {error && <div className="text-sm text-[var(--danger)] mb-3">{error}</div>}
            <div className="flex justify-end gap-2">
              <button onClick={()=>setShowModal(false)} className="px-3 h-10 border rounded-[12px]">Cancel</button>
              <button onClick={createCourse} className="px-3 h-10 rounded-[12px] text-white bg-[var(--brand)]">Create</button>
            </div>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3">
            {Array.from({length:5}).map((_,i)=><div key={i} className="skeleton h-12 rounded-[12px]"/>)}
          </div>
        ) : courses.length===0 ? (
          <div className="p-12 text-center">
            <BookOpen className="w-10 h-10 mx-auto text-[var(--muted)] mb-3"/>
            <div className="text-[var(--muted)] mb-3">No courses yet. Create your first course.</div>
            <button onClick={()=>setShowModal(true)} className="px-4 h-11 rounded-[12px] bg-[var(--brand)] text-white text-sm">+ New course</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-[11px] text-[var(--muted)] border-b">
                <tr>
                  <th className="text-left p-3">COURSE</th>
                  <th className="text-left p-3">STATUS</th>
                  <th className="text-left p-3">PRICE</th>
                  <th className="text-left p-3">LESSONS</th>
                  <th className="text-left p-3">CREATED</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {courses.map(c=>(
                  <tr key={c.id} className="row-item border-b hover:bg-[var(--surface-2)]">
                    <td className="p-3">
                      <Link href={`/console/courses/${c.id}`} className="flex items-center gap-3">
                        {c.thumbnail_url ? <img src={c.thumbnail_url} className="w-9 h-9 rounded-lg object-cover"/> : <div className="w-9 h-9 rounded-lg bg-[color-mix(in_srgb,var(--brand)_12%,var(--surface))] grid place-items-center text-xs font-semibold" style={{color:'var(--brand)'}}>{initials(c.title)}</div>}
                        <div>
                          <div className="font-medium">{c.title}</div>
                          <div className="text-[11px] text-[var(--muted)]">{c.language || ''}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="p-3"><span className={`text-xs px-2 py-0.5 rounded-full ${statusStyle(c.status)}`}>{c.status}</span></td>
                    <td className="p-3">{c.is_free ? 'Free' : <Money minor={c.price_minor} currency={c.currency}/>}</td>
                    <td className="p-3">{lessonCounts[c.id]||0}</td>
                    <td className="p-3">{fmtDate(c.created_at)}</td>
                    <td className="p-3 text-right">⋮</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ConsoleShell>
  )
}
