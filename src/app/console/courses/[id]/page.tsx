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

  useEffect(() => {
    supabase.from('courses').select('*').eq('id', id).single().then(({ data }) => setCourse(data))
    supabase.from('modules').select('*').eq('course_id', id).order('position', { ascending: true }).then(({ data }) => setModules(data ?? []))
  }, [id])

  return (
    <ConsoleShell>
      <Link href="/console/courses" className="underline mb-4 inline-block">← Back</Link>
      <h1 className="text-2xl font-bold mb-4">{course.title}</h1>
      <p>Status: {course.status}</p>
      <div className="mt-6">
        <h2 className="font-semibold mb-2">Modules</h2>
        <ul className="list-disc pl-6">
          {modules.map(m => <li key={m.id}>{m.title}</li>)}
          {modules.length === 0 && <li className="text-[var(--muted)]">No modules yet</li>}
        </ul>
      </div>
      <p className="mt-4 text-sm text-[var(--muted)]">Lessons builder coming next.</p>
    </ConsoleShell>
  )
}
