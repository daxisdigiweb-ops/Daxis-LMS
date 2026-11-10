'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useTenant } from '@/lib/tenant/TenantContext'
import Link from 'next/link'
import { fadeUp } from '@/lib/motion'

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

  useEffect(()=>{
    if (!loading) fadeUp('.card, table tr',0.03)
  },[loading, courses.length])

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
    if (insErr) {
      setError(insErr.message || 'Failed to create course')
      return
    }
    setTitle('')
    setShowModal(false)
    await refresh()
  }

  return (
    <ConsoleShell>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold">Courses</h1>
      </div>

      <div className="flex flex-col md:flex-row gap-3 mb-4">
        <input placeholder="Search courses..." className="flex-1 border rounded-lg px-3 py-2 text-sm bg-white"/>
        <select className="border rounded-lg px-3 py-2 text-sm bg-white"><option>All status</option></select>
        <select className="border rounded-lg px-3 py-2 text-sm bg-white"><option>All categories</option></select>
        <button onClick={()=>setShowModal(true)} className="px-4 py-2 rounded-lg bg-[var(--brand)] text-white text-sm">+ New course</button>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-xl w-[90%] max-w-md">
            <h2 className="text-lg font-semibold mb-4">New Course</h2>
            <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Course title" className="w-full border p-2 rounded mb-2"/>
            {error && <div className="text-sm text-red-600 mb-3">{error}</div>}
            <div className="flex justify-end gap-2">
              <button onClick={()=>setShowModal(false)} className="px-3 py-1 border rounded">Cancel</button>
              <button onClick={createCourse} className="px-3 py-1 rounded text-white bg-[var(--brand)]">Create</button>
            </div>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3">
            {Array.from({length:5}).map((_,i)=><div key={i} className="skeleton h-12 rounded"/>)}
          </div>
        ) : courses.length===0 ? (
          <div className="p-8 text-center">
            <div className="text-[var(--muted)] mb-3">No courses yet. Create your first course.</div>
            <button onClick={()=>setShowModal(true)} className="px-4 py-2 rounded-lg bg-[var(--brand)] text-white text-sm">+ New course</button>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-[11px] text-[var(--muted)] border-b">
                  <tr>
                    <th className="text-left p-3">COURSE</th>
                    <th className="text-left p-3">STATUS</th>
                    <th className="text-left p-3">PRICE</th>
                    <th className="text-left p-3">LESSONS</th>
                    <th className="text-left p-3">STUDENTS</th>
                    <th className="text-left p-3">CREATED</th>
                    <th className="p-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {courses.map(c => {
                    const price = c.is_free ? 'Free' : c.price_minor ? `Rs ${Math.round(c.price_minor/100)}` : '—'
                    const lessonsCount = lessonCounts[c.id]||0
                    const created = c.created_at ? new Date(c.created_at).toLocaleDateString() : '—'
                    return (
                    <tr key={c.id} className="border-b hover:bg-[var(--surface-2)]">
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[var(--surface-2)] grid place-items-center text-xs">UP</div>
                          <div>
                            <div className="font-medium"><Link href={`/console/courses/${c.id}`}>{c.title}</Link></div>
                            <div className="text-[11px] text-[var(--muted)]">{c.language || ''}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3"><span className={`text-xs px-2 py-0.5 rounded-full ${c.status==='published'?'bg-green-100 text-green-700':'bg-amber-100 text-amber-700'}`}>{c.status}</span></td>
                      <td className="p-3">{price}</td>
                      <td className="p-3">{lessonsCount}</td>
                      <td className="p-3">—</td>
                      <td className="p-3">{created}</td>
                      <td className="p-3 text-right">⋮</td>
                    </tr>
                  )})}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y">
              {courses.map(c=>{
                const price = c.is_free ? 'Free' : c.price_minor ? `Rs ${Math.round(c.price_minor/100)}` : '—'
                const lessonsCount = lessonCounts[c.id]||0
                return (
                <div key={c.id} className="p-4">
                  <div className="flex gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--surface-2)] grid place-items-center text-xs">UP</div>
                    <div className="flex-1">
                      <div className="font-medium">{c.title}</div>
                      <div className="text-[11px] text-[var(--muted)]">{c.language || ''}</div>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${c.status==='published'?'bg-green-100 text-green-700':'bg-amber-100 text-amber-700'}`}>{c.status}</span>
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-[var(--muted)]">
                    <div className="flex justify-between"><span>PRICE</span><span>{price}</span></div>
                    <div className="flex justify-between"><span>LESSONS</span><span>{lessonsCount}</span></div>
                    <div className="flex justify-between"><span>STUDENTS</span><span>—</span></div>
                  </div>
                </div>
              )})}
            </div>
          </>
        )}
      </div>

      <div className="flex justify-between items-center mt-4 text-xs text-[var(--muted)]">
        <div>Showing 1-{courses.length} of {courses.length} courses</div>
        <div className="flex gap-1">1</div>
      </div>
    </ConsoleShell>
  )
}
