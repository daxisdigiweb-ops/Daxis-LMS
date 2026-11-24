'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { fadeUp } from '@/lib/motion'
import { toast } from 'sonner'
import { BookOpen, ExternalLink, FileText } from 'lucide-react'

type Institute = { id: string; name: string; branding: { logo_url?: string; primary?: string; accent?: string } | null }
type Material = {
  id: string
  title: string
  description: string | null
  kind: string
  file_path: string | null
  external_url: string | null
  course_id: string | null
}

const kindTone: Record<string, string> = {
  note: 'bg-[var(--brand-soft)] text-[var(--brand)]',
  pdf: 'bg-[var(--info-soft)] text-[var(--info)]',
  dpp: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  link: 'bg-[var(--success-soft)] text-[var(--success)]',
  other: 'bg-[var(--surface-2)] text-[var(--muted-foreground)]',
}

function setMeta(name: string, content: string) {
  if (typeof document === 'undefined') return
  let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute('name', name)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

export default function MaterialsPage() {
  const params = useParams()
  const slug = (params?.slug as string) || ''
  const [inst, setInst] = useState<Institute | null>(null)
  const [materials, setMaterials] = useState<Material[]>([])
  const [courseTitles, setCourseTitles] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [missing, setMissing] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setMissing(false)
    const { data: instRows } = await supabase.from('public_institutes').select('*').eq('slug', slug).limit(1)
    const institute = (instRows?.[0] as Institute) || null
    if (!institute) { setMissing(true); setLoading(false); return }
    setInst(institute)

    const { data: mats } = await supabase
      .from('study_materials')
      .select('id, title, description, kind, file_path, external_url, course_id')
      .eq('tenant_id', institute.id)
      .eq('is_published', true)
      .order('created_at', { ascending: false })
    const rows = (mats as Material[]) || []
    setMaterials(rows)

    const courseIds = Array.from(new Set(rows.map(m => m.course_id).filter(Boolean) as string[]))
    if (courseIds.length) {
      const { data: crs } = await supabase.from('courses').select('id, title').in('id', courseIds)
      const map: Record<string, string> = {}
      ;(crs || []).forEach((c: { id: string; title: string }) => { map[c.id] = c.title })
      setCourseTitles(map)
    }
    setLoading(false)
  }, [slug])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (inst) {
      document.title = `${inst.name} — Study material`
      setMeta('description', `Notes, PDFs and resources shared by ${inst.name}.`)
    } else if (missing) {
      document.title = 'Institute not found'
    }
  }, [inst, missing])

  useEffect(() => {
    if (!loading && materials.length) fadeUp('.sm-card', 0.05)
  }, [loading, materials])

  const openMaterial = async (m: Material) => {
    if (m.external_url && !m.file_path) { window.open(m.external_url, '_blank', 'noopener'); return }
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.access_token) { toast.error('Sign in with your student account to open study material.'); return }
    const res = await fetch('/api/study-material/signed-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ materialId: m.id }),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json.url) { toast.error(json.error || 'Could not open the file.'); return }
    window.open(json.url, '_blank', 'noopener')
  }

  const b = inst?.branding || {}
  const brandStyle = { '--brand': b.primary || '#D93C3C', '--accent': b.accent || '#1A1F2E' } as React.CSSProperties

  if (missing) {
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--bg)] text-[var(--foreground)] px-6">
        <div className="text-center max-w-md">
          <div className="text-6xl font-bold text-[var(--muted-foreground)] mb-3">404</div>
          <h1 className="text-2xl font-semibold mb-2">Institute not found</h1>
          <Link href="/" className="inline-flex items-center h-11 px-5 rounded-[12px] bg-[var(--brand)] text-white font-medium">Back to home</Link>
        </div>
      </div>
    )
  }

  return (
    <div style={brandStyle} className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <header
        className="border-b border-[var(--border)]"
        style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--brand) 10%, var(--bg)), var(--bg))' }}
      >
        <div className="max-w-4xl mx-auto px-5 py-8 md:py-10">
          <div className="flex items-center gap-4">
            {b.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.logo_url} alt={inst?.name || ''} className="h-14 w-14 rounded-[14px] object-cover border border-[var(--border)] bg-white" />
            ) : (
              <div className="h-14 w-14 rounded-[14px] grid place-items-center text-white text-2xl font-bold" style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent))' }}>
                {(inst?.name || '?').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <div className="text-[11px] uppercase tracking-wide text-[var(--brand)] font-semibold">Study Material</div>
              <h1 className="text-2xl md:text-3xl font-bold leading-tight">{inst?.name}</h1>
              <p className="text-[var(--muted-foreground)] text-sm mt-1">Notes, PDFs, DPPs and links shared by your institute.</p>
            </div>
          </div>
          {!loading && (
            <div className="flex items-center gap-5 mt-5 text-sm">
              <Link href={`/store/${slug}`} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">Courses</Link>
              <Link href={`/store/${slug}/materials`} className="font-medium text-[var(--brand)]">Study material</Link>
              <Link href={`/store/${slug}/attendance`} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">Attendance</Link>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-5 py-8">
        {loading ? (
          <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="h-20 w-full skeleton rounded-[12px]" />)}</div>
        ) : materials.length === 0 ? (
          <div className="card p-12 text-center">
            <BookOpen className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
            <h2 className="text-lg font-semibold mb-1">No study material yet</h2>
            <p className="text-[var(--muted-foreground)]">Material published by your institute will appear here. If you are enrolled, make sure you are signed in.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {materials.map(m => (
              <div key={m.id} className="sm-card card p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-[10px] grid place-items-center flex-none bg-[var(--brand-soft)] text-[var(--brand)]">
                  {m.kind === 'link' ? <ExternalLink className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="text-sm font-semibold">{m.title}</div>
                    <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 capitalize ${kindTone[m.kind] || kindTone.other}`}>{m.kind}</span>
                    {m.course_id && courseTitles[m.course_id] && (
                      <span className="text-[11px] text-[var(--muted-foreground)] rounded-full px-2 py-0.5 bg-[var(--surface-2)]">{courseTitles[m.course_id]}</span>
                    )}
                  </div>
                  {m.description && <div className="text-xs text-[var(--muted-foreground)] mt-1">{m.description}</div>}
                </div>
                <button onClick={() => openMaterial(m)} className="h-9 px-4 rounded-[10px] bg-[var(--brand)] text-white text-sm font-medium flex-none hover:opacity-90 transition">
                  Open
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      <footer className="border-t border-[var(--border)] mt-8">
        <div className="max-w-4xl mx-auto px-5 py-6 text-sm text-[var(--muted-foreground)] flex flex-wrap items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} {inst?.name}</span>
        </div>
      </footer>
    </div>
  )
}
