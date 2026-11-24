'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { fadeUp } from '@/lib/motion'

type Institute = {
  id: string
  slug: string
  name: string
  branding: { logo_url?: string; primary?: string; accent?: string; favicon?: string } | null
  pack?: string
}

type Course = {
  id: string
  title: string
  slug: string
  subtitle: string | null
  description: string | null
  thumbnail_url: string | null
  price_minor: number
  compare_at_minor: number | null
  currency: string
  is_free: boolean
  seo: any
  created_at: string
}

function inr(minor: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(minor / 100)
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

export default function StorefrontPage() {
  const params = useParams()
  const slug = (params?.slug as string) || ''
  const [inst, setInst] = useState<Institute | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [missing, setMissing] = useState(false)
  const [whiteLabel, setWhiteLabel] = useState(false)
  const gridRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      setMissing(false)
      const { data: instRows } = await supabase
        .from('public_institutes')
        .select('*')
        .eq('slug', slug)
        .limit(1)
      const institute = (instRows?.[0] as Institute) || null
      if (!active) return
      if (!institute) {
        setMissing(true)
        setLoading(false)
        return
      }
      setInst(institute)
      supabase.rpc('get_tenant_white_label', { p_slug: slug }).then(({ data }) => {
        if (active && data === true) setWhiteLabel(true)
      })
      const { data: cRows } = await supabase
        .from('public_courses')
        .select('*')
        .eq('tenant_id', institute.id)
        .order('created_at', { ascending: false })
      if (!active) return
      setCourses((cRows as Course[]) || [])
      setLoading(false)
    })()
    return () => {
      active = false
    }
  }, [slug])

  // Client-side SEO (consistent with the rest of the app)
  useEffect(() => {
    if (inst) {
      document.title = `${inst.name} — Courses`
      setMeta('description', `Explore courses offered by ${inst.name}. Learn at your own pace with lifetime access.`)
    } else if (missing) {
      document.title = 'Institute not found'
    }
  }, [inst, missing])

  // Staggered entrance for the course cards
  useEffect(() => {
    if (!loading && courses.length) fadeUp('.sf-card', 0.06)
  }, [loading, courses])

  const b = inst?.branding || {}
  const brandStyle = { '--brand': b.primary || '#D93C3C', '--accent': b.accent || '#1A1F2E' } as React.CSSProperties

  if (missing) {
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--bg)] text-[var(--foreground)] px-6">
        <div className="text-center max-w-md">
          <div className="text-6xl font-bold text-[var(--muted-foreground)] mb-3">404</div>
          <h1 className="text-2xl font-semibold mb-2">Institute not found</h1>
          <p className="text-[var(--muted-foreground)] mb-6">We couldn&apos;t find a storefront at this address. Please check the link and try again.</p>
          <Link href="/" className="inline-flex items-center h-11 px-5 rounded-[12px] bg-[var(--brand)] text-white font-medium">Back to home</Link>
        </div>
      </div>
    )
  }

  return (
    <div style={brandStyle} className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      {/* Header band */}
      <header
        className="border-b border-[var(--border)]"
        style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--brand) 10%, var(--bg)), var(--bg))' }}
      >
        <div className="max-w-6xl mx-auto px-5 py-10 md:py-14">
          {loading ? (
            <div className="space-y-3">
              <div className="h-10 w-56 skeleton rounded-[12px]" />
              <div className="h-5 w-80 skeleton rounded-[10px]" />
            </div>
          ) : (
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
                <div className="text-[11px] uppercase tracking-wide text-[var(--brand)] font-semibold">Course Store</div>
                <h1 className="text-2xl md:text-3xl font-bold leading-tight">{inst?.name}</h1>
                <p className="text-[var(--muted-foreground)] text-sm mt-1">Browse our courses and start learning today.</p>
                <div className="flex items-center gap-5 mt-3 text-sm">
                  <Link href={`/store/${slug}`} className="font-medium text-[var(--brand)]">Courses</Link>
                  <Link href={`/store/${slug}/materials`} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">Study material</Link>
                  <Link href={`/store/${slug}/attendance`} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">Attendance</Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Course grid */}
      <main className="max-w-6xl mx-auto px-5 py-8 md:py-10">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="card overflow-hidden">
                <div className="h-40 skeleton" />
                <div className="p-4 space-y-3">
                  <div className="h-5 w-3/4 skeleton rounded" />
                  <div className="h-4 w-full skeleton rounded" />
                  <div className="h-8 w-28 skeleton rounded mt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="card p-12 text-center">
            <h2 className="text-lg font-semibold mb-1">No courses yet</h2>
            <p className="text-[var(--muted-foreground)]">This institute hasn&apos;t published any courses yet. Please check back soon.</p>
          </div>
        ) : (
          <div ref={gridRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {courses.map((c) => {
              const hasDiscount = !c.is_free && c.compare_at_minor && c.compare_at_minor > c.price_minor
              return (
                <Link
                  key={c.id}
                  href={`/store/${slug}/${c.slug}`}
                  className="sf-card card overflow-hidden group flex flex-col hover:shadow-[var(--shadow-lg)] hover:-translate-y-0.5 transition"
                >
                  {/* Thumbnail */}
                  {c.thumbnail_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.thumbnail_url} alt={c.title} className="h-40 w-full object-cover" />
                  ) : (
                    <div className="h-40 w-full grid place-items-center text-white" style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent))' }}>
                      <span className="text-4xl font-bold opacity-90">{c.title.charAt(0).toUpperCase()}</span>
                    </div>
                  )}
                  {/* Body */}
                  <div className="p-4 flex flex-col flex-1">
                    <h3 className="font-semibold leading-snug line-clamp-2">{c.title}</h3>
                    {c.subtitle && <p className="text-sm text-[var(--muted-foreground)] mt-1 line-clamp-2">{c.subtitle}</p>}
                    <div className="mt-3 flex items-center gap-2">
                      {c.is_free ? (
                        <span className="text-lg font-bold text-[var(--brand)]">Free</span>
                      ) : (
                        <>
                          <span className="text-lg font-bold">{inr(c.price_minor)}</span>
                          {hasDiscount && (
                            <span className="text-sm text-[var(--muted-foreground)] line-through">{inr(c.compare_at_minor!)}</span>
                          )}
                        </>
                      )}
                    </div>
                    <div className="mt-4 pt-3 border-t border-[var(--border)]">
                      <span className="inline-flex items-center justify-center w-full h-10 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium group-hover:opacity-90 transition">
                        View course
                      </span>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </main>

      <footer className="border-t border-[var(--border)] mt-8">
        <div className="max-w-6xl mx-auto px-5 py-6 text-sm text-[var(--muted-foreground)] flex flex-wrap items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} {inst?.name}</span>
          {!whiteLabel && <span>Powered by D-Axis</span>}
        </div>
      </footer>
    </div>
  )
}
