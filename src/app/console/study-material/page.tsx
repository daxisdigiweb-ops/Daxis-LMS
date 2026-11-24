'use client'
import { ConsoleShell } from '@/components/ConsoleShell'
import { useTenant } from '@/lib/tenant/TenantContext'
import { supabase } from '@/lib/supabase/client'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ConfirmButton } from '@/components/admin/bits'
import { fadeUp } from '@/lib/motion'
import { BookOpen, ExternalLink, FileText, Lock, Plus, Trash2, Upload, X } from 'lucide-react'

const inputCls = 'w-full border border-[var(--border)] rounded-[12px] h-11 px-3 mt-1.5 bg-[var(--bg)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30 text-sm'
const labelCls = 'text-xs text-[var(--muted-foreground)] block'

type Material = {
  id: string
  title: string
  description: string | null
  kind: string
  course_id: string | null
  file_path: string | null
  file_name: string | null
  file_size: number | null
  external_url: string | null
  is_published: boolean
  created_at: string
}

const KINDS = [
  { id: 'note', label: 'Note' },
  { id: 'pdf', label: 'PDF' },
  { id: 'dpp', label: 'DPP' },
  { id: 'link', label: 'Link' },
  { id: 'other', label: 'Other' },
]

const kindTone: Record<string, string> = {
  note: 'bg-[var(--brand-soft)] text-[var(--brand)]',
  pdf: 'bg-[var(--info-soft)] text-[var(--info)]',
  dpp: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  link: 'bg-[var(--success-soft)] text-[var(--success)]',
  other: 'bg-[var(--surface-2)] text-[var(--muted-foreground)]',
}

function fmtSize(bytes: number | null) {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1048576).toFixed(1)} MB`
}

export default function StudyMaterialPage() {
  const { currentTenant, currentTenantId } = useTenant()
  const [role, setRole] = useState('')
  const [loading, setLoading] = useState(true)
  const [materials, setMaterials] = useState<Material[]>([])
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([])
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [kind, setKind] = useState('note')
  const [courseId, setCourseId] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [externalUrl, setExternalUrl] = useState('')
  const [saving, setSaving] = useState(false)

  const canManage = role === 'owner' || role === 'admin' || role === 'staff'

  const load = useCallback(async () => {
    if (!currentTenantId) return
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    const [{ data: mats }, { data: crs }, { data: mem }] = await Promise.all([
      supabase.from('study_materials').select('id, title, description, kind, course_id, file_path, file_name, file_size, external_url, is_published, created_at').eq('tenant_id', currentTenantId).order('created_at', { ascending: false }),
      supabase.from('courses').select('id, title').eq('tenant_id', currentTenantId).order('title'),
      supabase.from('memberships').select('role').eq('user_id', user?.id ?? '').eq('tenant_id', currentTenantId).eq('is_active', true).in('role', ['owner', 'admin', 'staff']).maybeSingle(),
    ])
    setMaterials((mats as Material[]) || [])
    setCourses((crs as { id: string; title: string }[]) || [])
    setRole((mem as { role?: string } | null)?.role || '')
    setLoading(false)
  }, [currentTenantId])

  useEffect(() => { load() }, [load])
  useEffect(() => { if (!loading) fadeUp('.sm-block', 0.05) }, [loading])

  const submit = async () => {
    if (!currentTenantId) return
    if (!title.trim()) { toast.error('Title is required.'); return }
    if (kind === 'link' && !externalUrl.trim()) { toast.error('Paste the link URL.'); return }
    if (kind !== 'link' && !file) { toast.error('Choose a file to upload.'); return }
    setSaving(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      let fileMeta: { file_path?: string; file_name?: string; file_size?: number } = {}
      if (kind !== 'link' && file) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'file'
        const path = `${currentTenantId}/materials/${crypto.randomUUID()}/${safeName}`
        const { error: upErr } = await supabase.storage.from('course-media').upload(path, file)
        if (upErr) { toast.error(upErr.message || 'Upload failed.'); return }
        fileMeta = { file_path: path, file_name: file.name, file_size: file.size }
      }
      const { error } = await supabase.from('study_materials').insert({
        tenant_id: currentTenantId,
        course_id: courseId || null,
        title: title.trim(),
        description: description.trim() || null,
        kind,
        external_url: kind === 'link' ? externalUrl.trim() : null,
        created_by: user?.id || null,
        ...fileMeta,
      })
      if (error) { toast.error(error.message); return }
      toast.success('Material added')
      setTitle(''); setDescription(''); setKind('note'); setCourseId(''); setFile(null); setExternalUrl('')
      setAdding(false)
      load()
    } finally {
      setSaving(false)
    }
  }

  const togglePublish = async (m: Material) => {
    const { error } = await supabase.from('study_materials').update({ is_published: !m.is_published }).eq('id', m.id)
    if (error) { toast.error(error.message); return }
    toast.success(m.is_published ? 'Unpublished — students can no longer see it' : 'Published')
    load()
  }

  const remove = async (m: Material) => {
    const { error } = await supabase.from('study_materials').delete().eq('id', m.id)
    if (error) { toast.error(error.message); return }
    if (m.file_path) {
      const { error: rmErr } = await supabase.storage.from('course-media').remove([m.file_path])
      if (rmErr) toast.warning('Material deleted, but its file could not be removed from storage.')
    }
    toast.success('Material deleted')
    load()
  }

  const courseTitle = (id: string | null) => courses.find(c => c.id === id)?.title

  return (
    <ConsoleShell>
      <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Study material</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">Share notes, PDFs, DPPs and reference links with your students.</p>
        </div>
        {canManage && !adding && (
          <button onClick={() => setAdding(true)} className="h-10 px-4 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium inline-flex items-center gap-2">
            <Plus className="w-4 h-4" /> Add material
          </button>
        )}
      </div>

      {loading ? (
        <div className="card p-6 h-40 animate-pulse" />
      ) : !canManage ? (
        <div className="card p-6 sm-block flex items-start gap-3">
          <Lock className="w-5 h-5 text-[var(--muted-foreground)] flex-none mt-0.5" />
          <p className="text-sm text-[var(--muted-foreground)]">Study material can be added and managed by the institute owner, admins and staff only.</p>
        </div>
      ) : (
        <div className="space-y-6 max-w-3xl">
          {adding && (
            <div className="card p-5 sm-block">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)]">
                  <BookOpen className="w-3.5 h-3.5" /> New study material
                </div>
                <button onClick={() => setAdding(false)} className="p-1.5 rounded-lg hover:bg-[var(--surface-2)] transition" aria-label="Close"><X className="w-4 h-4" /></button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className={labelCls}>Title *</label>
                  <input className={inputCls} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Quadratic equations — class notes" />
                </div>
                <div>
                  <label className={labelCls}>Description</label>
                  <input className={inputCls} value={description} onChange={e => setDescription(e.target.value)} placeholder="One line about what this covers (optional)" />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Type *</label>
                    <select className={inputCls} value={kind} onChange={e => { setKind(e.target.value); setFile(null) }}>
                      {KINDS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Course (optional)</label>
                    <select className={inputCls} value={courseId} onChange={e => setCourseId(e.target.value)}>
                      <option value="">All courses</option>
                      {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                    </select>
                  </div>
                </div>
                {kind === 'link' ? (
                  <div>
                    <label className={labelCls}>Link URL *</label>
                    <input className={inputCls} value={externalUrl} onChange={e => setExternalUrl(e.target.value)} placeholder="https://…" />
                  </div>
                ) : (
                  <div>
                    <label className={labelCls}>File *</label>
                    <label className="mt-1.5 flex items-center justify-center gap-2 h-24 rounded-[12px] border border-dashed border-[var(--border)] bg-[var(--bg)] text-sm text-[var(--muted-foreground)] cursor-pointer hover:border-[var(--brand)]/50 transition">
                      <Upload className="w-4 h-4" />
                      <span className="truncate max-w-[70%]">{file ? `${file.name} · ${fmtSize(file.size)}` : 'Click to choose a file'}</span>
                      <input type="file" className="hidden" onChange={e => setFile(e.target.files?.[0] || null)} />
                    </label>
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button onClick={() => setAdding(false)} className="h-10 px-4 rounded-[12px] border border-[var(--border)] text-sm hover:bg-[var(--surface-2)] transition">Cancel</button>
                  <button onClick={submit} disabled={saving} className="h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2">
                    {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                    {saving ? 'Saving…' : 'Add material'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {materials.length === 0 ? (
            <div className="card p-10 sm-block text-center">
              <BookOpen className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
              <h2 className="text-lg font-semibold mb-1">No study material yet</h2>
              <p className="text-[var(--muted-foreground)] text-sm">Add notes, PDFs, DPPs or links — published items appear on your storefront for enrolled students.</p>
            </div>
          ) : (
            materials.map(m => (
              <div key={m.id} className="card p-4 sm-block flex items-start gap-3">
                <div className="w-9 h-9 rounded-[10px] grid place-items-center flex-none bg-[var(--brand-soft)] text-[var(--brand)]">
                  {m.kind === 'link' ? <ExternalLink className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="text-sm font-semibold">{m.title}</div>
                    <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 capitalize ${kindTone[m.kind] || kindTone.other}`}>{m.kind}</span>
                    {m.course_id && courseTitle(m.course_id) && (
                      <span className="text-[11px] text-[var(--muted-foreground)] rounded-full px-2 py-0.5 bg-[var(--surface-2)]">{courseTitle(m.course_id)}</span>
                    )}
                    {!m.is_published && <span className="text-[11px] font-semibold rounded-full px-2 py-0.5 border border-amber-200 bg-amber-50 text-amber-700">Draft</span>}
                  </div>
                  {m.description && <div className="text-xs text-[var(--muted-foreground)] mt-1">{m.description}</div>}
                  <div className="text-[11px] text-[var(--muted-foreground)] mt-1 truncate">
                    {m.kind === 'link' ? (m.external_url || '') : `${m.file_name || 'file'}${m.file_size ? ` · ${fmtSize(m.file_size)}` : ''}`}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-none">
                  <button onClick={() => togglePublish(m)} className="h-9 px-3.5 rounded-[10px] border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-2)] transition">
                    {m.is_published ? 'Unpublish' : 'Publish'}
                  </button>
                  <ConfirmButton title="Delete this material?" description={`“${m.title}” will be removed for everyone and its file will be deleted from storage.`} confirmLabel="Delete" onConfirm={() => remove(m)}>
                    <button className="h-9 w-9 grid place-items-center rounded-[10px] border border-[var(--border)] text-[var(--danger)] hover:bg-[var(--danger-bg)] transition" aria-label="Delete"><Trash2 className="w-4 h-4" /></button>
                  </ConfirmButton>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </ConsoleShell>
  )
}
