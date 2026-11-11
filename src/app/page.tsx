'use client'

import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useRouter } from 'next/navigation'
import { getRedirectPath } from '@/lib/auth/redirectForUser'
import { gsap } from 'gsap'
import { GraduationCap, Languages, Users, BookOpen, Video, FileQuestion, MessageCircle, CreditCard, Palette, ChevronRight } from 'lucide-react'
import Link from 'next/link'

export const metadata = {
  title: 'D-Axis LMS – Learning platform for Indian institutes',
  description: 'Courses, live classes, tests, consultations and fees under your own brand. Built for Indian coaching institutes, language academies and independent educators.',
  openGraph: {
    title: 'D-Axis LMS – Learning platform for Indian institutes',
    description: 'Run your entire institute from one platform.',
    type: 'website',
  }
}

export default function LandingPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [showDemo, setShowDemo] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [institute, setInstitute] = useState('')
  const heroRef = useRef<HTMLDivElement>(null)
  const featuresRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!loading && user) {
      getRedirectPath(user.id).then(p => router.replace(p))
    }
  }, [loading, user, router])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) return
    const ctx = gsap.context(() => {
      gsap.fromTo('.fade-up', { opacity: 0, y: 20 }, { opacity: 1, y: 0, stagger: 0.08, duration: 0.6, ease: 'power2.out' })
    })
    return () => ctx.revert()
  }, [])

  const whatsapp = process.env.NEXT_PUBLIC_DEMO_WHATSAPP || ''
  const email = process.env.NEXT_PUBLIC_DEMO_EMAIL || ''
  const demoUrl = whatsapp ? `https://wa.me/${whatsapp.replace(/[^0-9]/g,'')}?text=${encodeURIComponent(`Hi D-Axis, I’d like a demo.\nName: ${name}\nPhone: ${phone}\nInstitute: ${institute}`)}` : ''

  if (loading) return <div className="min-h-screen bg-[var(--bg)]" />

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <nav className="sticky top-0 z-40 backdrop-blur bg-[var(--bg)]/80 border-b border-[var(--border)]">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <div className="w-8 h-8 rounded-lg bg-[var(--brand)] grid place-items-center text-white">D</div>
            <span>D-Axis LMS</span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm">
            <a href="#features" className="hover:text-[var(--brand)]">Features</a>
            <a href="#who" className="hover:text-[var(--brand)]">Who it's for</a>
            <a href="#how" className="hover:text-[var(--brand)]">How it works</a>
            <a href="#login" className="hover:text-[var(--brand)]">Login</a>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={()=>setShowDemo(true)} className="px-4 h-9 rounded-[12px] bg-[var(--brand)] text-white text-sm">Book a demo</button>
          </div>
        </div>
      </nav>

      <section className="max-w-7xl mx-auto px-4 py-16 md:py-24 grid md:grid-cols-2 gap-12 items-center">
        <div ref={heroRef} className="fade-up">
          <div className="text-[11px] uppercase tracking-wide text-[var(--brand)] mb-3">LEARNING, REIMAGINED</div>
          <h1 className="text-4xl md:text-5xl font-bold leading-tight">Run your entire institute from one platform.</h1>
          <p className="mt-4 text-[var(--muted)]">Courses, live classes, tests, consultations and fees, under your own brand. Built for Indian coaching institutes, language academies and independent educators.</p>
          <div className="mt-6 flex gap-3">
            <button onClick={()=>setShowDemo(true)} className="px-5 h-11 rounded-[12px] bg-[var(--brand)] text-white">Book a demo</button>
            <a href="#login" className="px-5 h-11 rounded-[12px] border border-[var(--border)] flex items-center">Login</a>
          </div>
        </div>
        <div className="fade-up relative">
          <div className="absolute -inset-6 bg-[var(--brand)]/10 blur-3xl rounded-[32px]" />
          <div className="relative card p-6 bg-[var(--surface)] shadow-soft">
            <div className="h-3 w-24 bg-[var(--surface-2)] rounded mb-4" />
            <div className="space-y-3">
              <div className="h-8 bg-[var(--surface-2)] rounded-[12px]" />
              <div className="h-8 bg-[var(--surface-2)] rounded-[12px]" />
              <div className="h-8 bg-[var(--surface-2)] rounded-[12px]" />
            </div>
            <div className="mt-6 h-40 bg-[var(--surface-2)] rounded-[16px] grid place-items-center text-[var(--muted)] text-sm">Product preview</div>
          </div>
        </div>
      </section>

      <section id="who" className="max-w-7xl mx-auto px-4 py-16">
        <h2 className="text-2xl font-semibold mb-8">Who it's for</h2>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { icon: GraduationCap, title: 'Coaching institutes', desc: 'UPSC, NEET/JEE, SSC, Banking' },
            { icon: Languages, title: 'Language academies', desc: 'IELTS, PTE, French, German' },
            { icon: Users, title: 'Independent experts', desc: 'Courses plus paid 1:1 consultations' },
          ].map((c,i)=>(
            <div key={i} className="card p-6 fade-up">
              <c.icon className="w-5 h-5 text-[var(--brand)] mb-3" />
              <div className="font-medium">{c.title}</div>
              <div className="text-sm text-[var(--muted)] mt-1">{c.desc}</div>
            </div>
          ))}
        </div>
      </section>

      <section id="features" ref={featuresRef} className="max-w-7xl mx-auto px-4 py-16">
        <h2 className="text-2xl font-semibold mb-8">Features</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            { icon: BookOpen, title: 'Courses & content', desc: 'Sections, lessons, video, PDF, drip release' },
            { icon: Video, title: 'Live classes', desc: 'Schedule and join live sessions' },
            { icon: FileQuestion, title: 'Tests & question bank', desc: 'Create tests and track results' },
            { icon: MessageCircle, title: '1:1 consultations', desc: 'Book and manage consultations' },
            { icon: CreditCard, title: 'Fees & payments', desc: '₹ payments with GST invoices' },
            { icon: Palette, title: 'Your brand', desc: 'Own logo, colours and domain' },
          ].map((f,i)=>(
            <div key={i} className="card p-6 fade-up">
              <div className="w-10 h-10 rounded-[12px] bg-[var(--brand)]/10 grid place-items-center mb-3">
                <f.icon className="w-5 h-5 text-[var(--brand)]" />
              </div>
              <div className="font-medium">{f.title}</div>
              <div className="text-sm text-[var(--muted)] mt-1">{f.desc}</div>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="max-w-7xl mx-auto px-4 py-16">
        <h2 className="text-2xl font-semibold mb-8">How it works</h2>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            'Set up your institute',
            'Add courses and students',
            'Teach, sell and track',
          ].map((s,i)=>(
            <div key={i} className="card p-6 fade-up">
              <div className="text-sm text-[var(--brand)] mb-2">{i+1}</div>
              <div className="font-medium">{s}</div>
            </div>
          ))}
        </div>
      </section>

      <section id="login" className="max-w-7xl mx-auto px-4 py-16">
        <h2 className="text-2xl font-semibold mb-8">Sign in to your space</h2>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { role: 'admin', title: 'Institute admin', desc: 'Manage courses, students, fees and settings.', href: '/auth/sign-in?as=admin' },
            { role: 'teacher', title: 'Teacher', desc: 'Take live classes, create tests and track your batches.', href: '/auth/sign-in?as=teacher' },
            { role: 'student', title: 'Student', desc: 'Watch lessons, join live classes and take tests.', href: '/auth/sign-in?as=student' },
          ].map(c=>(
            <div key={c.role} className="card p-6 fade-up">
              <div className="font-medium mb-1">{c.title}</div>
              <div className="text-sm text-[var(--muted)] mb-4">{c.desc}</div>
              <Link href={c.href} className="inline-flex items-center gap-2 px-4 h-10 rounded-[12px] bg-[var(--brand)] text-white text-sm">Login as {c.role} <ChevronRight className="w-4 h-4"/></Link>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 py-16">
        <div className="card p-8 bg-[var(--brand)] text-white flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-xl font-semibold">Ready to bring your institute online?</div>
          <button onClick={()=>setShowDemo(true)} className="px-5 h-11 rounded-[12px] bg-white text-[var(--brand)]">Book a demo</button>
        </div>
      </section>

      <footer className="border-t border-[var(--border)] py-10 text-sm text-[var(--muted)]">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div>© D-Axis Digiweb Solutions LLP</div>
          <div className="flex gap-6">
            <Link href="/auth/sign-in">Login</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </div>
        </div>
      </footer>

      {showDemo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={()=>setShowDemo(false)} />
          <div className="relative card p-6 w-full max-w-md bg-[var(--bg)]">
            <h3 className="text-lg font-semibold mb-4">Book a demo</h3>
            <div className="space-y-3">
              <input placeholder="Name" value={name} onChange={e=>setName(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-[12px] px-3 bg-[var(--surface)]" />
              <input placeholder="Phone" value={phone} onChange={e=>setPhone(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-[12px] px-3 bg-[var(--surface)]" />
              <input placeholder="Institute name" value={institute} onChange={e=>setInstitute(e.target.value)} className="w-full h-11 border border-[var(--border)] rounded-[12px] px-3 bg-[var(--surface)]" />
            </div>
            <div className="mt-4 flex gap-2 justify-end">
              <button onClick={()=>setShowDemo(false)} className="px-4 h-10 rounded-[12px] border border-[var(--border)]">Cancel</button>
              {whatsapp ? (
                <a href={demoUrl} target="_blank" className="px-4 h-10 rounded-[12px] bg-[var(--brand)] text-white">Send on WhatsApp</a>
              ) : (
                <div className="text-xs text-[var(--muted)]">Contact us at {email || 'support@daxis.com'}</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
