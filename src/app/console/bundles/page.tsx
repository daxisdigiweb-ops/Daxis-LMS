'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useTenant } from '@/lib/tenant/TenantContext'
import { useRole } from '@/lib/tenant/useRole'
import { supabase } from '@/lib/supabase/client'
import { useEffect, useMemo, useState } from 'react'
import { Money } from '@/components/shared/Money'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { toast } from 'sonner'
import { Plus, Search, X, Package, Trash2, Edit3 } from 'lucide-react'

const ALLOWED_ROLES = ['owner','admin','teacher','instructor','staff']

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
}
function statusStyle(s: string) {
  if (s==='published') return 'bg-[var(--success-soft)] text-[var(--success)]'
  if (s==='draft') return 'bg-[var(--surface-2)] text-[var(--muted)]'
  return 'bg-[var(--muted)]/10 text-[var(--muted)]'
}

export default function BundlesPage() {
  const { currentTenantId } = useTenant()
  const { roles, loading: roleLoading } = useRole()
  const [bundles, setBundles] = useState<any[]>([])
  const [courses, setCourses] = useState<any[]>([])
  const [itemsMap, setItemsMap] = useState<Record<string, {course_id:string, price_minor:number}[]>>({})
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<any|null>(null)
  const [form, setForm] = useState({
    title:'',
    slug:'',
    description:'',
    priceRupees:'',
    status:'draft',
    seoTitle:'',
    seoDesc:'',
  })
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([])
  const [courseSearch, setCourseSearch] = useState('')
  const [saving, setSaving] = useState(false)

  const canEdit = useMemo(()=>!roleLoading && roles.some(r=>ALLOWED_ROLES.includes(r)), [roles, roleLoading])

  useEffect(()=>{
    if (!currentTenantId) return
    load()
  }, [currentTenantId])

  const load = async () => {
    if (!currentTenantId) return
    setLoading(true)
    const { data: bundlesData, error: bErr } = await supabase.from('bundles').select('*').eq('tenant_id', currentTenantId).order('title',{ascending:true})
    if (bErr) { toast.error(bErr.message); setBundles([]); setItemsMap({}); setCourses([]); setLoading(false); return }
    const { data: coursesData, error: cErr } = await supabase.from('courses').select('id,title,price_minor,currency').eq('tenant_id', currentTenantId)
    if (cErr) { toast.error(cErr.message); }
    setCourses(coursesData||[])
    if (bundlesData && bundlesData.length) {
      const ids = bundlesData.map(b=>b.id)
      const { data: itemsData, error: iErr } = await supabase.from('bundle_items').select('bundle_id,course_id').in('bundle_id', ids)
      if (iErr) { toast.error(iErr.message); }
      const map: Record<string, {course_id:string, price_minor:number}[]> = {}
      const coursePrice = new Map((coursesData||[]).map(c=>[c.id, c.price_minor||0]))
      ;(itemsData||[]).forEach((it:any)=>{
        if (!map[it.bundle_id]) map[it.bundle_id]=[]
        map[it.bundle_id].push({course_id:it.course_id, price_minor: coursePrice.get(it.course_id)||0})
      })
      setItemsMap(map)
    } else {
      setItemsMap({})
    }
    setBundles(bundlesData||[])
    setLoading(false)
  }

  const filteredBundles = useMemo(()=>{
    if (!query) return bundles
    const q = query.toLowerCase()
    return bundles.filter(b=>b.title.toLowerCase().includes(q) || (b.slug||'').includes(q))
  }, [bundles, query])

  const openNew = () => {
    setEditing(null)
    setForm({ title:'', slug:'', description:'', priceRupees:'', status:'draft', seoTitle:'', seoDesc:'' })
    setSelectedCourseIds([])
    setCourseSearch('')
    setDrawerOpen(true)
  }

  const openEdit = async (b:any) => {
    setEditing(b)
    setForm({
      title: b.title||'',
      slug: b.slug||'',
      description: b.description||'',
      priceRupees: b.price_minor? String(b.price_minor/100):'',
      status: b.status||'draft',
      seoTitle: b.seo?.title||'',
      seoDesc: b.seo?.description||'',
    })
    const items = itemsMap[b.id]||[]
    setSelectedCourseIds(items.map(i=>i.course_id))
    setCourseSearch('')
    setDrawerOpen(true)
  }

  const closeDrawer = () => setDrawerOpen(false)

  const generateUniqueSlug = async (base:string, excludeId?:string) => {
    let slug = base || 'bundle'
    let suffix = 2
    while (true) {
      let q = supabase.from('bundles').select('id').eq('tenant_id', currentTenantId!).eq('slug', slug)
      if (excludeId) q = q.neq('id', excludeId)
      const { data } = await q.maybeSingle()
      if (!data) break
      slug = `${base}-${suffix++}`
    }
    return slug
  }

  const saveBundle = async () => {
    if (!currentTenantId) return
    if (!form.title.trim()) { toast.error('Title is required'); return }
    setSaving(true)
    const baseSlug = slugify(form.title)
    const uniqueSlug = await generateUniqueSlug(baseSlug, editing?.id)
    const priceMinor = Math.max(0, Math.round(Number(form.priceRupees||0)*100))
    const seo = { title: form.seoTitle, description: form.seoDesc }
    const payload = {
      tenant_id: currentTenantId,
      title: form.title.trim(),
      slug: uniqueSlug,
      description: form.description.trim(),
      price_minor: priceMinor,
      currency: 'INR',
      status: form.status,
      seo
    }
    let bundleId = editing?.id
    if (editing) {
      const { error } = await supabase.from('bundles').update(payload).eq('id', bundleId)
      if (error) { toast.error(error.message); setSaving(false); return }
    } else {
      const { data, error } = await supabase.from('bundles').insert(payload).select('id').single()
      if (error) { toast.error(error.message); setSaving(false); return }
      bundleId = data.id
    }
    // sync items
    const { data: existingItems, error: eErr } = await supabase.from('bundle_items').select('course_id').eq('bundle_id', bundleId)
    if (eErr) { toast.error(eErr.message); setSaving(false); return }
    const existingIds = new Set((existingItems||[]).map(i=>i.course_id))
    const desiredSet = new Set(selectedCourseIds)
    const toInsert = [...desiredSet].filter(id=>!existingIds.has(id)).map(course_id=>({bundle_id:bundleId, course_id}))
    const toDelete = [...existingIds].filter(id=>!desiredSet.has(id))
    if (toInsert.length) {
      const { error: insErr } = await supabase.from('bundle_items').insert(toInsert)
      if (insErr) { toast.error(insErr.message); setSaving(false); return }
    }
    if (toDelete.length) {
      const { error: delErr } = await supabase.from('bundle_items').delete().eq('bundle_id', bundleId).in('course_id', toDelete)
      if (delErr) { toast.error(delErr.message); setSaving(false); return }
    }
    toast.success(editing ? 'Bundle updated' : 'Bundle created')
    setDrawerOpen(false)
    await load()
    setSaving(false)
  }

  const deleteBundle = async (id:string) => {
    const { error: dErr } = await supabase.from('bundle_items').delete().eq('bundle_id', id)
    if (dErr) { toast.error(dErr.message); return }
    const { error: bErr } = await supabase.from('bundles').delete().eq('id', id)
    if (bErr) { toast.error(bErr.message); return }
    toast.success('Bundle deleted')
    await load()
  }

  const filteredCourses = useMemo(()=>{
    if (!courseSearch) return courses
    const s = courseSearch.toLowerCase()
    return courses.filter(c=>c.title.toLowerCase().includes(s))
  }, [courses, courseSearch])

  const separateTotal = useMemo(()=>{
    return selectedCourseIds.reduce((sum, id)=>{
      const c = courses.find(x=>x.id===id)
      return sum + (c?.price_minor||0)
    },0)
  }, [selectedCourseIds, courses])

  const bundlePriceMinor = Math.max(0, Math.round(Number(form.priceRupees||0)*100))
  const saveAmount = separateTotal - bundlePriceMinor
  const savePct = separateTotal>0 ? Math.round(saveAmount/separateTotal*100) : 0

  if (roleLoading || loading) {
    return (
      <ConsoleShell>
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <div className="text-[11px] uppercase tracking-wide text-[var(--muted)] mb-1">MARKETING</div>
            <div className="skeleton h-8 w-48 rounded"/>
          </div>
          <div className="skeleton h-11 w-32 rounded-[12px]"/>
        </div>
        <div className="card p-4"><div className="skeleton h-12 w-full rounded-[12px]"/></div>
      </ConsoleShell>
    )
  }

  if (!canEdit) {
    return (
      <ConsoleShell>
        <div className="card p-12 text-center">
          <div className="text-[var(--muted)]">You do not have permission to manage bundles.</div>
        </div>
      </ConsoleShell>
    )
  }

  return (
    <ConsoleShell>
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-[var(--muted)] mb-1">MARKETING</div>
          <h1 className="text-2xl font-bold">Bundles</h1>
          <p className="text-[var(--muted)] text-sm mt-1">Group courses into offers to increase conversions.</p>
        </div>
        <button onClick={openNew} className="px-4 h-11 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium flex items-center gap-2"><Plus className="w-4 h-4"/>New bundle</button>
      </div>

      <div className="card p-4 mb-4">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"/>
          <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search bundles..." className="w-full h-11 pl-9 pr-3 rounded-[12px] border border-[var(--border)] bg-white text-sm"/>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3">
            {Array.from({length:5}).map((_,i)=><div key={i} className="skeleton h-12 rounded-[12px]"/>)}
          </div>
        ) : filteredBundles.length===0 ? (
          <div className="p-12 text-center">
            <Package className="w-10 h-10 mx-auto text-[var(--muted)] mb-3"/>
            <div className="text-[var(--muted)] mb-3">No bundles yet. Group courses into a bundle.</div>
            <button onClick={openNew} className="px-4 h-11 rounded-[12px] bg-[var(--brand)] text-white text-sm">+ New bundle</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-[11px] text-[var(--muted)] border-b">
                <tr>
                  <th className="text-left p-3">BUNDLE</th>
                  <th className="text-left p-3">STATUS</th>
                  <th className="text-left p-3">PRICE</th>
                  <th className="text-left p-3">COURSES</th>
                  <th className="text-left p-3">SEPARATE TOTAL</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {filteredBundles.map(b=>{
                  const items = itemsMap[b.id]||[]
                  const count = items.length
                  const separate = items.reduce((s,i)=>s+i.price_minor,0)
                  return (
                    <tr key={b.id} className="border-b hover:bg-[var(--surface-2)]">
                      <td className="p-3">
                        <div className="font-medium">{b.title}</div>
                        <div className="text-[11px] text-[var(--muted)]">/{b.slug}</div>
                      </td>
                      <td className="p-3"><span className={`text-xs px-2 py-0.5 rounded-full ${statusStyle(b.status||'draft')}`}>{b.status||'draft'}</span></td>
                      <td className="p-3"><Money minor={b.price_minor} currency={b.currency}/></td>
                      <td className="p-3">{count}</td>
                      <td className="p-3"><Money minor={separate} currency={b.currency}/></td>
                      <td className="p-3 text-right">
                        <button onClick={()=>openEdit(b)} className="p-2 hover:bg-[var(--surface-2)] rounded-[8px]"><Edit3 className="w-4 h-4"/></button>
                        <ConfirmDialog title="Delete bundle?" description="Bundle items will be removed." onConfirm={()=>deleteBundle(b.id)}>
                          <button className="p-2 hover:bg-[var(--surface-2)] rounded-[8px]"><Trash2 className="w-4 h-4 text-[var(--danger)]"/></button>
                        </ConfirmDialog>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Drawer */}
      <div className={`fixed inset-0 z-50 ${drawerOpen?'':'pointer-events-none'}`}>
        <div className={`absolute inset-0 bg-black/40 transition-opacity ${drawerOpen?'opacity-100':'opacity-0'}`} onClick={closeDrawer}/>
        <div className={`absolute top-0 right-0 h-full w-full sm:w-[520px] bg-[var(--bg)] border-l border-[var(--border)] shadow-2xl transition-transform ${drawerOpen?'translate-x-0':'translate-x-full'} flex flex-col`}>
          <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
            <div className="font-semibold">{editing?'Edit bundle':'New bundle'}</div>
            <button onClick={closeDrawer} className="p-2 rounded-[12px] hover:bg-[var(--surface-2)]"><X className="w-4 h-4"/></button>
          </div>
          <div className="flex-1 overflow-auto p-4 space-y-4 text-sm">
            <div>
              <label className="text-[11px] uppercase text-[var(--muted)]">Title</label>
              <input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Bundle title" className="mt-1 w-full h-11 border border-[var(--border)] rounded-[12px] px-3 bg-white"/>
            </div>
            <div>
              <label className="text-[11px] uppercase text-[var(--muted)]">Slug</label>
              <input value={form.slug || slugify(form.title)} readOnly className="mt-1 w-full h-11 border border-[var(--border)] rounded-[12px] px-3 bg-[var(--surface-2)]"/>
            </div>
            <div>
              <label className="text-[11px] uppercase text-[var(--muted)]">Description</label>
              <textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Short description" className="mt-1 w-full min-h-[80px] border border-[var(--border)] rounded-[12px] px-3 py-2 bg-white"/>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] uppercase text-[var(--muted)]">Price (₹)</label>
                <input type="number" min="0" value={form.priceRupees} onChange={e=>setForm({...form,priceRupees:e.target.value})} placeholder="0" className="mt-1 w-full h-11 border border-[var(--border)] rounded-[12px] px-3 bg-white"/>
              </div>
              <div>
                <label className="text-[11px] uppercase text-[var(--muted)]">Status</label>
                <select value={form.status} onChange={e=>setForm({...form,status:e.target.value})} className="mt-1 w-full h-11 border border-[var(--border)] rounded-[12px] px-3 bg-white">
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-[11px] uppercase text-[var(--muted)]">SEO Title (60)</label>
              <input value={form.seoTitle} onChange={e=>setForm({...form,seoTitle:e.target.value})} maxLength={60} className="mt-1 w-full h-11 border border-[var(--border)] rounded-[12px] px-3 bg-white"/>
              <div className="text-[11px] text-[var(--muted)] text-right">{form.seoTitle.length}/60</div>
            </div>
            <div>
              <label className="text-[11px] uppercase text-[var(--muted)]">SEO Description (160)</label>
              <textarea value={form.seoDesc} onChange={e=>setForm({...form,seoDesc:e.target.value})} maxLength={160} className="mt-1 w-full min-h-[70px] border border-[var(--border)] rounded-[12px] px-3 py-2 bg-white"/>
              <div className="text-[11px] text-[var(--muted)] text-right">{form.seoDesc.length}/160</div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[11px] uppercase text-[var(--muted)]">Courses</label>
                <span className="text-[11px] text-[var(--muted)]">{selectedCourseIds.length} selected</span>
              </div>
              <input value={courseSearch} onChange={e=>setCourseSearch(e.target.value)} placeholder="Search courses..." className="w-full h-10 border border-[var(--border)] rounded-[12px] px-3 bg-white mb-2"/>
              <div className="border border-[var(--border)] rounded-[12px] max-h-[240px] overflow-auto bg-white">
                {filteredCourses.map(c=>(
                  <label key={c.id} className="flex items-center gap-3 px-3 py-2 hover:bg-[var(--surface-2)] cursor-pointer">
                    <input type="checkbox" checked={selectedCourseIds.includes(c.id)} onChange={e=>{
                      setSelectedCourseIds(prev=> e.target.checked ? [...prev,c.id] : prev.filter(id=>id!==c.id))
                    }}/>
                    <div className="flex-1 min-w-0">
                      <div className="truncate font-medium">{c.title}</div>
                      <div className="text-[11px] text-[var(--muted)]"><Money minor={c.price_minor} currency="INR"/></div>
                    </div>
                  </label>
                ))}
                {filteredCourses.length===0 && <div className="p-4 text-[var(--muted)] text-center">No courses</div>}
              </div>
              {separateTotal>0 && bundlePriceMinor>0 && (
                <div className="mt-2 text-[12px] text-[var(--success)]">
                  Customers save ₹{(saveAmount/100).toLocaleString('en-IN')} ({savePct}%)
                </div>
              )}
            </div>
          </div>
          <div className="p-4 border-t border-[var(--border)] flex justify-end gap-2">
            <button onClick={closeDrawer} className="px-4 h-10 border rounded-[12px]">Cancel</button>
            <button onClick={saveBundle} disabled={saving} className="px-4 h-10 rounded-[12px] bg-[var(--brand)] text-white disabled:opacity-50">{saving?'Saving...':'Save'}</button>
          </div>
        </div>
      </div>
    </ConsoleShell>
  )
}
