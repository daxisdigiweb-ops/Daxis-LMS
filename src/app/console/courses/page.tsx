'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useTenant } from '@/lib/tenant/TenantContext'
import Link from 'next/link'

export default function CoursesPage() {
  const { currentTenantId } = useTenant()
  const [courses, setCourses] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [title, setTitle] = useState('')

  const refresh = async () => {
    if (!currentTenantId) return
    setLoading(true)
    const { data } = await supabase.from('courses').select('*').eq('tenant_id', currentTenantId).order('created_at', { ascending: false })
    setCourses(data ?? [])
    setLoading(false)
  }

  useEffect(() => { refresh() }, [currentTenantId])

  const createCourse = async () => {
    if (!currentTenantId || !title.trim()) return
    await supabase.from('courses').insert({ tenant_id: currentTenantId, title: title.trim(), status: 'draft' })
    setTitle('')
    setShowModal(false)
    await refresh()
  }

  return (
    <ConsoleShell>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Courses & Content</h1>
        <button onClick={()=>setShowModal(true)} className="px-4 py-2 rounded" style={{backgroundColor:'var(--brand)', color:'white'}}>New Course</button>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
          <div className="bg-white p-6 rounded w-96">
            <h2 className="text-lg font-semibold mb-4">New Course</h2>
            <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Course title" className="w-full border p-2 rounded mb-4"/>
            <div className="flex justify-end gap-2">
              <button onClick={()=>setShowModal(false)} className="px-3 py-1 border rounded">Cancel</button>
              <button onClick={createCourse} className="px-3 py-1 rounded text-white" style={{backgroundColor:'var(--brand)'}}>Create</button>
            </div>
          </div>
        </div>
      )}

      <div className="border rounded">
        <table className="w-full">
          <thead><tr className="border-b"><th className="p-2 text-left">Title</th><th className="p-2 text-left">Status</th><th className="p-2 text-left">Lessons</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={3} className="p-4">Loading...</td></tr> : courses.map(c => (
              <tr key={c.id} className="border-b"><td className="p-2"><Link href={`/console/courses/${c.id}`} className="underline">{c.title}</Link></td><td className="p-2">{c.status}</td><td className="p-2">-</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-[var(--muted)] mt-4">Video uploads go to Supabase Storage for MVP. DRM playback TODO.</p>
    </ConsoleShell>
  )
}
