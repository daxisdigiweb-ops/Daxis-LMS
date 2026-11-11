'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useEffect, useRef, useState, Suspense } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useTenant } from '@/lib/tenant/TenantContext'
import Link from 'next/link'
import { ArrowLeft, Save, GripVertical, X } from 'lucide-react'
import { gsap } from 'gsap'

function SkeletonBuilder() {
  return (
    <ConsoleShell>
      <div className="h-4 w-32 bg-[var(--surface-2)] rounded animate-pulse mb-4"/>
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <div className="h-3 w-24 bg-[var(--surface-2)] rounded animate-pulse mb-2"/>
          <div className="h-8 w-64 bg-[var(--surface-2)] rounded-[12px] animate-pulse"/>
        </div>
        <div className="flex gap-3">
          <div className="h-11 w-24 bg-[var(--surface-2)] rounded-[12px] animate-pulse"/>
          <div className="h-11 w-32 bg-[var(--surface-2)] rounded-[12px] animate-pulse"/>
        </div>
      </div>
      <div className="flex gap-6 mb-6">
        {['Details','Curriculum','Pricing','SEO'].map(t=>(
          <div key={t} className="h-4 w-20 bg-[var(--surface-2)] rounded animate-pulse"/>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="h-40 bg-[var(--surface-2)] rounded-[16px] animate-pulse"/>
          <div className="h-40 bg-[var(--surface-2)] rounded-[16px] animate-pulse"/>
        </div>
        <div className="h-96 bg-[var(--surface-2)] rounded-[16px] animate-pulse"/>
      </div>
    </ConsoleShell>
  )
}

function CourseDetailInner() {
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
  const [dirty, setDirty] = useState(false)
  const underlineRef = useRef<HTMLDivElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [showBulkModal, setShowBulkModal] = useState(false)
  const [bulkFiles, setBulkFiles] = useState<any[]>([])
  const [bulkProcessing, setBulkProcessing] = useState(false)
  const [fileError, setFileError] = useState('')
  const [lessonFileUploading, setLessonFileUploading] = useState(false)
  const [lessonFileProgress, setLessonFileProgress] = useState(0)
  const [lessonFileInfo, setLessonFileInfo] = useState<any>(null)

  const safeFilename = (name:string) => {
    const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : ''
    const base = name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : name
    const clean = base.toLowerCase().replace(/\s+/g,'-').replace(/[^a-z0-9.-]/g,'')
    return ext ? `${clean}.${ext}` : clean
  }

  const validateVideoUrl = (url:string) => {
    if (!url) return { valid:false }
    const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/)
    if (ytMatch) return { valid:true, platform:'youtube', id:ytMatch[1] }
    const vimeoMatch = url.match(/vimeo\.com\/(\d+)/)
    if (vimeoMatch) return { valid:true, platform:'vimeo', id:vimeoMatch[1] }
    return { valid:false }
  }

  const load = async () => {
    if (!currentTenantId || !id) return
    const { data: c } = await supabase.from('courses').select('*').eq('id', id).single()
    setCourse(c)
    setDetailsForm({ title:c?.title||'', subtitle:c?.subtitle||'', description:c?.description||'', language:c?.language||'' })
    setSeoForm(c?.seo||{})
    setPriceRupees(c?.price_minor ? String(c.price_minor/100) : '')
    setCompareRupees(c?.compare_at_minor ? String(c.compare_at_minor/100) : '')
    setIsFree(!!c?.is_free)
    const { data: secs } = await supabase.from('course_sections').select('*').eq('course_id', id).order('position', {ascending:true})
    setSections(secs||[])
    const { data: les } = await supabase.from('lessons').select('*').eq('course_id', id).order('position', {ascending:true})
    setLessons(les||[])
    setDirty(false)
  }

  useEffect(()=>{ load() }, [id, currentTenantId])

  useEffect(()=>{
    const t = searchParams.get('tab') as any
    if (t && ['details','curriculum','pricing','seo'].includes(t)) setTab(t)
  }, [searchParams])

  useEffect(()=>{
    const handle = (e:BeforeUnloadEvent)=>{ if(dirty) e.preventDefault() }
    window.addEventListener('beforeunload', handle)
    return ()=>window.removeEventListener('beforeunload', handle)
  }, [dirty])

  useEffect(()=>{
    const active = tabsRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`)
    const underline = underlineRef.current
    if (active && underline) {
      gsap.to(underline, { x: active.offsetLeft, width: active.offsetWidth, duration:0.3, ease:'power3.out' })
    }
  }, [tab])

  useEffect(()=>{
    if(selectedLesson){
      gsap.to(drawerRef.current, { x:0, duration:0.25, ease:'power3.out' })
      gsap.to(backdropRef.current, { opacity:1, duration:0.2 })
    } else {
      gsap.to(drawerRef.current, { x:'100%', duration:0.25, ease:'power3.in' })
      gsap.to(backdropRef.current, { opacity:0, duration:0.2 })
    }
  }, [selectedLesson])

  useEffect(()=>{
    const onKey = (e:KeyboardEvent)=>{ if(e.key==='Escape') setSelectedLesson(null) }
    window.addEventListener('keydown', onKey)
    return ()=>window.removeEventListener('keydown', onKey)
  }, [])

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
    if(data){ setLessons([...lessons, data]); openLesson(data); setToast({msg:'Lesson added',kind:'success'}) }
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
    setFileError('')
    setLessonFileUploading(false)
    setLessonFileProgress(0)
    if (l.file_url) {
      const parts = l.file_url.split('/')
      const name = parts[parts.length-1]
      setLessonFileInfo({ name, path:l.file_url, size:null })
    } else {
      setLessonFileInfo(null)
    }
  }

  const saveLesson = async () => {
    if(!selectedLesson) return
    const durStr = String(lessonForm.duration_input||'').trim()
    const durMatch = /^(\d{1,2}):([0-5]\d)$/.exec(durStr)
    if (!durMatch) { setLessonForm({...lessonForm, durationError:'Duration must be mm:ss'}); return }
    if (lessonForm.kind==='video' && lessonForm.file_url) {
      const v = validateVideoUrl(lessonForm.file_url)
      if (!v.valid) { setToast({msg:'Invalid YouTube/Vimeo URL',kind:'error'}); return }
    }
    let duration_sec = Number(durMatch[1])*60 + Number(durMatch[2])
    let drip_days = null
    let drip_date = null
    if (lessonForm.drip_type==='days') drip_days = Number(lessonForm.drip_days)||null
    else if (lessonForm.drip_type==='date') drip_date = lessonForm.drip_date||null
    const patch = { title:lessonForm.title, kind:lessonForm.kind, status:lessonForm.status, is_free_preview:lessonForm.is_free_preview, duration_sec, drip_days, drip_date, body:lessonForm.body, file_url:lessonForm.file_url }
    const { error } = await supabase.from('lessons').update(patch).eq('id', selectedLesson.id)
    if (error) { setToast({msg:error.message,kind:'error'}); return }
    setLessons(lessons.map(l=> l.id===selectedLesson.id? {...l,...patch}:l))
    setSelectedLesson({...selectedLesson,...patch})
    setToast({msg:'Lesson saved',kind:'success'})
  }

  const handleLessonFileUpload = async (file:File) => {
    if (!selectedLesson || !currentTenantId) return
    setFileError('')
    const maxSize = 50*1024*1024
    if (file.size > maxSize) { setFileError('File size must be ≤50 MB'); return }
    const ext = file.name.split('.').pop()?.toLowerCase() || ''
    const allowed = lessonForm.kind==='pdf' ? ['pdf'] : lessonForm.kind==='audio' ? ['mp3','wav','m4a','aac','ogg'] : []
    if (!allowed.includes(ext)) { setFileError('Invalid file type for kind'); return }
    setLessonFileUploading(true)
    setLessonFileProgress(0)
    const safe = safeFilename(file.name)
    const path = `${currentTenantId}/${id}/${selectedLesson.id}/${safe}`
    const { error } = await supabase.storage.from('course-media').upload(path, file, { upsert:true })
    if (error) { setFileError(error.message); setLessonFileUploading(false); return }
    const { error: updErr } = await supabase.from('lessons').update({ file_url: path }).eq('id', selectedLesson.id)
    if (updErr) { setFileError(updErr.message); setLessonFileUploading(false); return }
    setLessonForm({...lessonForm, file_url:path})
    setLessonFileInfo({ name:file.name, size:file.size, path })
    setLessonFileUploading(false)
    setLessonFileProgress(100)
  }

  const removeLessonFile = async () => {
    if (!lessonFileInfo || !selectedLesson) return
    await supabase.storage.from('course-media').remove([lessonFileInfo.path])
    await supabase.from('lessons').update({ file_url: null }).eq('id', selectedLesson.id)
    setLessonForm({...lessonForm, file_url:''})
    setLessonFileInfo(null)
    setToast({msg:'File removed',kind:'success'})
  }

  const openLessonFile = async () => {
    if (!lessonFileInfo?.path) return
    const { data, error } = await supabase.storage.from('course-media').createSignedUrl(lessonFileInfo.path, 3600)
    if (error) { setToast({msg:error.message,kind:'error'}); return }
    window.open(data.signedUrl, '_blank')
  }

  const handleBulkDrop = (files: FileList | null) => {
    if (!files) return
    const arr = Array.from(files)
    const newItems = arr.map(f => {
      const ext = f.name.split('.').pop()?.toLowerCase() || ''
      let kind = 'unknown'
      if (['pdf'].includes(ext)) kind = 'pdf'
      else if (['mp3','wav','m4a','aac','ogg'].includes(ext)) kind = 'audio'
      return { id: Math.random().toString(36).slice(2), file:f, kind, sectionId: sections[0]?.id || null, status:'Waiting', progress:0, error:'' }
    }).filter(i => i.kind !== 'unknown')
    setBulkFiles(prev => [...prev, ...newItems])
  }

  const removeBulkFile = (id:string) => setBulkFiles(prev => prev.filter(i => i.id !== id))
  const updateBulkSection = (id:string, sectionId:string | null) => setBulkFiles(prev => prev.map(i => i.id===id ? {...i, sectionId} : i))

  const createBulkLessons = async () => {
    if (!currentTenantId || !id) return
    setBulkProcessing(true)
    let created = 0
    let failed = 0
    const nextPosMap = new Map<string, number>()
    for (const secId of [...new Set(bulkFiles.map(f=>f.sectionId||'__null__'))]) {
      const itemsInSec = lessons.filter(l => (l.section_id||null) === (secId==='__null__'?null:secId))
      const maxPos = itemsInSec.reduce((m,l)=> Math.max(m, l.position||0),0)
      nextPosMap.set(secId, maxPos + 1)
    }
    for (const item of bulkFiles) {
      try {
        setBulkFiles(prev => prev.map(i => i.id===item.id ? {...i, status:'Uploading'} : i))
        const maxSize = 50*1024*1024
        if (item.file.size > maxSize) throw new Error('File >50 MB')
        const ext = item.file.name.split('.').pop()?.toLowerCase() || ''
        const cleanTitle = item.file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g,' ').trim()
        const secKey = item.sectionId || '__null__'
        const pos = nextPosMap.get(secKey) || 1
        nextPosMap.set(secKey, pos + 1)
        const { data: lesson, error } = await supabase.from('lessons').insert({
          tenant_id: currentTenantId,
          course_id: id,
          section_id: item.sectionId,
          title: cleanTitle || 'Untitled',
          kind: item.kind,
          position: pos,
          status: 'draft'
        }).select().single()
        if (error) throw error
        const safe = safeFilename(item.file.name)
        const path = `${currentTenantId}/${id}/${lesson.id}/${safe}`
        const { error: upErr } = await supabase.storage.from('course-media').upload(path, item.file, { upsert:true })
        if (upErr) {
          await supabase.from('lessons').delete().eq('id', lesson.id)
          throw upErr
        }
        const { error: updErr } = await supabase.from('lessons').update({ file_url: path }).eq('id', lesson.id)
        if (updErr) {
          await supabase.storage.from('course-media').remove([path])
          await supabase.from('lessons').delete().eq('id', lesson.id)
          throw updErr
        }
        setBulkFiles(prev => prev.map(i => i.id===item.id ? {...i, status:'Done', progress:100} : i))
        created++
      } catch (e:any) {
        setBulkFiles(prev => prev.map(i => i.id===item.id ? {...i, status:'Error', error:e.message||'Failed'} : i))
        failed++
      }
    }
    setBulkProcessing(false)
    setToast({msg:`${created} lessons created, ${failed} failed`, kind: failed? 'error':'success'})
    setShowBulkModal(false)
    setBulkFiles([])
    load()
  }

  const deleteLesson = async (l:any) => {
    const { error } = await supabase.from('lessons').delete().eq('id', l.id)
    if (error) { setToast({msg:error.message,kind:'error'}); return }
    setLessons(lessons.filter(x=>x.id!==l.id))
    setSelectedLesson(null)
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
      if (results.some(r=>r.status==='rejected')) { setToast({msg:'Save failed',kind:'error'}); return }
      setToast({msg:'Saved',kind:'success'})
      await load()
    } finally { setSaving(false) }
  }

  if(!course) return <SkeletonBuilder/>

  const unsectioned = lessonsBySection(null)

  return (
    <ConsoleShell>
      {toast.msg && <div className={`fixed top-4 right-4 ${toast.kind==='error'?'bg-[var(--danger)]':'bg-[var(--success)]'} text-white px-4 py-2 rounded-[12px] shadow z-[60]`}>{toast.msg}</div>}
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
            <Save className="w-4 h-4"/>{saving ? 'Saving...' : 'Save changes'}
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
            {(['title','subtitle','description','language'] as const).map(k=>(
              <div key={k} className="space-y-1">
                <label className="text-xs text-[var(--muted)] capitalize">{k}</label>
                <input value={detailsForm[k]||''} onChange={e=>{setDetailsForm({...detailsForm,[k]:e.target.value}); setDirty(true)}} className="w-full h-11 border border-[var(--border)] rounded-[12px] px-3 bg-[var(--surface)]"/>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab==='curriculum' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <div className="flex gap-2">
            <button onClick={addSection} className="px-3 py-1 bg-[var(--brand)] text-white rounded text-sm">+ Add section</button>
            <button onClick={()=>setShowBulkModal(true)} className="px-3 py-1 border border-[var(--border)] rounded text-sm">Bulk upload</button>
            </div>
            {sections.map(sec=>(
              <div key={sec.id} className="card overflow-hidden">
                <div className="p-4 flex items-center gap-2">
                  <button onClick={()=>moveSection(sec,-1)} className="text-xs">↑</button>
                  <button onClick={()=>moveSection(sec,1)} className="text-xs">↓</button>
                  <input value={sec.title} onChange={e=>setSections(sections.map(s=>s.id===sec.id?{...s,title:e.target.value}:s))} onBlur={e=>updateSection(sec,{title:e.target.value})} className="flex-1 border border-[var(--border)] rounded-[8px] px-2 py-1 bg-[var(--surface)]"/>
                  <ConfirmDialog title="Delete section?" description="Lessons will become Unsectioned." onConfirm={()=>deleteSection(sec)}>
                    <button className="text-xs text-red-600">Delete</button>
                  </ConfirmDialog>
                  <button onClick={()=>addLesson(sec.id)} className="text-xs ml-auto bg-[var(--brand)] text-white px-2 py-0.5 rounded">+ Add lesson</button>
                </div>
                <div className="border-t border-[var(--border)]">
                  {lessonsBySection(sec.id).map(l=>(
                    <div key={l.id} className="p-3 flex items-center gap-2 hover:bg-[var(--surface-2)]">
                      <GripVertical className="w-4 h-4 text-[var(--muted)]"/>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-2)]">{l.kind}</span>
                      <div className="flex-1 text-sm">{l.title}</div>
                      <div className="text-xs text-[var(--muted)]">{Math.floor((l.duration_sec||0)/60)}:{String((l.duration_sec||0)%60).padStart(2,'0')}</div>
                      {l.is_free_preview && <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--info-soft)] text-[var(--info)]">Free preview</span>}
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${l.status==='published'?'bg-[var(--success-soft)] text-[var(--success)]':'bg-[var(--warning-soft)] text-[var(--warning)]'}`}>{l.status}</span>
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
            <div className="card border-dashed border-[var(--border)]">
              <div className="p-4 font-semibold">Unsectioned</div>
              <div className="border-t border-dashed border-[var(--border)]">
                {unsectioned.map(l=>(
                  <div key={l.id} className="p-3 flex items-center gap-2 hover:bg-[var(--surface-2)]">
                    <GripVertical className="w-4 h-4 text-[var(--muted)]"/>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-2)]">{l.kind}</span>
                    <div className="flex-1 text-sm">{l.title}</div>
                    <button onClick={()=>openLesson(l)} className="text-xs">Edit</button>
                  </div>
                ))}
                {unsectioned.length===0 && <div className="p-3 text-sm text-[var(--muted)]">No unsectioned lessons</div>}
              </div>
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className="card p-4 sticky top-4">
              <div className="font-semibold mb-2">Lesson editor</div>
              {selectedLesson ? (
                <div className="space-y-3 text-sm">
                  <input placeholder="Title" value={lessonForm.title||''} onChange={e=>setLessonForm({...lessonForm,title:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]"/>
                  <select value={lessonForm.kind||'video'} onChange={e=>setLessonForm({...lessonForm,kind:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]">
                    {['video','pdf','text','link','audio'].map(k=> <option key={k} value={k}>{k}</option>)}
                  </select>
                  <select value={lessonForm.status||'draft'} onChange={e=>setLessonForm({...lessonForm,status:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]">
                    {['draft','published','archived'].map(s=> <option key={s} value={s}>{s}</option>)}
                  </select>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={!!lessonForm.is_free_preview} onChange={e=>setLessonForm({...lessonForm,is_free_preview:e.target.checked})}/> Free preview</label>
                  <div>Duration mm:ss</div>
                  <input placeholder="00:00" value={lessonForm.duration_input||''} onChange={e=>setLessonForm({...lessonForm,duration_input:e.target.value,durationError:''})} className={`border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)] ${lessonForm.durationError?'border-red-500':''}`}/>
                  {lessonForm.durationError && <div className="text-xs text-red-600">{lessonForm.durationError}</div>}
                  <div>Drip</div>
                  <select value={lessonForm.drip_type||'immediate'} onChange={e=>setLessonForm({...lessonForm,drip_type:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]">
                    <option value="immediate">immediately</option>
                    <option value="days">X days after enrolment</option>
                    <option value="date">fixed date</option>
                  </select>
                  {lessonForm.drip_type==='days' && <input type="number" placeholder="days" value={lessonForm.drip_days||''} onChange={e=>setLessonForm({...lessonForm,drip_days:Number(e.target.value)})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]"/>}
                  {lessonForm.drip_type==='date' && <input type="date" value={lessonForm.drip_date||''} onChange={e=>setLessonForm({...lessonForm,drip_date:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]"/>}
                  <div className="text-xs text-[var(--muted)] p-2 rounded-[12px] bg-[var(--brand)]/10">
                    {lessonForm.drip_type==='immediate' ? 'Available immediately' : lessonForm.drip_type==='days' ? `Unlocks ${lessonForm.drip_days||0} days after enrolment` : lessonForm.drip_date ? `Unlocks on ${new Date(lessonForm.drip_date).toLocaleDateString()}` : 'Unlocks on a date'}
                  </div>
                  {lessonForm.kind==='text' && <textarea placeholder="Body" value={lessonForm.body||''} onChange={e=>setLessonForm({...lessonForm,body:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full h-24 bg-[var(--surface)]"/>}
                  {lessonForm.kind==='link' && <input placeholder="file_url" value={lessonForm.file_url||''} onChange={e=>setLessonForm({...lessonForm,file_url:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]"/>}
                  <div className="flex gap-2 pt-2">
                    <button onClick={saveLesson} className="flex-1 px-3 py-2 bg-[var(--brand)] text-white rounded-[12px] text-xs">Save lesson</button>
                    <button onClick={()=>setSelectedLesson(null)} className="px-3 py-2 border border-[var(--border)] rounded-[12px] text-xs">Cancel</button>
                  </div>
                </div>
              ): <div className="text-[var(--muted)] text-sm">Select a lesson to edit</div>}
            </div>
          </div>
        </div>
      )}

      {tab==='pricing' && (
        <div className="card p-6 space-y-4 max-w-3xl">
          <div className="flex items-center gap-3 p-4 rounded-[12px] bg-[var(--surface-2)]">
            <input id="free" type="checkbox" checked={isFree} onChange={e=>{setIsFree(e.target.checked); setDirty(true)}} className="w-4 h-4"/>
            <label htmlFor="free" className="text-sm">Free course</label>
          </div>
          {!isFree && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-[var(--muted)]">Price (Rs)</label>
                <input type="number" value={priceRupees} onChange={e=>{setPriceRupees(e.target.value); setDirty(true)}} className="w-full h-11 border border-[var(--border)] rounded-[12px] px-3 bg-[var(--surface)]"/>
                {priceRupees && <div className="text-[11px] text-[var(--muted)]">Stored as {Math.round(Number(priceRupees||0)*100)} paise</div>}
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--muted)]">Compare-at (Rs)</label>
                <input type="number" value={compareRupees} onChange={e=>{setCompareRupees(e.target.value); setDirty(true)}} className="w-full h-11 border border-[var(--border)] rounded-[12px] px-3 bg-[var(--surface)]"/>
                {compareRupees && <div className="text-[11px] text-[var(--muted)]">Stored as {Math.round(Number(compareRupees||0)*100)} paise</div>}
              </div>
            </div>
          )}
        </div>
      )}

      {tab==='seo' && (
        <div className="card p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(['title','description','keywords'] as const).map(k=>(
              <div key={k} className="space-y-1">
                <div className="flex justify-between">
                  <label className="text-xs text-[var(--muted)] capitalize">{k}</label>
                  <span className="text-[11px] text-[var(--muted)]">{k==='title'?'60/60':k==='description'?'160/160':'—'}</span>
                </div>
                <input value={seoForm[k]||''} onChange={e=>{setSeoForm({...seoForm,[k]:e.target.value}); setDirty(true)}} className="w-full h-11 border border-[var(--border)] rounded-[12px] px-3 bg-[var(--surface)]"/>
              </div>
            ))}
          </div>
        </div>
      )}

      <div ref={backdropRef} className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 opacity-0 pointer-events-none transition-opacity" onClick={()=>setSelectedLesson(null)}/>
      <div ref={drawerRef} className="fixed top-0 right-0 h-full w-full sm:w-[480px] bg-[var(--bg)] border-l border-[var(--border)] z-50 translate-x-full shadow-2xl flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
          <div className="font-semibold">Edit lesson</div>
          <button onClick={()=>setSelectedLesson(null)} className="p-2 rounded-[12px] hover:bg-[var(--surface-2)]"><X className="w-4 h-4"/></button>
        </div>
        <div className="flex-1 overflow-auto p-4">
          <div className="space-y-3 text-sm">
            <input placeholder="Title" value={lessonForm.title||''} onChange={e=>setLessonForm({...lessonForm,title:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]"/>
            <select value={lessonForm.kind||'video'} onChange={e=>setLessonForm({...lessonForm,kind:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]">
              {['video','pdf','text','link','audio'].map(k=> <option key={k} value={k}>{k}</option>)}
            </select>
            <select value={lessonForm.status||'draft'} onChange={e=>setLessonForm({...lessonForm,status:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]">
              {['draft','published','archived'].map(s=> <option key={s} value={s}>{s}</option>)}
            </select>
            <label className="flex items-center gap-2"><input type="checkbox" checked={!!lessonForm.is_free_preview} onChange={e=>setLessonForm({...lessonForm,is_free_preview:e.target.checked})}/> Free preview</label>
            <div>Duration mm:ss</div>
            <input placeholder="00:00" value={lessonForm.duration_input||''} onChange={e=>setLessonForm({...lessonForm,duration_input:e.target.value,durationError:''})} className={`border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)] ${lessonForm.durationError?'border-red-500':''}`}/>
            {lessonForm.durationError && <div className="text-xs text-red-600">{lessonForm.durationError}</div>}
            <div>Drip</div>
            <select value={lessonForm.drip_type||'immediate'} onChange={e=>setLessonForm({...lessonForm,drip_type:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]">
              <option value="immediate">immediately</option>
              <option value="days">X days after enrolment</option>
              <option value="date">fixed date</option>
            </select>
            {lessonForm.drip_type==='days' && <input type="number" placeholder="days" value={lessonForm.drip_days||''} onChange={e=>setLessonForm({...lessonForm,drip_days:Number(e.target.value)})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]"/>}
            {lessonForm.drip_type==='date' && <input type="date" value={lessonForm.drip_date||''} onChange={e=>setLessonForm({...lessonForm,drip_date:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]"/>}
            <div className="text-xs text-[var(--muted)] p-2 rounded-[12px] bg-[var(--brand)]/10">
              {lessonForm.drip_type==='immediate' ? 'Available immediately' : lessonForm.drip_type==='days' ? `Unlocks ${lessonForm.drip_days||0} days after enrolment` : lessonForm.drip_date ? `Unlocks on ${new Date(lessonForm.drip_date).toLocaleDateString()}` : 'Unlocks on a date'}
            </div>
            {lessonForm.kind==='text' && <textarea placeholder="Body" value={lessonForm.body||''} onChange={e=>setLessonForm({...lessonForm,body:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full h-24 bg-[var(--surface)]"/>}
            {lessonForm.kind==='link' && <input placeholder="file_url" value={lessonForm.file_url||''} onChange={e=>setLessonForm({...lessonForm,file_url:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]"/>}
            {lessonForm.kind==='video' && (
              <div className="space-y-2">
                <label className="text-xs text-[var(--muted)]">YouTube or Vimeo link</label>
                <input placeholder="https://youtu.be/..." value={lessonForm.file_url||''} onChange={e=>setLessonForm({...lessonForm,file_url:e.target.value})} className="border border-[var(--border)] rounded-[12px] px-3 py-2 w-full bg-[var(--surface)]"/>
                {lessonForm.file_url && (()=>{ const v=validateVideoUrl(lessonForm.file_url); if(!v.valid){ return <div className="text-xs bg-red-50 text-red-700 p-2 rounded">Invalid YouTube/Vimeo URL</div>} if(v.platform==='youtube'){ return <iframe src={`https://www.youtube.com/embed/${v.id}`} className="w-full aspect-video rounded-[12px] border" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen/> } if(v.platform==='vimeo'){ return <iframe src={`https://player.vimeo.com/video/${v.id}`} className="w-full aspect-video rounded-[12px] border" allow="autoplay; fullscreen" allowFullScreen/> } return null })()}
                {/* TODO Stage 19: replace with signed DRM playback (Bunny/Mux) using video_asset_id */}
              </div>
            )}
            {(lessonForm.kind==='pdf' || lessonForm.kind==='audio') && (
              <div className="space-y-2">
                <div onDragOver={e=>{e.preventDefault(); e.stopPropagation()}} onDrop={e=>{e.preventDefault(); e.stopPropagation(); const f=e.dataTransfer.files?.[0]; if(f) handleLessonFileUpload(f)}} onClick={()=>fileInputRef.current?.click()} className="border border-dashed border-[var(--border)] rounded-[12px] p-4 text-center cursor-pointer bg-[var(--surface)]">
                  <div className="text-xs text-[var(--muted)]">Drag & drop or click to upload {lessonForm.kind}</div>
                  <input ref={fileInputRef} type="file" accept={lessonForm.kind==='pdf'?'application/pdf':'.mp3,.wav,.m4a,.aac,.ogg'} className="hidden" onChange={e=>{ const f=e.target.files?.[0]; if(f) handleLessonFileUpload(f) }}/>
                </div>
                {fileError && <div className="text-xs bg-red-50 text-red-700 p-2 rounded">{fileError}</div>}
                {lessonFileUploading && <div className="w-full h-1 bg-[var(--surface-2)] rounded"><div className="h-1 bg-[var(--brand)] rounded" style={{width:`${lessonFileProgress}%`}}/></div>}
                {lessonFileInfo && (
                  <div className="p-3 border border-[var(--border)] rounded-[12px] bg-[var(--surface)] space-y-1">
                    <div className="text-xs font-medium">{lessonFileInfo.name}</div>
                    <div className="text-[10px] text-[var(--muted)]">{lessonFileInfo.size ? `${Math.round(lessonFileInfo.size/1024)} KB` : ''}</div>
                    <div className="flex gap-2">
                      <button onClick={openLessonFile} className="text-xs px-2 py-1 border rounded">Open</button>
                      <button onClick={()=>{ const input=document.createElement('input'); input.type='file'; input.accept=lessonForm.kind==='pdf'?'application/pdf':'.mp3,.wav,.m4a,.aac,.ogg'; input.onchange=e=>{ const f=(e.target as HTMLInputElement).files?.[0]; if(f) handleLessonFileUpload(f) }; input.click() }} className="text-xs px-2 py-1 border rounded">Replace</button>
                      <button onClick={removeLessonFile} className="text-xs px-2 py-1 border rounded text-red-600">Remove</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="p-4 border-t border-[var(--border)] flex justify-end gap-2">
          <button onClick={()=>setSelectedLesson(null)} className="px-4 py-2 border rounded-[12px]">Cancel</button>
          <button onClick={saveLesson} className="px-4 py-2 bg-[var(--brand)] text-white rounded-[12px]">Save lesson</button>
        </div>
      </div>
      {showBulkModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={()=>setShowBulkModal(false)} />
          <div className="relative bg-[var(--bg)] rounded-[16px] w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b border-[var(--border)] flex justify-between items-center">
              <div className="font-semibold">Bulk upload lessons</div>
              <button onClick={()=>setShowBulkModal(false)} className="p-2 rounded hover:bg-[var(--surface-2)]"><X className="w-4 h-4"/></button>
            </div>
            <div className="p-4 space-y-3 overflow-auto">
              <div onDragOver={e=>{e.preventDefault()}} onDrop={e=>{e.preventDefault(); handleBulkDrop(e.dataTransfer.files)}} onClick={()=>{ const input=document.createElement('input'); input.type='file'; input.multiple=true; input.accept='.pdf,.mp3,.wav,.m4a,.aac,.ogg'; input.onchange=e=>handleBulkDrop((e.target as HTMLInputElement).files); input.click() }} className="border border-dashed border-[var(--border)] rounded-[12px] p-6 text-center cursor-pointer bg-[var(--surface)]">
                <div className="text-sm text-[var(--muted)]">Drag & drop files here or click to select (PDF/Audio, max 50 MB each)</div>
              </div>
              <div className="space-y-2">
                {bulkFiles.map(item=>(
                  <div key={item.id} className="flex items-center gap-3 p-2 border border-[var(--border)] rounded-[12px] bg-[var(--surface)]">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm truncate">{item.file.name}</div>
                      <div className="text-[10px] text-[var(--muted)]">{item.kind} • {Math.round(item.file.size/1024)} KB • {item.status}</div>
                      {item.error && <div className="text-xs text-red-600">{item.error}</div>}
                      {item.status==='Uploading' && <div className="w-full h-1 bg-[var(--surface-2)] rounded mt-1"><div className="h-1 bg-[var(--brand)] rounded" style={{width:`${item.progress}%`}}/></div>}
                    </div>
                    <select value={item.sectionId||''} onChange={e=>updateBulkSection(item.id, e.target.value||null)} className="border border-[var(--border)] rounded px-2 py-1 text-xs bg-[var(--surface)]">
                      <option value="">Unsectioned</option>
                      {sections.map(s=> <option key={s.id} value={s.id}>{s.title}</option>)}
                    </select>
                    <button onClick={()=>removeBulkFile(item.id)} className="text-xs text-red-600">✕</button>
                  </div>
                ))}
              </div>
            </div>
            <div className="p-4 border-t border-[var(--border)] flex justify-end gap-2">
              <button onClick={()=>setShowBulkModal(false)} className="px-4 py-2 border rounded-[12px]">Cancel</button>
              <button onClick={createBulkLessons} disabled={bulkProcessing || bulkFiles.length===0} className="px-4 py-2 bg-[var(--brand)] text-white rounded-[12px] disabled:opacity-50">{bulkProcessing ? 'Creating...' : `Create ${bulkFiles.length} lessons`}</button>
            </div>
          </div>
        </div>
      )}
    </ConsoleShell>
  )
}

export default function CourseDetailPage() {
  return (
    <Suspense fallback={<SkeletonBuilder/>}>
      <CourseDetailInner/>
    </Suspense>
  )
}
