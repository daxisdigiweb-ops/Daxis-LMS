'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useEffect, useRef, useState, Suspense } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useTenant } from '@/lib/tenant/TenantContext'
import Link from 'next/link'
import { ArrowLeft, Save } from 'lucide-react'
import { gsap } from 'gsap'

export default function CourseDetailPage() {
  const params = useParams()
  const id = params.id as string
  const { currentTenantId } = useTenant()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [course, setCourse] = useState<any>(null)
  const [sections, setSections] = useState<any[]>([])
  const [lessons, setLessons] = useState<any[]>([])
  const [tab, setTab] = useState<'details'|'curriculum'|'pricing'|'seo'>('curriculum')
  const [selectedLesson, setSelectedLesson] = useState<any>(null)
  const [lessonForm, setLessonForm] = useState<any>({})
  const [toast, setToast] = useState<{msg:string|null; kind:'success'|'error'}>({msg:null,kind:'success'})
  const [priceRupees, setPriceRupees] = useState<string>('')
  const [compareRupees, setCompareRupees] = useState<string>('')
  const [isFree, setIsFree] = useState(false)
  const [detailsForm, setDetailsForm] = useState<any>({})
  const [seoForm, setSeoForm] = useState<any>({})
  const [saving, setSaving] = useState(false)
  const underlineRef = useRef<HTMLDivElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)

  const load = async () => {
    if (!currentTenantId || !id) return
    const { data: c } = await supabase.from('courses').select('*').eq('id', id).single()
    setCourse(c)
    setDetailsForm({ title:c?.title||'', subtitle:c?.subtitle||'', description:c?.description||'', language:c?.language||'' })
    setSeoForm(c?.seo||{})
    setPriceRupees(c?.price_minor ? String(Math.round(c.price_minor/100)) : '')
    setCompareRupees(c?.compare_at_minor ? String(Math.round(c.compare_at_minor/100)) : '')
    setIsFree(!!c?.is_free)
    const { data: secs } = await supabase.from('course_sections').select('*').eq('course_id', id).order('position', {ascending:true})
    setSections(secs||[])
    const { data: les } = await supabase.from('lessons').select('*').eq('course_id', id).order('position', {ascending:true})
    setLessons(les||[])
  }

  useEffect(()=>{ load() }, [id, currentTenantId])

  useEffect(()=>{
    const t = searchParams.get('tab') as any
    if (t && ['details','curriculum','pricing','seo'].includes(t)) setTab(t)
  }, [searchParams])

  useEffect(()=>{ if(toast.msg){ const t=setTimeout(()=>setToast({msg:null,kind:'success'}),2000); return ()=>clearTimeout(t)} },[toast.msg])

  useEffect(()=>{
    const active = tabsRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`)
    const underline = underlineRef.current
    if (active && underline) {
      gsap.to(underline, { x: active.offsetLeft, width: active.offsetWidth, duration:0.3, ease:'power3.out' })
    }
  }, [tab])

  const lessonsBySection = (sectionId:string|null)=> lessons.filter(l=> (l.section_id||null)===sectionId).sort((a,b)=>(a.position||0)-(b.position||0))

  const addSection = async () => {
    const pos = sections.length
    const { data, error } = await supabase.from('course_sections').insert({ tenant_id:currentTenantId, course_id:id, title:'New section', position:pos }).select().single()
    if (error) { setToast({msg:error.message,kind:'error'}); return }
    if(data) { setSections([...sections, data]); setToast({msg:'Section added',kind:'success'}) }
  }

  const updateSection = async (sec:any, patch:any) => {
    const { error } = await supabase.from('course_sections').update(patch).eq('id', sec.id)
    if (error) { setToast({msg:error.message,kind:'error'}); return }
    setSections(sections.map(s=> s.id===sec.id? {...s,...patch}:s))
    setToast({msg:'Section updated',kind:'success'})
  }

  const deleteSection = async (sec:any) => {
    const { error: e1 } = await supabase.from('lessons').update({section_id:null}).eq('section_id', sec.id)
    if (e1) { setToast({msg:e1.message,kind:'error'}); return }
    const { error: e2 } = await supabase.from('course_sections').delete().eq('id', sec.id)
    if (e2) { setToast({msg:e2.message,kind:'error'}); return }
    setLessons(lessons.map(l=> l.section_id===sec.id? {...l, section_id:null}:l))
    setSections(sections.filter(s=>s.id!==sec.id))
    setToast({msg:'Section deleted',kind:'success'})
  }

  const addLesson = async (sectionId:string|null) => {
    const all = lessonsBySection(sectionId)
    const pos = all.length
    const { data, error } = await supabase.from('lessons').insert({ tenant_id:currentTenantId, course_id:id, section_id:sectionId, title:'New lesson', kind:'video', position:pos, status:'draft' }).select().single()
    if (error) { setToast({msg:error.message,kind:'error'}); return }
    if(data){
      setLessons([...lessons, data])
      openLesson(data)
      setToast({msg:'Lesson added',kind:'success'})
    }
  }

  const openLesson = (l:any) => {
    setSelectedLesson(l)
    let drip_type = 'immediate'
    if (l.drip_date) drip_type = 'date'
    else if (l.drip_days && l.drip_days > 0) drip_type = 'days'
    const secs = Number(l.duration_sec)||0
    const duration_input = `${String(Math.floor(secs/60)).padStart(2,'0')}:${String(secs%60).padStart(2,'0')}`
    setLessonForm({
      title:l.title,
      kind:l.kind||'video',
      status:l.status||'draft',
      is_free_preview:l.is_free_preview||false,
      duration_sec: secs,
      duration_input,
      durationError: '',
      drip_type,
      drip_days:l.drip_days||0,
      drip_date:l.drip_date||null,
      body:l.body||'',
      file_url:l.file_url||''
    })
  }

  const saveLesson = async () => {
    if(!selectedLesson) return
    const durStr = String(lessonForm.duration_input||'').trim()
    const durMatch = /^(\d{1,2}):([0-5]\d)$/.exec(durStr)
    if (!durMatch) {
      setLessonForm({...lessonForm, durationError:'Duration must be mm:ss'})
      return
    }
    let duration_sec = 0
    const m = Number(durMatch[1])
    const s = Number(durMatch[2])
    duration_sec = m*60 + s
    let drip_days = null
    let drip_date = null
    if (lessonForm.drip_type==='days') {
      drip_days = Number(lessonForm.drip_days)||null
    } else if (lessonForm.drip_type==='date') {
      drip_date = lessonForm.drip_date||null
    }
    const patch = {
      title: lessonForm.title,
      kind: lessonForm.kind,
      status: lessonForm.status,
      is_free_preview: lessonForm.is_free_preview,
      duration_sec,
      drip_days,
      drip_date,
      body: lessonForm.body,
      file_url: lessonForm.file_url
    }
    const { error } = await supabase.from('lessons').update(patch).eq('id', selectedLesson.id)
    if (error) { setToast({msg:error.message,kind:'error'}); return }
    setLessons(lessons.map(l=> l.id===selectedLesson.id? {...l,...patch}:l))
    setSelectedLesson({...selectedLesson,...patch})
    setToast({msg:'Lesson saved',kind:'success'})
  }

  const deleteLesson = async (l:any) => {
    const { error } = await supabase.from('lessons').delete().eq('id', l.id)
    if (error) { setToast({msg:error.message,kind:'error'}); return }
    setLessons(lessons.filter(x=>x.id!==l.id))
    setToast({msg:'Lesson deleted',kind:'success'})
  }

  const moveLesson = async (l:any, dir:number) => {
    const secId = l.section_id
    const list = lessonsBySection(secId)
    const idx = list.findIndex(x=>x.id===l.id)
    const newIdx = idx+dir
    if(newIdx<0||newIdx>=list.length) return
    const other = list[newIdx]
    const posA = l.position||0
    const posB = other.position||0
    const { error: e1 } = await supabase.from('lessons').update({position:posB}).eq('id', l.id)
    if (e1) { setToast({msg:e1.message,kind:'error'}); return }
    const { error: e2 } = await supabase.from('lessons').update({position:posA}).eq('id', other.id)
    if (e2) { setToast({msg:e2.message,kind:'error'}); return }
    load()
  }

  const moveSection = async (s:any, dir:number) => {
    const idx = sections.findIndex(x=>x.id===s.id)
    const newIdx = idx+dir
    if(newIdx<0||newIdx>=sections.length) return
    const other = sections[newIdx]
    const posA = s.position||0
    const posB = other.position||0
    const { error: e1 } = await supabase.from('course_sections').update({position:posB}).eq('id', s.id)
    if (e1) { setToast({msg:e1.message,kind:'error'}); return }
    const { error: e2 } = await supabase.from('course_sections').update({position:posA}).eq('id', other.id)
    if (e2) { setToast({msg:e2.message,kind:'error'}); return }
    load()
  }

  const saveDetails = async () => {
    const { error } = await supabase.from('courses').update({ title:detailsForm.title, subtitle:detailsForm.subtitle, description:detailsForm.description, language:detailsForm.language }).eq('id', id)
    if (error) throw error
  }

  const saveSeo = async () => {
    const { error } = await supabase.from('courses').update({ seo:seoForm }).eq('id', id)
    if (error) throw error
  }

  const savePricing = async () => {
    const price_minor = isFree?0: Math.round(Number(priceRupees||0)*100)
    const compare_at_minor = compareRupees ? Math.round(Number(compareRupees)*100) : null
    const { error } = await supabase.from('courses').update({ price_minor, compare_at_minor, is_free:isFree }).eq('id', id)
    if (error) throw error
  }

  const handleSaveChanges = async () => {
    setSaving(true)
    try {
      const results = await Promise.allSettled([saveDetails(), savePricing(), saveSeo()])
      const hasError = results.some(r=> r.status==='rejected')
      if (hasError) { setToast({msg:'Save failed',kind:'error'}); return }
      setToast({msg:'Saved',kind:'success'})
      await load()
    } finally { setSaving(false) }
  }

  if(!course) return <ConsoleShell><p>Loading...</p></ConsoleShell>

  const unsectioned = lessonsBySection(null)
  const totalLessons = lessons.length
  const completeness = totalLessons? Math.round(lessons.filter(l=>l.status==='published').length/totalLessons*100):0

  return (
    <ConsoleShell>
      {toast.msg && <div className={`fixed top-4 right-4 ${toast.kind==='error'?'bg-[var(--danger)]':'bg-[var(--success)]'} text-white px-4 py-2 rounded-[12px] shadow z-50`}>{toast.msg}</div>}
      <Link href="/console/courses" className="inline-flex items-center gap-1 text-[var(--muted)] text-sm mb-4"><ArrowLeft className="w-4 h-4"/> Back to courses</Link>
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-[var(--muted)] mb-1">YOUR WORKSPACE</div>
          <h1 className="text-2xl font-bold">{course.title || 'Untitled course'}</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-xs px-2 py-1 rounded-full ${course.status==='published'?'bg-[var(--success-soft)] text-[var(--success)]':'bg-[var(--surface-2)] text-[var(--muted)]'}`}>{course.status}</span>
          {(() => {
            const canPublish = lessons.some(l=>l.status==='published')
            const disabled = course.status!=='published' && !canPublish
            return (
              <button onClick={async()=>{
                if (disabled) { setToast({msg:'Publish at least one lesson first',kind:'error'}); return }
                const { error } = await supabase.from('courses').update({status:course.status==='published'?'draft':'published'}).eq('id',id)
                if (error) { setToast({msg:error.message,kind:'error'}); return }
                load(); setToast({msg:'Status updated',kind:'success'})
              }} disabled={disabled} className="h-11 px-4 rounded-[12px] border border-[var(--border)] text-sm font-medium disabled:opacity-50">
                {course.status==='published'?'Unpublish':'Publish'}
              </button>
            )
          })()}
          <button onClick={handleSaveChanges} disabled={saving} className="h-11 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium flex items-center gap-2 disabled:opacity-60">
            <Save className="w-4 h-4"/>
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </div>
      <div className="relative mb-6" ref={tabsRef}>
        <div className="flex gap-6">
          {(['details','curriculum','pricing','seo'] as const).map(t=>(
            <button key={t} data-tab={t} onClick={()=>{ setTab(t); router.push(`?tab=${t}`) }} className={`pb-3 text-sm ${tab===t?'text-[var(--foreground)]':'text-[var(--muted)]'}`}>{t[0].toUpperCase()+t.slice(1)}</button>
          ))}
        </div>
        <div ref={underlineRef} className="absolute bottom-0 left-0 h-[2px] bg-[var(--brand)]" style={{width:0}}/>
      </div>

      {tab==='details' && (
        <div className="card p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {['title','subtitle','description','language'].map(k=>(
              <div key={k} className="space-y-1">
                <label className="text-xs text-[var(--muted)] capitalize">{k}</label>
                <input value={detailsForm[k]||''} onChange={e=>setDetailsForm({...detailsForm,[k]:e.target.value})} className="w-full h-11 border border-[var(--border)] rounded-[12px] px-3"/>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab==='curriculum' && (
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2 space-y-3">
            <button onClick={addSection} className="px-3 py-1 bg-[var(--brand)] text-white rounded text-sm">+ Add section</button>
            {sections.map(sec=>(
              <div key={sec.id} className="border rounded">
                <div className="p-3 font-semibold flex items-center gap-2">
                  <button onClick={()=>moveSection(sec,-1)} className="text-xs">↑</button>
                  <button onClick={()=>moveSection(sec,1)} className="text-xs">↓</button>
                  <input value={sec.title} onChange={e=>setSections(sections.map(s=>s.id===sec.id?{...s,title:e.target.value}:s))} onBlur={(e)=>updateSection({id:sec.id},{title:e.target.value})} onKeyDown={e=>{if(e.key==='Enter'){e.currentTarget.blur()}}} className="flex-1 border p-1 rounded"/>
                  <ConfirmDialog title="Delete section?" description="Lessons will become Unsectioned." onConfirm={()=>deleteSection(sec)}>
                    <button className="text-xs text-red-600">Delete</button>
                  </ConfirmDialog>
                  <button onClick={()=>addLesson(sec.id)} className="text-xs ml-auto bg-[var(--brand)] text-white px-2 py-0.5 rounded">+ Add lesson</button>
                </div>
                <div className="border-t">
                  {lessonsBySection(sec.id).map(l=>(
                    <div key={l.id} className="p-2 flex items-center gap-2 border-b last:border-0">
                      <button onClick={()=>moveLesson(l,-1)} className="text-xs">↑</button>
                      <button onClick={()=>moveLesson(l,1)} className="text-xs">↓</button>
                      <span className="text-xs">{l.kind}</span>
                      <div className="flex-1">{l.title}</div>
                      <div className="text-xs text-[var(--muted)]">{Math.floor((l.duration_sec||0)/60)}:{String((l.duration_sec||0)%60).padStart(2,'0')}</div>
                      {l.is_free_preview && <span className="text-[10px] px-1 rounded bg-blue-100">Free preview</span>}
                      <span className={`text-[10px] px-1 rounded ${l.status==='published'?'bg-green-100':'bg-amber-100'}`}>{l.status}</span>
                      <button onClick={()=>openLesson(l)} className="text-xs">Edit</button>
                      <ConfirmDialog title="Delete lesson?" onConfirm={()=>deleteLesson(l)}>
                        <button className="text-xs text-red-600">Del</button>
                      </ConfirmDialog>
                    </div>
                  ))}
                  {lessonsBySection(sec.id).length===0 && <div className="p-3 text-sm text-[var(--muted)]">No lessons</div>}
                </div>
              </div>
            ))}
            <div className="border rounded">
              <div className="p-3 font-semibold">Unsectioned</div>
              <div className="border-t">
                {unsectioned.map(l=>(
                  <div key={l.id} className="p-2 flex items-center gap-2">
                    <div className="flex-1">{l.title}</div>
                    <button onClick={()=>openLesson(l)} className="text-xs">Edit</button>
                  </div>
                ))}
                {unsectioned.length===0 && <div className="p-3 text-sm text-[var(--muted)]">No unsectioned lessons</div>}
              </div>
            </div>
          </div>
          <div className="border rounded p-4">
            <div className="font-semibold mb-2">Edit lesson</div>
            {selectedLesson ? (
              <div className="space-y-2 text-sm">
                <input placeholder="Title" value={lessonForm.title||''} onChange={e=>setLessonForm({...lessonForm,title:e.target.value})} className="border p-1 rounded w-full"/>
                <select value={lessonForm.kind||'video'} onChange={e=>setLessonForm({...lessonForm,kind:e.target.value})} className="border p-1 rounded w-full">
                  {['video','pdf','text','link','audio'].map(k=> <option key={k} value={k}>{k}</option>)}
                </select>
                <select value={lessonForm.status||'draft'} onChange={e=>setLessonForm({...lessonForm,status:e.target.value})} className="border p-1 rounded w-full">
                  {['draft','published','archived'].map(s=> <option key={s} value={s}>{s}</option>)}
                </select>
                <label className="flex items-center gap-2"><input type="checkbox" checked={!!lessonForm.is_free_preview} onChange={e=>setLessonForm({...lessonForm,is_free_preview:e.target.checked})}/> Free preview</label>
                <div>Duration mm:ss</div>
                <input placeholder="00:00" value={lessonForm.duration_input||''} onChange={e=>setLessonForm({...lessonForm, duration_input:e.target.value, durationError:''})} className={`border p-1 rounded w-full ${lessonForm.durationError?'border-red-500':''}`}/>
                {lessonForm.durationError && <div className="text-xs text-red-600">{lessonForm.durationError}</div>}
                <div>Drip</div>
                <select value={lessonForm.drip_type||'immediate'} onChange={e=>setLessonForm({...lessonForm,drip_type:e.target.value})} className="border p-1 rounded w-full">
                  <option value="immediate">immediately</option>
                  <option value="days">X days after enrolment</option>
                  <option value="date">fixed date</option>
                </select>
                {lessonForm.drip_type==='days' && <input type="number" placeholder="days" value={lessonForm.drip_days||''} onChange={e=>setLessonForm({...lessonForm,drip_days:Number(e.target.value)})} className="border p-1 rounded w-full"/>}
                {lessonForm.drip_type==='date' && <input type="date" value={lessonForm.drip_date||''} onChange={e=>setLessonForm({...lessonForm,drip_date:e.target.value})} className="border p-1 rounded w-full"/>}
                <div className="text-xs text-[var(--muted)]">
                  {lessonForm.drip_type==='immediate' ? 'Available immediately' : lessonForm.drip_type==='days' ? `Unlocks ${lessonForm.drip_days||0} days after the student enrols` : lessonForm.drip_date ? `Unlocks on ${new Date(lessonForm.drip_date).toLocaleDateString()}` : 'Unlocks on a date'}
                </div>
                {lessonForm.kind==='text' && <textarea placeholder="Body" value={lessonForm.body||''} onChange={e=>setLessonForm({...lessonForm,body:e.target.value})} className="border p-1 rounded w-full h-24"/>}
                {lessonForm.kind==='link' && <input placeholder="file_url" value={lessonForm.file_url||''} onChange={e=>setLessonForm({...lessonForm,file_url:e.target.value})} className="border p-1 rounded w-full"/>}
                {['video','pdf','audio'].includes(lessonForm.kind) && <div className="text-xs text-[var(--muted)]">Upload coming soon</div>}
                <div className="flex gap-2">
                  <button onClick={saveLesson} className="px-3 py-1 bg-[var(--brand)] text-white rounded text-xs">Save</button>
                  <button onClick={()=>setSelectedLesson(null)} className="px-3 py-1 border rounded text-xs">Cancel</button>
                </div>
              </div>
            ): <div className="text-[var(--muted)] text-sm">Select a lesson to edit</div>}
          </div>
        </div>
      )}

      {tab==='pricing' && (
        <div className="card p-6 space-y-4 max-w-3xl">
          <div className="flex items-center gap-3 p-4 rounded-[12px] bg-[var(--surface-2)]">
            <input id="free" type="checkbox" checked={isFree} onChange={e=>setIsFree(e.target.checked)} className="w-4 h-4"/>
            <label htmlFor="free" className="text-sm">Free course</label>
          </div>
          {!isFree && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-[var(--muted)]">Price (Rs)</label>
                <input type="number" value={priceRupees} onChange={e=>setPriceRupees(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-[12px] px-3"/>
                {priceRupees && <div className="text-[11px] text-[var(--muted)]">Stored as {Number(priceRupees||0)*100} paise</div>}
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--muted)]">Compare-at (Rs)</label>
                <input type="number" value={compareRupees} onChange={e=>setCompareRupees(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-[12px] px-3"/>
                {compareRupees && <div className="text-[11px] text-[var(--muted)]">Stored as {Number(compareRupees||0)*100} paise</div>}
              </div>
            </div>
          )}
        </div>
      )}

      {tab==='seo' && (
        <div className="card p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {['title','description','keywords'].map(k=>(
              <div key={k} className="space-y-1">
                <div className="flex justify-between">
                  <label className="text-xs text-[var(--muted)] capitalize">{k}</label>
                  <span className="text-[11px] text-[var(--muted)]">{k==='title'?'60/60':k==='description'?'160/160':'—'}</span>
                </div>
                <input value={seoForm[k]||''} onChange={e=>setSeoForm({...seoForm,[k]:e.target.value})} className="w-full h-11 border border-[var(--border)] rounded-[12px] px-3"/>
              </div>
            ))}
          </div>
        </div>
      )}
    </ConsoleShell>
  )
}
