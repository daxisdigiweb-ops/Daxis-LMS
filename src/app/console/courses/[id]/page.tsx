'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useParams } from 'next/navigation'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useAuth } from '@/lib/auth/AuthProvider'

export default function CourseDetailPage() {
  const params = useParams()
  const id = params.id as string
  const { currentTenantId } = useTenant()
  const { user } = useAuth()
  const [course, setCourse] = useState<any>(null)
  const [sections, setSections] = useState<any[]>([])
  const [tab, setTab] = useState<'details'|'curriculum'|'pricing'|'seo'>('curriculum')
  const [instructors, setInstructors] = useState<any[]>([])
  const [selectedLesson, setSelectedLesson] = useState<any>(null)
  const [form, setForm] = useState<any>({})

  const load = async () => {
    if (!currentTenantId) return
    const { data: c } = await supabase.from('courses').select('*').eq('id', id).single()
    setCourse(c)
    const { data: secs } = await supabase.from('course_sections').select('id,title,position').eq('course_id', id).order('position')
    setSections(secs || [])
    // instructors
    const { data: mem } = await supabase.from('memberships').select('user_id, profiles(id,email,full_name)').eq('tenant_id', currentTenantId).in('role',['instructor','owner','admin'])
    setInstructors((mem||[]).map((m:any)=>({ id:m.user_id, ...m.profiles })))
  }

  useEffect(()=>{ load() }, [id, currentTenantId])

  const totalLessons = sections.reduce((acc:any[], s:any)=> acc, [])
  // fetch lessons for completeness
  const [lessons, setLessons] = useState<any[]>([])
  useEffect(()=>{
    if (!id) return
    supabase.from('lessons').select('id,status,duration_sec').eq('course_id', id).then(({data})=> setLessons(data||[]))
  }, [id, sections])

  const completeness = lessons.length ? Math.round((lessons.filter(l=>l.status==='published').length/lessons.length)*100) : 0
  const totalTimeSec = lessons.reduce((s,l)=> s+(l.duration_sec||0),0)
  const fmtTime = (sec:number)=>{ const h=Math.floor(sec/3600); const m=Math.floor((sec%3600)/60); return `${h}h ${m}m` }

  const saveCourse = async (patch:any) => {
    await supabase.from('courses').update(patch).eq('id', id)
    load()
  }

  const updateLesson = async (patch:any) => {
    if (!selectedLesson) return
    await supabase.from('lessons').update(patch).eq('id', selectedLesson.id)
    setSelectedLesson({...selectedLesson, ...patch})
    load()
  }

  if (!course) return <ConsoleShell><p>Loading...</p></ConsoleShell>

  return (
    <ConsoleShell>
      <div className="mb-4 flex items-center gap-3">
        <div className="text-sm text-[var(--muted)]">Course ID: {course.id.slice(0,8)}</div>
        <div className="text-sm text-[var(--muted)]">Created {new Date(course.created_at).toLocaleDateString()}</div>
        <span className={`ml-auto px-2 py-1 rounded text-xs ${course.status==='published'?'bg-green-100 text-green-800':'bg-gray-100'}`}>{course.status}</span>
      </div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">{course.title || 'Untitled course'}</h1>
        <div className="flex gap-2">
          <button onClick={()=>saveCourse({status: course.status==='published'?'draft':'published'})} className="px-3 py-1 rounded border">{course.status==='published'?'Unpublish':'Publish'}</button>
        </div>
      </div>

      <div className="mb-4">
        <div className="text-sm mb-1">Course completeness</div>
        <div className="h-2 bg-gray-200 rounded">
          <div className="h-2 bg-[var(--brand)] rounded" style={{width:`${completeness}%`}}/>
        </div>
        <div className="text-xs text-[var(--muted)] mt-1">{sections.length} sections • {lessons.length} lessons • {fmtTime(totalTimeSec)}</div>
      </div>

      <div className="border-b mb-4 flex gap-6">
        {(['details','curriculum','pricing','seo'] as const).map(t=>(
          <button key={t} onClick={()=>setTab(t)} className={`pb-2 border-b-2 ${tab===t?'border-[var(--brand)]':'border-transparent'}`}>{t[0].toUpperCase()+t.slice(1)}</button>
        ))}
      </div>

      {tab==='details' && (
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-3">
            <div>
              <label className="text-sm">Title</label>
              <input value={course.title} onChange={e=>saveCourse({title:e.target.value})} className="border p-2 rounded w-full"/>
            </div>
            <div>
              <label className="text-sm">Subtitle</label>
              <input value={course.subtitle||''} onChange={e=>saveCourse({subtitle:e.target.value})} className="border p-2 rounded w-full"/>
            </div>
            <div>
              <label className="text-sm">Description</label>
              <textarea value={course.description||''} onChange={e=>saveCourse({description:e.target.value})} className="border p-2 rounded w-full h-24"/>
            </div>
            <div>
              <label className="text-sm">Teaching language</label>
              <input value={course.language||'en'} onChange={e=>saveCourse({language:e.target.value})} className="border p-2 rounded w-full"/>
            </div>
            <div>
              <label className="text-sm">Instructor</label>
              <select value={course.seller_id||''} onChange={e=>saveCourse({seller_id:e.target.value||null})} className="border p-2 rounded w-full">
                <option value="">None</option>
                {instructors.map(i=> <option key={i.id} value={i.id}>{i.full_name||i.email}</option>)}
              </select>
            </div>
          </div>
          <div>
            <div className="border rounded p-4">
              <div className="text-sm font-semibold mb-2">Thumbnail</div>
              <input value={course.thumbnail_url||''} onChange={e=>saveCourse({thumbnail_url:e.target.value})} className="border p-2 rounded w-full"/>
            </div>
          </div>
        </div>
      )}

      {tab==='curriculum' && (
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2">
            {sections.map(sec=>(
              <div key={sec.id} className="border rounded mb-3">
                <div className="p-3 font-semibold">{sec.title}</div>
                <div className="border-t">
                  {/* lessons list placeholder */}
                </div>
              </div>
            ))}
          </div>
          <div className="border rounded p-4">
            <div className="font-semibold mb-2">Edit lesson</div>
            {selectedLesson ? (
              <div className="space-y-2">
                <input value={selectedLesson.title} onChange={e=>updateLesson({title:e.target.value})} className="border p-2 rounded w-full"/>
                <select value={selectedLesson.status} onChange={e=>updateLesson({status:e.target.value})} className="border p-2 rounded w-full">
                  <option value="draft">draft</option>
                  <option value="published">published</option>
                  <option value="archived">archived</option>
                </select>
                <button onClick={()=>setSelectedLesson(null)} className="text-xs underline">Close</button>
              </div>
            ) : <div className="text-[var(--muted)] text-sm">Select a lesson to edit</div>}
          </div>
        </div>
      )}

      {tab==='pricing' && (
        <div className="space-y-3 max-w-md">
          <div>
            <label className="text-sm">Price (minor units)</label>
            <input type="number" value={course.price_minor} onChange={e=>saveCourse({price_minor:Number(e.target.value)})} className="border p-2 rounded w-full"/>
          </div>
          <div>
            <label className="text-sm">Compare at price</label>
            <input type="number" value={course.compare_at_minor||''} onChange={e=>saveCourse({compare_at_minor:e.target.value?Number(e.target.value):null})} className="border p-2 rounded w-full"/>
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={course.is_free} onChange={e=>saveCourse({is_free:e.target.checked})}/> Free
          </label>
        </div>
      )}

      {tab==='seo' && (
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-3">
            {['title','description','keywords'].map(k=>(
              <div key={k}>
                <label className="text-sm capitalize">{k}</label>
                <input value={course.seo?.[k]||''} onChange={e=>saveCourse({seo:{...course.seo,[k]:e.target.value}})} className="border p-2 rounded w-full"/>
              </div>
            ))}
          </div>
          <div className="border rounded p-4 bg-gray-50">
            <div className="text-sm font-semibold mb-2">Google preview</div>
            <div className="text-blue-700 underline">{course.seo?.title||course.title}</div>
            <div className="text-green-700 text-xs">example.com/course/{course.slug}</div>
            <div className="text-sm mt-1">{course.seo?.description||course.description||''}</div>
          </div>
        </div>
      )}
    </ConsoleShell>
  )
}
