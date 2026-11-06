'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import Link from 'next/link'
import { useParams } from 'next/navigation'

export default function CourseDetailPage() {
  const params = useParams()
  const id = params.id as string
  const [course, setCourse] = useState<any>(null)
  const [modules, setModules] = useState<any[]>([])
  const [moduleTitle, setModuleTitle] = useState('')

  const load = async () => {
    const { data: c } = await supabase.from('courses').select('*').eq('id', id).single()
    setCourse(c)
    const { data: m } = await supabase.from('modules').select('*').eq('course_id', id).order('position', { ascending: true })
    setModules(m ?? [])
  }

  useEffect(() => { load() }, [id])

  const addModule = async () => {
    if (!moduleTitle.trim()) return
    await supabase.from('modules').insert({ course_id: id, title: moduleTitle.trim(), position: modules.length })
    setModuleTitle('')
    await load()
  }

  const togglePublish = async () => {
    const newStatus = course.status === 'published' ? 'draft' : 'published'
    await supabase.from('courses').update({ status: newStatus }).eq('id', id)
    await load()
  }

  if (!course) return <ConsoleShell><p>Loading...</p></ConsoleShell>
  return (
    <ConsoleShell>
      <Link href="/console/courses" className="underline mb-4 inline-block">← Back</Link>
      <div className="flex items-center gap-4">
        <h1 className="text-2xl font-bold mb-4">{course.title}</h1>
        <button onClick={togglePublish} className="px-3 py-1 rounded border">{course.status === 'published' ? 'Unpublish' : 'Publish'}</button>
      </div>
      <p>Status: {course.status}</p>
      <div className="mt-6">
        <div className="flex gap-2 mb-2">
          <input value={moduleTitle} onChange={e=>setModuleTitle(e.target.value)} placeholder="New module title" className="border p-2 rounded flex-1"/>
          <button onClick={addModule} className="px-3 py-2 rounded text-white" style={{backgroundColor:'var(--brand)'}}>Add Module</button>
        </div>
        <h2 className="font-semibold mb-2">Modules</h2>
        <ul className="list-disc pl-6">
          {modules.map(m => <li key={m.id}><Link href={`/console/courses/${id}/modules/${m.id}`} className="underline">{m.title}</Link></li>)}
          {modules.length === 0 && <li className="text-[var(--muted)]">No modules yet</li>}
        </ul>
      </div>
      <p className="mt-4 text-sm text-[var(--muted)]">Lessons builder coming next.</p>
    </ConsoleShell>
  )
}
