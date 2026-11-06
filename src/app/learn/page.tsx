'use client'

import { useEffect, useState } from 'react'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useAuth } from '@/lib/auth/AuthProvider'
import { supabase } from '@/lib/supabase/client'

export default function LearnPage(){
  const { currentTenantId } = useTenant()
  const { user } = useAuth()
  const [courses, setCourses] = useState<any[]>([])
  const [selected, setSelected] = useState<any>(null)
  const [modules, setModules] = useState<any[]>([])
  const [lessons, setLessons] = useState<any[]>([])
  const [currentLesson, setCurrentLesson] = useState<any>(null)

  useEffect(() => {
    if (!currentTenantId || !user) return
    supabase.from('enrollments').select('course_id, courses!inner(id,title,status,tenant_id)').eq('user_id', user.id).eq('courses.tenant_id', currentTenantId).eq('courses.status','published').then(({ data }) => {
      const cs = (data ?? []).map(d => d.courses)
      setCourses(cs)
    })
  }, [currentTenantId, user])

  useEffect(() => {
    if (!selected) return
    supabase.from('modules').select('*').eq('course_id', selected.id).order('position').then(({ data }) => setModules(data ?? []))
  }, [selected])

  useEffect(() => {
    if (!selected || modules.length===0) return
    supabase.from('lessons').select('*').eq('module_id', modules[0].id).order('position').then(({ data }) => {
      setLessons(data ?? [])
      setCurrentLesson(data?.[0] ?? null)
    })
  }, [modules, selected])

  const loadLessons = async (moduleId:string) => {
    const { data } = await supabase.from('lessons').select('*').eq('module_id', moduleId).order('position')
    setLessons(data ?? [])
    setCurrentLesson(data?.[0] ?? null)
  }

  useEffect(() => {
    if (!user || !currentLesson) return
    supabase.from('lesson_progress').upsert({ user_id: user.id, lesson_id: currentLesson.id, completed_at: new Date().toISOString() }, { onConflict: 'user_id,lesson_id' })
  }, [user, currentLesson?.id])

  return (
    <div className="p-8 grid grid-cols-3 gap-6">
      <div className="col-span-1">
        <h2 className="font-semibold mb-2">My Courses</h2>
        <ul className="space-y-2">
          {courses.map(c => <li key={c.id} className="border p-2 rounded cursor-pointer hover:bg-gray-50" onClick={()=>setSelected(c)}>{c.title}</li>)}
        </ul>
        {selected && (
          <div className="mt-6">
            <h3 className="font-semibold mb-2">Modules</h3>
            <ul className="space-y-1">
              {modules.map(m => <li key={m.id} className="border p-2 rounded cursor-pointer hover:bg-gray-50" onClick={()=>loadLessons(m.id)}>{m.title}</li>)}
            </ul>
          </div>
        )}
      </div>
      <div className="col-span-2">
        <h1 className="text-2xl font-bold mb-4">Learner Home & Course Player</h1>
        {currentLesson?.video_url ? (
          <video src={currentLesson.video_url} controls className="w-full rounded border" />
        ) : <p className="text-[var(--muted)]">Select a course to start learning.</p>}
        <ul className="mt-4 space-y-1">
          {lessons.map(l => <li key={l.id} className={`p-2 border rounded cursor-pointer ${currentLesson?.id===l.id?'bg-gray-100':''}`} onClick={()=>setCurrentLesson(l)}>{l.title}</li>)}
        </ul>
      </div>
    </div>
  )
}