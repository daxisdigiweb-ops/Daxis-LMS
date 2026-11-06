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
  const [progressPct, setProgressPct] = useState(0)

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

  useEffect(() => {
    if (!user || !selected) return
    const compute = async () => {
      const { data: mods } = await supabase.from('modules').select('id').eq('course_id', selected.id)
      if (!mods?.length) { setProgressPct(0); return }
      const moduleIds = mods.map(m=>m.id)
      const { data: allLessons } = await supabase.from('lessons').select('id').in('module_id', moduleIds)
      const lessonsList = allLessons ?? []
      const total = lessonsList.length
      if (total===0) { setProgressPct(0); return }
      const lessonIds = lessonsList.map(l=>l.id)
      const { data: prog } = await supabase.from('lesson_progress').select('lesson_id').eq('user_id', user.id).in('lesson_id', lessonIds)
      const completed = prog?.length ?? 0
      setProgressPct(Math.round((completed/total)*100))
    }
    compute()
  }, [user, selected, modules, lessons])

  return (
    <div className="p-8 grid grid-cols-3 gap-6">
      <div className="col-span-1">
        <h2 className="font-semibold mb-2">My Courses</h2>
        <ul className="space-y-2">
          {courses.map(c => (
            <li key={c.id} className="border p-2 rounded cursor-pointer hover:bg-gray-50" onClick={()=>setSelected(c)}>
              <div>{c.title}</div>
              {selected?.id===c.id && (
                <div className="w-full bg-gray-200 rounded h-2 mt-1"><div className="bg-green-500 h-2 rounded" style={{width:`${progressPct}%`}} /></div>
              )}
            </li>
          ))}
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
        {selected && <p className="mb-2 text-sm">Progress: {progressPct}%</p>}
        {progressPct >= 100 && selected && (
          <div className="mb-4 p-3 border rounded bg-green-50">
            <p className="font-semibold">Course completed! 🎉</p>
            <button className="mt-2 px-3 py-1 rounded bg-green-600 text-white">Download Certificate</button>
          </div>
        )}
        {currentLesson?.video_url ? (
          <video src={currentLesson.video_url} controls className="w-full rounded border" />
        ) : <p className="text-[var(--muted)]">Select a course to start learning.</p>}
        <div className="mt-2">
          <button onClick={()=>{ if(user && currentLesson){ supabase.from('lesson_progress').upsert({ user_id:user.id, lesson_id:currentLesson.id, completed_at:new Date().toISOString() }, { onConflict:'user_id,lesson_id' }) }}} className="px-3 py-1 rounded border">Mark Complete</button>
        </div>
        <ul className="mt-4 space-y-1">
          {lessons.map(l => <li key={l.id} className={`p-2 border rounded cursor-pointer ${currentLesson?.id===l.id?'bg-gray-100':''}`} onClick={()=>setCurrentLesson(l)}>{l.title}</li>)}
        </ul>
      </div>
    </div>
  )
}