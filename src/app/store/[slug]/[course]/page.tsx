'use client'

import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { Lock, PlayCircle, ArrowLeft, Check, FileText, Clock } from 'lucide-react'

type Institute = { id: string; slug: string; name: string; branding: any }
type Course = {
  id: string; title: string; slug: string; subtitle: string | null; description: string | null
  thumbnail_url: string | null; price_minor: number; compare_at_minor: number | null
  currency: string; is_free: boolean; seo: any
}
type Section = { id: string; title: string; position: number }
type Lesson = {
  id: string; course_id: string; section_id: string | null; title: string; kind: string
  duration_sec: number | null; is_free_preview: boolean; position: number
  video_asset_id: string | null; file_url: string | null; body: string | null
}

function inr(minor: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(minor / 100)
}
function fmtDuration(sec?: number | null) {
  if (!sec) return null
  const m = Math.round(sec / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`
}
function setMeta(name: string, content: string) {
  if (typeof document === 'undefined') return
  let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null
  if (!el) { el = document.createElement('meta'); el.setAttribute('name', name); document.head.appendChild(el) }
  el.setAttribute('content', content)
}

export default function CourseDetailPage() {
  const params = useParams()
  const slug = (params?.slug as string) || ''
  const courseSlug = (params?.course as string) || ''
  const [inst, setInst] = useState<Institute | null>(null)
  const [course, setCourse] = useState<Course | null>(null)
  const [sections, setSections] = useState<Section[]>([])
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [loading, setLoading] = useState(true)
  const [missing, setMissing] = useState(false)
  const [openPreview, setOpenPreview] = useState<Lesson | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true); setMissing(false)
      const { data: instRows } = await supabase.from('public_institutes').select('*').eq('slug', slug).limit(1)
      const institute = (instRows?.[0] as Institute) || null
      if (!active) return
      if (!institute) { setMissing(true); setLoading(false); return }
      setInst(institute)
      const { data: cRows } = await supabase.from('public_courses').select('*').eq('tenant_id', institute.id).eq('slug', courseSlug).limit(1)
      const c = (cRows?.[0] as Course) || null
      if (!active) return
      if (!c) { setMissing(true); setLoading(false); return }
      setCourse(c)
      const [{ data: secRows }, { data: lesRows }] = await Promise.all([
        supabase.from('public_course_sections').select('*').eq('course_id', c.id).order('position', { ascending: true }),
        supabase.from('public_lessons').select('*').eq('course_id', c.id).order('position', { ascending: true }),
      ])
      if (!active) return
      setSections((secRows as Section[]) || [])
      setLessons((lesRows as Lesson[]) || [])
      setLoading(false)
    })()
    return () => { active = false }
  }, [slug, courseSlug])

  useEffect(() => {
    if (course) {
      const seo = course.seo || {}
      document.title = seo.title || `${course.title} — ${inst?.name || 'Course'}`
      setMeta('description', seo.description || course.subtitle || `Enroll in ${course.title}.`)
    } else if (missing) {
      document.title = 'Course not found'
    }
  }, [course, inst, missing])

  const b = inst?.branding || {}
  const brandStyle = { '--brand': b.primary || '#D93C3C', '--accent': b.accent || '#1A1F2E' } as React.CSSProperties

  // Group lessons by section (null section => ungrouped bucket at the end)
  const grouped = useMemo(() => {
    const out: { section: Section | null; items: Lesson[] }[] = []
    for (const s of sections) {
      const items = lessons.filter(l => l.section_id === s.id)
      if (items.length) out.push({ section: s, items })
    }
    const ungrouped = lessons.filter(l => !l.section_id)
    if (ungrouped.length) out.push({ section: null, items: ungrouped })
    return out
  }, [sections, lessons])

  const previewCount = lessons.filter(l => l.is_free_preview).length

  if (missing) {
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--bg)] text-[var(--foreground)] px-6">
        <div className="text-center max-w-md">
          <div className="text-6xl font-bold text-[var(--muted-foreground)] mb-3">404</div>
          <h1 className="text-2xl font-semibold mb-2">Course not found</h1>
          <p className="text-[var(--muted-foreground)] mb-6">We couldn&apos;t find this course. It may have been unpublished or the link is incorrect.</p>
          <Link href={`/store/${slug}`} className="inline-flex items-center h-11 px-5 rounded-[12px] bg-[var(--brand)] text-white font-medium">Back to store</Link>
        </div>
      </div>
    )
  }

  const hasDiscount = course && !course.is_free && course.compare_at_minor && course.compare_at_minor > course.price_minor

  return (
    <div style={brandStyle} className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      {/* Top band */}
      <header className="border-b border-[var(--border)]" style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 94%, black), var(--accent))' }}>
        <div className="max-w-6xl mx-auto px-5 py-8 md:py-12 text-white">
          <Link href={`/store/${slug}`} className="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white mb-5">
            <ArrowLeft className="w-4 h-4" /> {inst?.name || 'Store'}
          </Link>
          {loading ? (
            <div className="space-y-3">
              <div className="h-9 w-2/3 bg-white/15 rounded-[12px] animate-pulse" />
              <div className="h-5 w-1/2 bg-white/10 rounded-[10px] animate-pulse" />
            </div>
          ) : (
            <>
              <h1 className="text-2xl md:text-4xl font-bold leading-tight max-w-3xl">{course?.title}</h1>
              {course?.subtitle && <p className="text-white/80 mt-3 max-w-2xl">{course.subtitle}</p>}
              <div className="flex items-center gap-4 mt-4 text-sm text-white/70">
                <span>{lessons.length} lesson{lessons.length === 1 ? '' : 's'}</span>
                {previewCount > 0 && <span>· {previewCount} free preview{previewCount === 1 ? '' : 's'}</span>}
              </div>
            </>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 py-8 md:py-10 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-8">
        {/* Left: description + curriculum */}
        <div className="min-w-0">
          {loading ? (
            <div className="space-y-4">
              <div className="h-6 w-40 skeleton rounded" />
              <div className="h-24 w-full skeleton rounded" />
              <div className="h-6 w-40 skeleton rounded mt-6" />
              {[...Array(3)].map((_, i) => <div key={i} className="h-12 w-full skeleton rounded" />)}
            </div>
          ) : (
            <>
              {course?.description && (
                <section className="mb-8">
                  <h2 className="text-lg font-semibold mb-3">About this course</h2>
                  <p className="text-[var(--muted-foreground)] leading-relaxed whitespace-pre-line">{course.description}</p>
                </section>
              )}

              <section>
                <h2 className="text-lg font-semibold mb-3">Course content</h2>
                <div className="space-y-5">
                  {grouped.length === 0 && (
                    <p className="text-[var(--muted-foreground)] text-sm">The curriculum for this course will be available soon.</p>
                  )}
                  {grouped.map((g, gi) => (
                    <div key={g.section?.id || `ungrouped-${gi}`} className="card overflow-hidden">
                      {g.section && (
                        <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--surface-2)] font-medium text-sm">
                          {g.section.title}
                        </div>
                      )}
                      <ul>
                        {g.items.map(l => {
                          const dur = fmtDuration(l.duration_sec)
                          return (
                            <li key={l.id} className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)] last:border-b-0">
                              {l.is_free_preview
                                ? <PlayCircle className="w-4 h-4 text-[var(--brand)] flex-none" />
                                : (l.kind === 'pdf' || l.kind === 'text')
                                  ? <FileText className="w-4 h-4 text-[var(--muted-foreground)] flex-none" />
                                  : <Lock className="w-4 h-4 text-[var(--muted-foreground)] flex-none" />}
                              <span className="flex-1 text-sm min-w-0 truncate">{l.title}</span>
                              {dur && (
                                <span className="text-xs text-[var(--muted-foreground)] flex items-center gap-1 flex-none">
                                  <Clock className="w-3 h-3" /> {dur}
                                </span>
                              )}
                              {l.is_free_preview ? (
                                <button onClick={() => setOpenPreview(l)} className="text-xs font-medium text-[var(--brand)] border border-[var(--brand)]/30 rounded-full px-2.5 py-1 flex-none hover:bg-[var(--brand)]/5">
                                  Preview
                                </button>
                              ) : (
                                <span className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)] flex-none">Locked</span>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>

        {/* Right: purchase card */}
        <aside className="lg:sticky lg:top-6 h-fit">
          <div className="card overflow-hidden">
            {course?.thumbnail_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={course.thumbnail_url} alt={course?.title || ''} className="h-40 w-full object-cover" />
            ) : (
              <div className="h-32 w-full grid place-items-center text-white" style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent))' }}>
                <span className="text-3xl font-bold opacity-90">{(course?.title || '?').charAt(0).toUpperCase()}</span>
              </div>
            )}
            <div className="p-5">
              {loading ? (
                <div className="h-8 w-24 skeleton rounded" />
              ) : course?.is_free ? (
                <div className="text-2xl font-bold text-[var(--brand)]">Free</div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold">{course && inr(course.price_minor)}</span>
                  {hasDiscount && <span className="text-[var(--muted-foreground)] line-through">{course && inr(course.compare_at_minor!)}</span>}
                </div>
              )}

              <Link
                href={`/store/${slug}/cart?add=${course?.id || ''}`}
                aria-disabled={loading}
                className={`mt-4 inline-flex items-center justify-center w-full h-12 rounded-[12px] bg-[var(--brand)] text-white font-semibold hover:opacity-90 transition ${loading ? 'opacity-50 pointer-events-none' : ''}`}
              >
                {course?.is_free ? 'Enroll for free' : 'Buy now'}
              </Link>

              <ul className="mt-5 space-y-2 text-sm text-[var(--muted-foreground)]">
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[var(--brand)]" /> Lifetime access</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[var(--brand)]" /> Learn at your own pace</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[var(--brand)]" /> {lessons.length} lesson{lessons.length === 1 ? '' : 's'}</li>
                {previewCount > 0 && <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[var(--brand)]" /> Free preview available</li>}
              </ul>
            </div>
          </div>
        </aside>
      </main>

      {/* Preview panel */}
      {openPreview && (
        <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={() => setOpenPreview(null)}>
          <div className="bg-[var(--surface)] rounded-[16px] max-w-2xl w-full max-h-[85vh] overflow-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border)]">
              <div className="font-semibold text-sm flex items-center gap-2"><PlayCircle className="w-4 h-4 text-[var(--brand)]" /> Preview — {openPreview.title}</div>
              <button onClick={() => setOpenPreview(null)} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] text-xl leading-none">×</button>
            </div>
            <div className="p-5">
              {openPreview.body ? (
                <div className="prose-sm whitespace-pre-line text-[var(--foreground)]">{openPreview.body}</div>
              ) : openPreview.file_url ? (
                (openPreview.file_url.toLowerCase().endsWith('.pdf')) ? (
                  <iframe src={openPreview.file_url} className="w-full h-[60vh] rounded-[10px] border border-[var(--border)]" title={openPreview.title} />
                ) : openPreview.kind === 'video' ? (
                  // eslint-disable-next-line jsx-a11y/media-has-caption
                  <video src={openPreview.file_url} controls className="w-full rounded-[10px]" />
                ) : (
                  <a href={openPreview.file_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center h-11 px-5 rounded-[12px] bg-[var(--brand)] text-white font-medium">Open preview</a>
                )
              ) : (
                <div className="text-center py-10">
                  <PlayCircle className="w-10 h-10 text-[var(--brand)] mx-auto mb-3" />
                  <p className="text-[var(--muted-foreground)] text-sm">This preview will play once the institute adds the lesson media.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
