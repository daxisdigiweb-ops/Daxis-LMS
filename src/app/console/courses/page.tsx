'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'

export default function CoursesPage() {
  const [courses, setCourses] = useState<any[]>([])

  useEffect(() => {
    supabase.from('courses').select('*').order('created_at', { ascending: false }).then(({ data }) => {
      setCourses(data ?? [])
    })
  }, [])

  return (
    <ConsoleShell>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Courses & Content</h1>
        <button className="px-4 py-2 rounded" style={{backgroundColor:'var(--brand)', color:'white'}}>New Course</button>
      </div>
      <div className="border rounded">
        <table className="w-full">
          <thead><tr className="border-b"><th className="p-2 text-left">Title</th><th className="p-2 text-left">Status</th><th className="p-2 text-left">Lessons</th></tr></thead>
          <tbody>
            {courses.map(c => (
              <tr key={c.id} className="border-b"><td className="p-2">{c.title}</td><td className="p-2">{c.status}</td><td className="p-2">-</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-[var(--muted)] mt-4">Video uploads go to Supabase Storage for MVP. DRM playback TODO.</p>
    </ConsoleShell>
  )
}
