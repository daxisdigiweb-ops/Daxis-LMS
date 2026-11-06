'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import Link from 'next/link'
import { useParams } from 'next/navigation'

export default function ModuleDetailPage() {
  const params = useParams()
  const id = params.id as string
  const mid = params.mid as string
  const [module, setModule] = useState<any>(null)
  const [lessons, setLessons] = useState<any[]>([])
  const [title, setTitle] = useState('')

  const load = async () => {
    const { data: m } = await supabase.from('modules').select('*').eq('id', mid).single()
    setModule(m)
    const { data: l } = await supabase.from('lessons').select('*').eq('module_id', mid).order('position', { ascending: true })
    setLessons(l ?? [])
  }

  useEffect(() => { load() }, [mid])

  const addLesson = async () => {
    if (!title.trim()) return
    await supabase.from('lessons').insert({ module_id: mid, title: title.trim(), position: lessons.length, type: 'video' })
    setTitle('')
    await load()
  }

  if (!module) return <ConsoleShell><p>Loading...</p></ConsoleShell>

  return (
    <ConsoleShell>
      <Link href={`/console/courses/${id}`} className="underline mb-4 inline-block">← Back</Link>
      <h1 className="text-2xl font-bold mb-4">{module.title}</h1>
      <div className="flex gap-2 mb-4">
        <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="New lesson title" className="border p-2 rounded flex-1"/>
        <button onClick={addLesson} className="px-3 py-2 rounded text-white" style={{backgroundColor:'var(--brand)'}}>Add Lesson</button>
      </div>
      <h2 className="font-semibold mb-2">Lessons</h2>
      <ul className="list-disc pl-6">
        {lessons.map(l => <li key={l.id}>{l.title} <span className="text-sm text-[var(--muted)]">({l.type})</span></li>)}
        {lessons.length === 0 && <li className="text-[var(--muted)]">No lessons yet</li>}
      </ul>
    </ConsoleShell>
  )
}
