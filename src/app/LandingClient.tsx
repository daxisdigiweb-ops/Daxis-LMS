'use client'
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useRouter } from 'next/navigation'
import { getRedirectPath } from '@/lib/auth/redirectForUser'
import Link from 'next/link'
import { rupees, withGst } from '@/lib/billing/shared'
import './landing.css'

const WHATSAPP = (process.env.NEXT_PUBLIC_DEMO_WHATSAPP || '').replace(/\D/g, '')
const DEMO_EMAIL = process.env.NEXT_PUBLIC_DEMO_EMAIL || ''

const SWATCHES = [
  { value: '#D93C3C', soft: '#FDECEC', name: 'Crimson', label: 'Red' },
  { value: '#2E6BE6', soft: '#EAF1FE', name: 'Royal blue', label: 'Blue' },
  { value: '#12A150', soft: '#E6F6EC', name: 'Emerald', label: 'Green' },
  { value: '#7A5AF8', soft: '#F0ECFE', name: 'Violet', label: 'Purple' },
  { value: '#F2711C', soft: '#FEF0E6', name: 'Saffron', label: 'Orange' },
]

const TABS = [
  { id: 'coaching', label: 'Coaching institutes' },
  { id: 'language', label: 'Language academies' },
  { id: 'expert', label: 'Independent experts' },
]

const FAQS = [
  { q: 'Can I use my own logo, colours and domain?', a: 'Yes. D-Axis LMS is fully white-label. Students see your logo, colours and domain.' },
  { q: 'How do students pay their fees?', a: 'Online payments by UPI and card with GST invoices are coming soon. Until then you can record fees received.' },
  { q: 'Is the platform available in Hindi?', a: 'English today; Hindi is on our roadmap.' },
  { q: 'Do students need to install an app?', a: 'No. Lessons, live classes and tests run in the browser, including on a phone.' },
  { q: 'How do we get started?', a: 'Most of the setup is uploading what you already have. Book a demo and we will set up your institute with you.' },
]

const QUIZ_OPTS = [
  { k: 'A', t: '10 m' },
  { k: 'B', t: '25 m' },
  { k: 'C', t: '50 m' },
  { k: 'D', t: '20 m' },
]

const SLOT_DAYS = [
  { d: 'Mon', n: '14' },
  { d: 'Tue', n: '15' },
  { d: 'Wed', n: '16' },
  { d: 'Thu', n: '17' },
]

const SLOT_TIMES = ['10:00 AM', '11:30 AM', '2:00 PM', '4:30 PM', '6:00 PM', '7:30 PM']

const CHIPS = ['UPSC', 'NEET', 'JEE', 'SSC', 'Banking', 'CA', 'CLAT', 'IELTS', 'PTE', 'French', 'German', 'Spoken English', 'Coding', 'Music']

function Ic({ id, className = 'ic' }: { id: string; className?: string }) {
  return <svg className={className} aria-hidden="true"><use href={`#${id}`} /></svg>
}

export type LandingPlan = { id: string; name: string; price_minor: number; interval: string; max_learners: number | null; max_storage_gb: number | null }

export default function LandingClient({ plans = [] }: { plans?: LandingPlan[] }) {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [scrolled, setScrolled] = useState(false)
  const [ddOpen, setDdOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const ddRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  // interactive demo state
  const [quizPick, setQuizPick] = useState('B')
  const [quizSecs, setQuizSecs] = useState(14 * 60 + 32)
  const [slotDay, setSlotDay] = useState('15')
  const [slotTime, setSlotTime] = useState('4:30 PM')
  const [wl, setWl] = useState(SWATCHES[0])
  const [wlInitial, setWlInitial] = useState('A')
  const [wlName, setWlName] = useState('Your Academy')
  const [tab, setTab] = useState('coaching')
  const [faqOpen, setFaqOpen] = useState(0)
  const [toast, setToast] = useState('')

  const tabsRef = useRef<HTMLDivElement>(null)
  const lineRef = useRef<HTMLSpanElement>(null)
  const stepsRef = useRef<HTMLDivElement>(null)
  const [stepsOn, setStepsOn] = useState(-1)

  // demo form
  const [fName, setFName] = useState('')
  const [fPhone, setFPhone] = useState('')
  const [fInst, setFInst] = useState('')
  const [touched, setTouched] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!loading && user) {
      getRedirectPath(user.id).then(p => router.replace(p))
    }
  }, [loading, user, router])

  // nav shadow + steps progress
  useEffect(() => {
    const steps = stepsRef.current
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const onScroll = () => {
      setScrolled(window.scrollY > 8)
      if (!steps) return
      if (reduce) {
        steps.style.setProperty('--p', '1')
        setStepsOn(2)
        return
      }
      const rect = steps.getBoundingClientRect()
      const vh = window.innerHeight || 800
      const passed = vh * 0.72 - rect.top
      const p = Math.max(0, Math.min(1, passed / ((rect.height || 1) * 0.72)))
      steps.style.setProperty('--p', p.toFixed(3))
      setStepsOn(p <= 0.04 ? -1 : Math.min(2, Math.floor(p * 3)))
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [loading])

  // reveal on scroll
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const els = Array.from(root.querySelectorAll('.reveal'))
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!('IntersectionObserver' in window) || reduce) {
      els.forEach(el => el.classList.add('in'))
      return
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add('in')
          io.unobserve(en.target)
        }
      })
    }, { threshold: 0.16, rootMargin: '0px 0px -8% 0px' })
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [loading])

  // hero parallax
  useEffect(() => {
    const stage = document.getElementById('stage')
    if (!stage) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || !window.matchMedia('(hover:hover) and (pointer:fine)').matches) return
    const move = (e: MouseEvent) => {
      const r = stage.getBoundingClientRect()
      const px = ((e.clientX - r.left) / r.width - 0.5) * 18
      const py = ((e.clientY - r.top) / r.height - 0.5) * 18
      stage.querySelectorAll<HTMLElement>('.layer').forEach(l => {
        l.style.setProperty('--px', px.toFixed(2))
        l.style.setProperty('--py', py.toFixed(2))
      })
    }
    const leave = () => {
      stage.querySelectorAll<HTMLElement>('.layer').forEach(l => {
        l.style.setProperty('--px', '0')
        l.style.setProperty('--py', '0')
      })
    }
    stage.addEventListener('mousemove', move)
    stage.addEventListener('mouseleave', leave)
    return () => {
      stage.removeEventListener('mousemove', move)
      stage.removeEventListener('mouseleave', leave)
    }
  }, [loading])

  // quiz timer
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setQuizSecs(s => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [loading])

  // tab underline
  useEffect(() => {
    const place = () => {
      const wrap = tabsRef.current
      const line = lineRef.current
      if (!wrap || !line) return
      const active = wrap.querySelector<HTMLElement>('.tab[aria-selected="true"]')
      if (!active) return
      line.style.width = `${active.offsetWidth}px`
      line.style.transform = `translateX(${active.offsetLeft}px)`
    }
    place()
    const t = setTimeout(place, 120)
    window.addEventListener('resize', place)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', place)
    }
  }, [tab, loading])

  // dropdown / sheet / escape
  useEffect(() => {
    if (!ddOpen) return
    const onDown = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setDdOpen(false)
    }
    document.addEventListener('click', onDown)
    return () => document.removeEventListener('click', onDown)
  }, [ddOpen])

  useEffect(() => {
    document.body.style.overflow = sheetOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [sheetOpen])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setDdOpen(false); setSheetOpen(false) }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // toast auto-hide
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 3400)
    return () => clearTimeout(t)
  }, [toast])

  const jump = useCallback((e: React.MouseEvent, id: string) => {
    const target = document.querySelector(id)
    if (!target) return
    e.preventDefault()
    setSheetOpen(false)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    if (id === '#demo') setTimeout(() => nameRef.current?.focus({ preventScroll: true }), reduce ? 0 : 450)
  }, [])

  const spot = (e: ReactPointerEvent<HTMLElement>) => {
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    el.style.setProperty('--sx', `${e.clientX - r.left}px`)
    el.style.setProperty('--sy', `${e.clientY - r.top}px`)
  }

  const submitDemo = (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    const name = fName.trim()
    const phone = fPhone.trim()
    if (!name || !phone) {
      setToast('Please add your name and phone number.')
      return
    }
    if (!WHATSAPP) {
      setToast('Please email us and we will set up your demo.')
      return
    }
    const phoneLine = phone.startsWith('+') ? phone : `+91 ${phone}`
    const text = [
      'Hi, I would like to book a free demo of D-Axis LMS.',
      `Name: ${name}`,
      `Phone: ${phoneLine}`,
      `Institute: ${fInst.trim() || '—'}`,
    ].join('\n')
    const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`
    const opened = window.open(url, '_blank', 'noopener,noreferrer')
    if (!opened) window.location.href = url
  }

  const slug = wlName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'youracademy'
  const shownInitial = (wlInitial.trim().slice(0, 1) || 'A').toUpperCase()
  const shownName = wlName.trim() || 'Your Academy'
  const mm = Math.floor(quizSecs / 60)
  const ss = quizSecs % 60

  if (loading) return <div className="lp min-h-screen" />

  return (
    <div className="lp js" id="top" ref={rootRef}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
        <defs>
          <symbol id="i-check" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></symbol>
          <symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
          <symbol id="i-chev" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
          <symbol id="i-play" viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z"/></symbol>
          <symbol id="i-file" viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></symbol>
          <symbol id="i-quiz" viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 13l2 2 4-4"/></symbol>
          <symbol id="i-lock" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></symbol>
          <symbol id="i-video" viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/></symbol>
          <symbol id="i-calendar" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></symbol>
          <symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
          <symbol id="i-users" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/></symbol>
          <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></symbol>
          <symbol id="i-rupee" viewBox="0 0 24 24"><path d="M6 4h12M6 8.5h12M6 4h4.5a4.25 4.25 0 0 1 0 8.5H6l8 7.5"/></symbol>
          <symbol id="i-chart" viewBox="0 0 24 24"><path d="M5 20V11M12 20V4M19 20v-6M2.5 20h19"/></symbol>
          <symbol id="i-home" viewBox="0 0 24 24"><path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></symbol>
          <symbol id="i-book" viewBox="0 0 24 24"><path d="M5 4h13a1 1 0 0 1 1 1v15H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h12"/></symbol>
          <symbol id="i-signal" viewBox="0 0 24 24"><path d="M4 20v-3M9.5 20v-7M15 20V9M20.5 20V4"/></symbol>
          <symbol id="i-receipt" viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></symbol>
          <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/></symbol>
          <symbol id="i-board" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8M8 12l3-3 2 2 3-3"/></symbol>
          <symbol id="i-cap" viewBox="0 0 24 24"><path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v6"/></symbol>
          <symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></symbol>
          <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
          <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
          <symbol id="i-chat" viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></symbol>
        </defs>
      </svg>

      <header className={scrolled ? 'nav scrolled' : 'nav'} id="nav">
        <div className="container nav-inner">
          <a className="logo" href="#top" aria-label="D-Axis LMS home" onClick={e => jump(e, '#top')}>
            <img className="logo-mark" src="/brand/daxis-logo-128.png" alt="" aria-hidden="true" width={32} height={32} />
            D-Axis LMS
          </a>
          <nav className="nav-links" aria-label="Primary">
            <a href="#features" onClick={e => jump(e, '#features')}>Features</a>
            <a href="#solutions" onClick={e => jump(e, '#solutions')}>Solutions</a>
            <a href="#how" onClick={e => jump(e, '#how')}>How it works</a>
            {plans.length > 0 && <a href="#pricing" onClick={e => jump(e, '#pricing')}>Pricing</a>}
            <a href="#faq" onClick={e => jump(e, '#faq')}>FAQ</a>
          </nav>
          <div className="nav-actions">
            <div className={ddOpen ? 'dropdown open' : 'dropdown'} id="loginDd" ref={ddRef}>
              <button className="btn btn-ghost" id="loginBtn" type="button" aria-expanded={ddOpen} aria-controls="loginMenu" onClick={() => setDdOpen(v => !v)}>Login <Ic id="i-chev" className="ic chev" /></button>
              <div className="dropdown-menu" id="loginMenu">
                <Link className="dd-item" href="/auth/sign-in?as=admin"><span className="dd-ic a"><Ic id="i-shield" /></span><span><b>Institute admin</b><small>Manage your institute</small></span></Link>
                <Link className="dd-item" href="/auth/sign-in?as=teacher"><span className="dd-ic t"><Ic id="i-board" /></span><span><b>Teacher</b><small>Classes, tests and batches</small></span></Link>
                <Link className="dd-item" href="/auth/sign-in?as=student"><span className="dd-ic s"><Ic id="i-cap" /></span><span><b>Student</b><small>Continue learning</small></span></Link>
              </div>
            </div>
            <a className="btn btn-primary nav-cta" href="#demo" onClick={e => jump(e, '#demo')}>Book a demo</a>
            <button className="icon-btn burger" id="burger" type="button" aria-label="Open menu" aria-expanded={sheetOpen} aria-controls="sheet" onClick={() => setSheetOpen(true)}><Ic id="i-menu" /></button>
          </div>
        </div>
      </header>

      <div className={sheetOpen ? 'sheet open' : 'sheet'} id="sheet" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="sheet-top">
          <a className="logo" href="#top" onClick={e => jump(e, '#top')}>
            <img className="logo-mark" src="/brand/daxis-logo-128.png" alt="" aria-hidden="true" width={32} height={32} />
            D-Axis LMS
          </a>
          <button className="icon-btn" id="sheetClose" type="button" aria-label="Close menu" onClick={() => setSheetOpen(false)}><Ic id="i-x" /></button>
        </div>
        <nav className="sheet-links" aria-label="Mobile">
          <a href="#features" onClick={e => jump(e, '#features')}>Features <Ic id="i-arrow" /></a>
          <a href="#solutions" onClick={e => jump(e, '#solutions')}>Solutions <Ic id="i-arrow" /></a>
          <a href="#how" onClick={e => jump(e, '#how')}>How it works <Ic id="i-arrow" /></a>
          {plans.length > 0 && <a href="#pricing" onClick={e => jump(e, '#pricing')}>Pricing <Ic id="i-arrow" /></a>}
          <a href="#faq" onClick={e => jump(e, '#faq')}>FAQ <Ic id="i-arrow" /></a>
        </nav>
        <p className="sheet-label">Login as</p>
        <div className="sheet-roles">
          <Link className="dd-item" href="/auth/sign-in?as=admin" onClick={() => setSheetOpen(false)}><span className="dd-ic a"><Ic id="i-shield" /></span><span><b>Institute admin</b><small>Manage your institute</small></span></Link>
          <Link className="dd-item" href="/auth/sign-in?as=teacher" onClick={() => setSheetOpen(false)}><span className="dd-ic t"><Ic id="i-board" /></span><span><b>Teacher</b><small>Classes, tests and batches</small></span></Link>
          <Link className="dd-item" href="/auth/sign-in?as=student" onClick={() => setSheetOpen(false)}><span className="dd-ic s"><Ic id="i-cap" /></span><span><b>Student</b><small>Continue learning</small></span></Link>
        </div>
        <div className="sheet-cta"><a className="btn btn-primary btn-lg btn-block" href="#demo" onClick={e => jump(e, '#demo')}>Book a demo <Ic id="i-arrow" className="ic arrow" /></a></div>
      </div>

      <main>
        <section className="hero" id="hero">
          <div className="hero-bg" aria-hidden="true">
            <div className="hero-dots"></div>
            <div className="blob blob-red"></div>
            <div className="blob blob-blue"></div>
          </div>
          <div className="container hero-grid">
            <div className="hero-copy">
              <span className="pill"><span className="star" aria-hidden="true">{'✳︎'}</span> Built for Indian educators</span>
              <h1 className="hero-title"><span>Your institute.</span> <span className="grad">Your brand.</span> <span>One powerful platform.</span></h1>
              <p className="hero-sub">Courses, live classes, tests, 1:1 consultations and fee collection, all under your own logo and domain.</p>
              <div className="hero-cta">
                <a className="btn btn-primary btn-lg" href="#demo" onClick={e => jump(e, '#demo')}>Book a free demo <Ic id="i-arrow" className="ic arrow" /></a>
                <a className="btn btn-secondary btn-lg" href="#features" onClick={e => jump(e, '#features')}>Explore features</a>
              </div>
              <ul className="trust">
                <li><span className="tick"><Ic id="i-check" /></span>Made for Indian institutes</li>
                <li><span className="tick"><Ic id="i-check" /></span>Pay in ₹ with GST invoices</li>
                <li><span className="tick"><Ic id="i-check" /></span>Works on any phone</li>
              </ul>
            </div>
            <div className="stage" id="stage" role="img" aria-label="Preview of the D-Axis admin dashboard on desktop and the student app on a phone">
              <div className="stage-inner">
                <div className="layer l-browser" style={{ '--depth': '-14' } as CSSProperties}>
                  <div className="rise" style={{ '--d': '.2s' } as CSSProperties}><div className="floaty" style={{ '--t': '8s', '--fd': '1.4s' } as CSSProperties}>
                    <div className="browser">
                      <div className="b-bar"><i></i><i></i><i></i><span className="b-url">app.youracademy.in</span></div>
                      <div className="b-body">
                        <div className="b-side">
                          <div className="b-brand"><span className="b-logo">A</span>Your Academy</div>
                          <span className="b-nav on"><Ic id="i-home" />Dashboard</span>
                          <span className="b-nav"><Ic id="i-book" />Courses</span>
                          <span className="b-nav"><Ic id="i-video" />Live classes</span>
                          <span className="b-nav"><Ic id="i-quiz" />Tests</span>
                          <span className="b-nav"><Ic id="i-users" />Students</span>
                          <span className="b-nav"><Ic id="i-rupee" />Payments</span>
                        </div>
                        <div className="b-main">
                          <div className="b-head"><div><b>Good morning, Priya</b><small>Here is your institute today</small></div><span className="b-avatar">PS</span></div>
                          <div className="b-stats">
                            <div className="b-stat"><small>Active students</small><b>1,248</b><em>▲ 12%</em></div>
                            <div className="b-stat"><small>Fees collected</small><b>₹4.82L</b><em>▲ 8%</em></div>
                            <div className="b-stat"><small>Live today</small><b>6 classes</b><em className="on-air"><i></i>2 on air</em></div>
                          </div>
                          <div className="b-chart">
                            <div className="b-chart-head"><b>Enrolments</b><small>Last 30 days</small></div>
                            <svg viewBox="0 0 320 100" preserveAspectRatio="none">
                              <defs><linearGradient id="chFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--brand)', stopOpacity: 0.24 }}/><stop offset="1" style={{ stopColor: 'var(--brand)', stopOpacity: 0 }}/></linearGradient></defs>
                              <path className="ch-grid" d="M0 25h320M0 50h320M0 75h320"/>
                              <path fill="url(#chFill)" d="M0 76 C20 72 28 66 40 68 S68 74 80 70 S108 52 120 54 S148 60 160 56 S188 40 200 40 S228 46 240 42 S268 26 280 26 S308 20 320 16 L320 100 L0 100Z"/>
                              <path className="ch-line" d="M0 76 C20 72 28 66 40 68 S68 74 80 70 S108 52 120 54 S148 60 160 56 S188 40 200 40 S228 46 240 42 S268 26 280 26 S308 20 320 16"/>
                            </svg>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div></div>
                </div>
                <div className="layer l-phone" style={{ '--depth': '-30' } as CSSProperties}>
                  <div className="rise" style={{ '--d': '.42s' } as CSSProperties}><div className="floaty" style={{ '--t': '6.5s', '--fd': '1.7s' } as CSSProperties}>
                    <div className="phone"><div className="p-screen">
                      <span className="p-notch"></span>
                      <div className="p-top"><div><b>Hi, Aarav 👋</b><small>Ready for today&apos;s lesson?</small></div><span className="p-logo">A</span></div>
                      <div className="p-card">
                        <span className="p-label">Continue learning</span>
                        <div className="p-row">
                          <svg className="ring" viewBox="0 0 44 44"><circle className="ring-bg" cx="22" cy="22" r="18"/><circle className="ring-fg" cx="22" cy="22" r="18" pathLength={100}/><text x="22" y="25.5" textAnchor="middle">68%</text></svg>
                          <div><b>Kinematics · Lesson 4</b><small>NEET Physics · 12 min left</small></div>
                        </div>
                        <span className="p-btn">Resume lesson</span>
                      </div>
                      <b className="p-h">Today</b>
                      <div className="p-item"><span className="p-ico red"><Ic id="i-video" /></span><div><b>Organic Chemistry</b><small>Live class · 7:00 PM</small></div></div>
                      <div className="p-item"><span className="p-ico blue"><Ic id="i-quiz" /></span><div><b>Mock test 3</b><small>Due tomorrow</small></div></div>
                      <div className="p-tabs"><Ic id="i-home" className="ic on" /><Ic id="i-book" /><Ic id="i-video" /><Ic id="i-user" /></div>
                    </div></div>
                  </div></div>
                </div>
                <div className="layer l-card1" style={{ '--depth': '-48' } as CSSProperties}>
                  <div className="rise" style={{ '--d': '.62s' } as CSSProperties}><div className="floaty" style={{ '--t': '5.5s', '--fd': '2s' } as CSSProperties}>
                    <div className="fcard"><span className="fcard-ic red"><i className="pulse"></i></span><div><b>Live class starting</b><small>Organic Chemistry · 7:00 PM</small></div></div>
                  </div></div>
                </div>
                <div className="layer l-card2" style={{ '--depth': '-40' } as CSSProperties}>
                  <div className="rise" style={{ '--d': '.78s' } as CSSProperties}><div className="floaty" style={{ '--t': '6s', '--fd': '2.3s' } as CSSProperties}>
                    <div className="fcard"><span className="fcard-ic green"><Ic id="i-check" /></span><div><b>Fee received ✓</b><small>₹12,500 · UPI</small></div></div>
                  </div></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="marquee-sec" aria-label="Course categories">
          <div className="container"><p className="marquee-cap">One platform for every kind of classroom</p></div>
          <div className="marquee">
            <div className="marquee-track">
              <ul className="marquee-group">{CHIPS.map(c => <li className="chip" key={c}>{c}</li>)}</ul>
              <ul className="marquee-group" aria-hidden="true">{CHIPS.map(c => <li className="chip" key={`b-${c}`}>{c}</li>)}</ul>
            </div>
          </div>
        </section>

        <section className="section" id="features">
          <div className="container">
            <div className="section-head reveal">
              <span className="eyebrow">Features</span>
              <h2>Everything your institute needs</h2>
              <p>Replace five separate tools with one platform that carries your name, from the first lesson to the last fee receipt.</p>
            </div>
            <div className="bento">
              <article className="bento-card spot c-courses reveal" onPointerMove={spot}>
                <div className="bc-head">
                  <div className="bc-title"><span className="bc-icon"><Ic id="i-book" /></span><h3>Courses &amp; content</h3></div>
                  <p>Build a curriculum with videos, PDFs, quizzes and live sessions. Release lessons on a drip schedule so every batch stays on pace.</p>
                </div>
                <div className="bc-ui" aria-hidden="true">
                  <div className="cur-list">
                    <div className="cur-mod"><b>Module 1 · Units &amp; Measurement</b><span className="badge ok">Completed</span></div>
                    <div className="cur-mod"><b>Module 2 · Kinematics</b><span>5 lessons</span></div>
                    <div className="cur-row"><span className="cur-ic v"><Ic id="i-play" /></span><span className="cur-t">Motion in a straight line</span><span className="cur-m">18 min</span><span className="cur-check"><Ic id="i-check" /></span></div>
                    <div className="cur-row"><span className="cur-ic p"><Ic id="i-file" /></span><span className="cur-t">Formula sheet (PDF)</span><span className="cur-m">4 pages</span><span className="cur-check"><Ic id="i-check" /></span></div>
                    <div className="cur-row"><span className="cur-ic q"><Ic id="i-quiz" /></span><span className="cur-t">Practice quiz 2.1</span><span className="cur-m">15 questions</span></div>
                    <div className="cur-row"><span className="cur-ic l"><Ic id="i-video" /></span><span className="cur-t">Live doubt session</span><span className="cur-m">Sat 6 PM</span></div>
                    <div className="cur-row locked"><span className="cur-ic k"><Ic id="i-lock" /></span><span className="cur-t">Projectile motion</span><span className="badge warn">Unlocks in 7 days</span></div>
                  </div>
                  <div className="cur-side">
                    <div className="course-card">
                      <div className="course-thumb"><span><Ic id="i-play" /></span></div>
                      <div><b>NEET Physics 2026</b><small>42 lessons · Hindi + English</small></div>
                      <div className="bar"><u style={{ width: '38%' }}></u></div>
                    </div>
                    <div className="drip">
                      <b>Drip schedule</b>
                      <div><span>Week 1</span><span>Unlocked</span></div>
                      <div><span>Week 2</span><span>Unlocked</span></div>
                      <div className="wait"><span>Week 3</span><span>In 7 days</span></div>
                    </div>
                  </div>
                </div>
              </article>

              <article className="bento-card spot reveal" style={{ '--d': '.08s' } as CSSProperties} onPointerMove={spot}>
                <div className="bc-head">
                  <div className="bc-title"><span className="bc-icon"><Ic id="i-video" /></span><h3>Live classes</h3></div>
                  <p>Schedule once, remind everyone. Students join in one tap.</p>
                </div>
                <div className="bc-ui" aria-hidden="true">
                  <div className="cal-days">
                    <span><i>M</i><b>13</b></span>
                    <span className="has"><i>T</i><b>14</b></span>
                    <span className="today"><i>W</i><b>15</b></span>
                    <span className="has"><i>T</i><b>16</b></span>
                    <span><i>F</i><b>17</b></span>
                    <span className="has"><i>S</i><b>18</b></span>
                    <span><i>S</i><b>19</b></span>
                  </div>
                  <div className="cal-event"><span className="badge live"><i className="pulse"></i>LIVE</span><div><b>Organic Chemistry</b><small>Batch A · 86 watching</small></div><span className="mini-btn">Join</span></div>
                  <div className="cal-event"><span className="cal-time">7:00 PM</span><div><b>Physics doubt class</b><small>Batch B · 124 enrolled</small></div></div>
                </div>
              </article>

              <article className="bento-card spot reveal" style={{ '--d': '.16s' } as CSSProperties} onPointerMove={spot}>
                <div className="bc-head">
                  <div className="bc-title"><span className="bc-icon info"><Ic id="i-quiz" /></span><h3>Tests &amp; question bank</h3></div>
                  <p>Timed mock tests with instant results and ranks.</p>
                </div>
                <div className="bc-ui quiz">
                  <div className="quiz-top"><span>Question 12 of 30</span><span className="timer" aria-hidden="true"><Ic id="i-clock" /><span id="quizTimer">{mm}:{ss < 10 ? `0${ss}` : ss}</span></span></div>
                  <p>A body starts from rest and accelerates at 2 m/s². How far does it travel in 5 s?</p>
                  <div className="quiz-opts" role="group" aria-label="Sample answer options">
                    {QUIZ_OPTS.map(o => (
                      <button className="opt" type="button" key={o.k} aria-pressed={quizPick === o.k} onClick={() => setQuizPick(o.k)}><i>{o.k}</i>{o.t}</button>
                    ))}
                  </div>
                </div>
              </article>

              <article className="bento-card spot reveal" onPointerMove={spot}>
                <div className="bc-head">
                  <div className="bc-title"><span className="bc-icon warn"><Ic id="i-chat" /></span><h3>1:1 consultations</h3></div>
                  <p>Let students book paid mentoring slots from your calendar.</p>
                </div>
                <div className="bc-ui">
                  <div className="slot-days" role="group" aria-label="Sample days">
                    {SLOT_DAYS.map(d => (
                      <button className="slot" type="button" key={d.n} aria-pressed={slotDay === d.n} onClick={() => setSlotDay(d.n)}><small>{d.d}</small>{d.n}</button>
                    ))}
                  </div>
                  <div className="slot-times" role="group" aria-label="Sample time slots">
                    {SLOT_TIMES.map(t => t === '2:00 PM' ? (
                      <button className="slot" type="button" key={t} disabled aria-label="2:00 PM, booked">{t}</button>
                    ) : (
                      <button className="slot" type="button" key={t} aria-pressed={slotTime === t} onClick={() => setSlotTime(t)}>{t}</button>
                    ))}
                  </div>
                  <div className="slot-foot"><span>30 min · ₹499</span><span className="mini-btn">Book <span id="slotLabel" style={{ marginLeft: 4 }}>{slotTime}</span></span></div>
                </div>
              </article>

              <article className="bento-card spot reveal" style={{ '--d': '.08s' } as CSSProperties} onPointerMove={spot}>
                <div className="bc-head">
                  <div className="bc-title"><span className="bc-icon ok"><Ic id="i-rupee" /></span><h3>Fees &amp; payments</h3></div>
                  <p>Collect in ₹ by UPI or card, and prepare GST invoices for the fees you record.</p>
                </div>
                <div className="bc-ui inv" aria-hidden="true">
                  <div className="inv-top"><div><b>Invoice #DX-1042</b><small>Riya Sharma · JEE Batch A</small></div><span className="badge ok">Paid</span></div>
                  <dl>
                    <div><dt>Course fee</dt><dd>₹10,000</dd></div>
                    <div><dt>CGST 9%</dt><dd>₹900</dd></div>
                    <div><dt>SGST 9%</dt><dd>₹900</dd></div>
                  </dl>
                  <div className="inv-total"><span>Total</span><span>₹11,800</span></div>
                  <div className="inv-foot"><Ic id="i-check" />Paid via UPI · Invoice emailed</div>
                </div>
              </article>

              <article className="bento-card spot reveal" style={{ '--d': '.16s' } as CSSProperties} onPointerMove={spot}>
                <div className="bc-head">
                  <div className="bc-title"><span className="bc-icon navy"><Ic id="i-chart" /></span><h3>Analytics</h3></div>
                  <p>See who is learning, who is stuck and what is selling.</p>
                </div>
                <div className="bc-ui" aria-hidden="true">
                  <div className="an-top"><div><small>Average test score</small><b>78%</b></div><span className="badge ok">▲ 6.4%</span></div>
                  <div className="bars">
                    <span style={{ '--h': '36%', '--i': 0 } as CSSProperties}><i></i><em>M</em></span>
                    <span style={{ '--h': '48%', '--i': 1 } as CSSProperties}><i></i><em>T</em></span>
                    <span style={{ '--h': '42%', '--i': 2 } as CSSProperties}><i></i><em>W</em></span>
                    <span style={{ '--h': '58%', '--i': 3 } as CSSProperties}><i></i><em>T</em></span>
                    <span style={{ '--h': '52%', '--i': 4 } as CSSProperties}><i></i><em>F</em></span>
                    <span style={{ '--h': '66%', '--i': 5 } as CSSProperties}><i></i><em>S</em></span>
                    <span className="hi" style={{ '--h': '76%', '--i': 6 } as CSSProperties}><i></i><em>S</em></span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="section alt" id="white-label">
          <div className="container wl-grid">
            <div className="wl-copy reveal">
              <span className="eyebrow">White-label</span>
              <h2>Make it yours in minutes</h2>
              <p>Pick your colour, add your logo and connect your domain. Students see your logo, colours and domain. Try it:</p>
              <div className="wl-controls">
                <fieldset>
                  <legend className="field-label">Brand colour <span id="wlColorName">{wl.name} · {wl.value.toUpperCase()}</span></legend>
                  <div className="swatches">
                    {SWATCHES.map(s => (
                      <label className="swatch" key={s.value} style={{ '--c': s.value } as CSSProperties}>
                        <input className="sr-only" type="radio" name="wl" value={s.value} checked={wl.value === s.value} onChange={() => setWl(s)} />
                        <span className="swatch-dot"><Ic id="i-check" /></span>
                        <span className="sr-only">{s.label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="wl-fields">
                  <div>
                    <label className="field-label" htmlFor="wlInitial">Logo initial</label>
                    <input className="input initial" id="wlInitial" type="text" maxLength={2} value={wlInitial} onChange={e => setWlInitial(e.target.value)} autoComplete="off" spellCheck={false} />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="wlName">Institute name</label>
                    <input className="input" id="wlName" type="text" maxLength={22} value={wlName} onChange={e => setWlName(e.target.value)} autoComplete="off" spellCheck={false} />
                  </div>
                </div>
              </div>
            </div>
            <div className="wl-preview reveal" id="wlPreview" style={{ '--d': '.1s', '--wl': wl.value, '--wl-soft': wl.soft } as CSSProperties}>
              <div className="wl-glow" aria-hidden="true"></div>
              <div className="wl-app" aria-hidden="true">
                <div className="wl-bar"><i></i><i></i><i></i><span className="wl-url"><Ic id="i-lock" /><span>learn.<span id="wlSlug">{slug}</span>.in</span></span></div>
                <div className="wl-body">
                  <div className="wl-side">
                    <div className="wl-brand"><span className="wl-logo">{shownInitial}</span><span className="wl-name">{shownName}</span></div>
                    <span className="wl-nav on"><Ic id="i-home" /><span>Home</span></span>
                    <span className="wl-nav"><Ic id="i-book" /><span>My courses</span></span>
                    <span className="wl-nav"><Ic id="i-video" /><span>Live classes</span></span>
                    <span className="wl-nav"><Ic id="i-quiz" /><span>Tests</span></span>
                    <span className="wl-nav"><Ic id="i-rupee" /><span>Fees</span></span>
                  </div>
                  <div className="wl-main">
                    <div className="wl-head"><div><b>Welcome back, Aarav</b><small>2 lessons to finish this week</small></div><span className="wl-btn">Enroll now</span></div>
                    <div className="wl-card">
                      <div className="wl-course"><span className="wl-thumb"><Ic id="i-play" /></span><div><b>Spoken English · Level 2</b><small>64% complete · 9 lessons left</small></div></div>
                      <div className="wl-prog"><u></u></div>
                    </div>
                    <div className="wl-card">
                      <div className="wl-chart-head"><span>Weekly learning</span><span className="wl-chip">+18%</span></div>
                      <div className="wl-bars"><i style={{ '--h': '40%', '--o': .35 } as CSSProperties}></i><i style={{ '--h': '58%', '--o': .5 } as CSSProperties}></i><i style={{ '--h': '46%', '--o': .4 } as CSSProperties}></i><i style={{ '--h': '72%', '--o': .65 } as CSSProperties}></i><i style={{ '--h': '60%', '--o': .55 } as CSSProperties}></i><i style={{ '--h': '84%', '--o': .8 } as CSSProperties}></i><i style={{ '--h': '100%' } as CSSProperties}></i></div>
                    </div>
                  </div>
                </div>
              </div>
              <p className="wl-note">Live preview of your student app</p>
            </div>
          </div>
        </section>

        <section className="section" id="solutions">
          <div className="container">
            <div className="section-head reveal">
              <span className="eyebrow">Solutions</span>
              <h2>Shaped around how you teach</h2>
              <p>Whether you run forty batches or teach on your own, the platform fits your way of working.</p>
            </div>
            <div className="tabs-wrap reveal">
              <div className="tabs" id="tabs" role="tablist" aria-label="Solutions by educator type" ref={tabsRef}>
                {TABS.map((t, i) => (
                  <button
                    className="tab"
                    role="tab"
                    type="button"
                    key={t.id}
                    id={`tab-${t.id}`}
                    aria-controls={`panel-${t.id}`}
                    aria-selected={tab === t.id}
                    tabIndex={tab === t.id ? 0 : -1}
                    onClick={() => setTab(t.id)}
                    onKeyDown={e => {
                      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
                      e.preventDefault()
                      const n = e.key === 'ArrowRight' ? (i + 1) % TABS.length : (i - 1 + TABS.length) % TABS.length
                      setTab(TABS[n].id)
                      document.getElementById(`tab-${TABS[n].id}`)?.focus()
                    }}
                  >{t.label}</button>
                ))}
                <span className="tab-line" id="tabLine" aria-hidden="true" ref={lineRef}></span>
              </div>
            </div>
            <div className="panels reveal">
              <div className={tab === 'coaching' ? 'panel is-active' : 'panel'} role="tabpanel" id="panel-coaching" aria-labelledby="tab-coaching">
                <div>
                  <h3>Run every batch like clockwork</h3>
                  <ul className="benefits">
                    <li><span className="tick"><Ic id="i-check" /></span><div><b>Batches and timetables</b><span>Group students by batch with schedules and attendance in one view.</span></div></li>
                    <li><span className="tick"><Ic id="i-check" /></span><div><b>Mock tests with ranks</b><span>Timed papers, negative marking and instant leaderboards for exam prep.</span></div></li>
                    <li><span className="tick"><Ic id="i-check" /></span><div><b>Fee plans and reminders</b><span>Instalments, due dates and GST invoices you can share, without spreadsheets.</span></div></li>
                  </ul>
                </div>
                <div className="sol-mock" aria-hidden="true">
                  <div className="sm-head"><div><b>JEE 2026 · Batch A</b><small>Mock test 7 · Leaderboard</small></div><span className="badge ok">92% attendance</span></div>
                  <ol className="lb mini">
                    <li><i>1</i><span className="av">AS</span><b>Ananya S.</b><span className="bar"><u style={{ width: '95%' }}></u></span><em>284</em></li>
                    <li><i>2</i><span className="av">RK</span><b>Rohan K.</b><span className="bar"><u style={{ width: '92%' }}></u></span><em>276</em></li>
                    <li><i>3</i><span className="av">IM</span><b>Ishita M.</b><span className="bar"><u style={{ width: '90%' }}></u></span><em>271</em></li>
                    <li><i>4</i><span className="av">KV</span><b>Kabir V.</b><span className="bar"><u style={{ width: '86%' }}></u></span><em>259</em></li>
                  </ol>
                  <div className="sm-foot"><span>184 students</span><span>Next test: Sun, 9:00 AM</span></div>
                </div>
              </div>
              <div className={tab === 'language' ? 'panel is-active' : 'panel'} role="tabpanel" id="panel-language" aria-labelledby="tab-language">
                <div>
                  <h3>From first word to fluent</h3>
                  <ul className="benefits">
                    <li><span className="tick"><Ic id="i-check" /></span><div><b>Level-based paths</b><span>Structure courses by level or band score, with lessons unlocking in order.</span></div></li>
                    <li><span className="tick"><Ic id="i-check" /></span><div><b>Live speaking practice</b><span>Small-group classes and 1:1 speaking slots that students book themselves.</span></div></li>
                    <li><span className="tick"><Ic id="i-check" /></span><div><b>Skill-wise progress</b><span>Track listening, reading, writing and speaking separately for each learner.</span></div></li>
                  </ul>
                </div>
                <div className="sol-mock" aria-hidden="true">
                  <div className="sm-head"><div><b>IELTS Academic</b><small>Band tracker · Sneha P.</small></div><span className="badge info">Target 7.5</span></div>
                  <div className="levels"><span className="done">A2</span><span className="done">B1</span><span className="now">B2</span><span>C1</span></div>
                  <div className="skills mini">
                    <div><span>Listening</span><span className="bar"><u style={{ width: '83%' }}></u></span><b>7.5</b></div>
                    <div><span>Reading</span><span className="bar"><u style={{ width: '78%' }}></u></span><b>7.0</b></div>
                    <div><span>Writing</span><span className="bar"><u style={{ width: '72%' }}></u></span><b>6.5</b></div>
                    <div><span>Speaking</span><span className="bar"><u style={{ width: '78%' }}></u></span><b>7.0</b></div>
                  </div>
                  <div className="sm-live mini"><span className="badge live"><i className="pulse"></i>LIVE</span><b>Speaking club</b><small>Today · 6:30 PM</small></div>
                </div>
              </div>
              <div className={tab === 'expert' ? 'panel is-active' : 'panel'} role="tabpanel" id="panel-expert" aria-labelledby="tab-expert">
                <div>
                  <h3>Your expertise, your storefront</h3>
                  <ul className="benefits">
                    <li><span className="tick"><Ic id="i-check" /></span><div><b>A site that is yours</b><span>Your name, your domain, your colours. No marketplace and no competing ads.</span></div></li>
                    <li><span className="tick"><Ic id="i-check" /></span><div><b>Sell courses and 1:1 time</b><span>Publish courses and paid consultations from your own calendar.</span></div></li>
                    <li><span className="tick"><Ic id="i-check" /></span><div><b>Get paid directly</b><span>UPI and card payments in ₹, with invoices you can share with students.</span></div></li>
                  </ul>
                </div>
                <div className="sol-mock" aria-hidden="true">
                  <div className="pro"><span className="pro-av">MI</span><div><b>Dr. Meera Iyer</b><small>Career and study-abroad mentor</small></div></div>
                  <div className="offer mini"><div><b>1:1 consultation</b><small>30 min · video call</small></div><em>₹999</em><span className="mini-btn">Book</span></div>
                  <div className="offer mini"><div><b>SOP writing masterclass</b><small>12 lessons · self-paced</small></div><em>₹1,499</em><span className="mini-btn ghost">View</span></div>
                  <div className="earn mini"><div><small>This month</small><b>₹86,400</b></div><div><small>Sessions</small><b>41</b></div><div><small>Learners</small><b>312</b></div></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section alt" id="how">
          <div className="container">
            <div className="section-head reveal">
              <span className="eyebrow">How it works</span>
              <h2>Live in three simple steps</h2>
              <p>No developers and no long onboarding. Most of the setup is uploading what you already have.</p>
            </div>
            <div className="steps-wrap" id="steps" ref={stepsRef}>
              <div className="steps-line" aria-hidden="true"><i></i></div>
              <ol className="steps">
                <li className={stepsOn >= 0 ? 'step on' : 'step'}><span className="step-num" aria-hidden="true">1</span><h3>Set up your institute</h3><p>Add your logo and colours, connect your domain and invite your team.</p><div className="step-tags"><span>Brand</span><span>Domain</span><span>Team</span></div></li>
                <li className={stepsOn >= 1 ? 'step on' : 'step'}><span className="step-num" aria-hidden="true">2</span><h3>Add courses and students</h3><p>Upload your content, create batches and import students in bulk.</p><div className="step-tags"><span>Bulk upload</span><span>Batches</span></div></li>
                <li className={stepsOn >= 2 ? 'step on' : 'step'}><span className="step-num" aria-hidden="true">3</span><h3>Teach, sell and grow</h3><p>Run live classes, collect fees and watch results in your reports.</p><div className="step-tags"><span>Live classes</span><span>Payments</span><span>Reports</span></div></li>
              </ol>
            </div>
          </div>
        </section>

        <section className="india" id="india">
          <div className="container">
            <div className="section-head reveal">
              <span className="eyebrow">Made for here</span>
              <h2>Built for India</h2>
              <p>Designed around how Indian students pay, read and connect.</p>
            </div>
            <div className="india-grid">
              <div className="india-item reveal">
                <span className="india-ic"><Ic id="i-rupee" /></span>
                <h3>UPI &amp; cards in ₹ <span className="badge warn">Coming soon</span></h3>
                <p>Collect fees by UPI, cards and netbanking, priced and settled in rupees.</p>
              </div>
              <div className="india-item reveal" style={{ '--d': '.08s' } as CSSProperties}>
                <span className="india-ic"><Ic id="i-receipt" /></span>
                <h3>GST-ready invoices <span className="badge warn">Coming soon</span></h3>
                <p>Invoices with the right GST lines, ready to share with your accountant.</p>
              </div>
              <div className="india-item reveal" style={{ '--d': '.16s' } as CSSProperties}>
                <span className="india-ic" aria-hidden="true">अ</span>
                <h3>Hindi + English (coming soon)</h3>
                <p>Your students will be able to learn in their language.</p>
              </div>
              <div className="india-item reveal" style={{ '--d': '.24s' } as CSSProperties}>
                <span className="india-ic"><Ic id="i-signal" /></span>
                <h3>Works on low bandwidth</h3>
                <p>Light pages and adaptive video keep classes running on patchy mobile data.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="login">
          <div className="container">
            <div className="section-head reveal">
              <span className="eyebrow">Login</span>
              <h2>Sign in to your space</h2>
              <p>One platform, three focused workspaces. Choose yours to continue.</p>
            </div>
            <div className="roles">
              <Link className="role-card reveal" href="/auth/sign-in?as=admin" id="role-admin">
                <span className="role-top" aria-hidden="true"></span>
                <span className="role-icon"><Ic id="i-shield" /></span>
                <h3>Institute admin</h3>
                <p>Run the whole institute: branding, courses, batches, staff and fees.</p>
                <ul>
                  <li><Ic id="i-check" />Brand, domain and team</li>
                  <li><Ic id="i-check" />Fees, invoices and GST reports</li>
                  <li><Ic id="i-check" />Institute-wide analytics</li>
                </ul>
                <span className="role-cta">Sign in as admin <Ic id="i-arrow" /></span>
              </Link>
              <Link className="role-card t reveal" href="/auth/sign-in?as=teacher" id="role-teacher" style={{ '--d': '.08s' } as CSSProperties}>
                <span className="role-top" aria-hidden="true"></span>
                <span className="role-icon"><Ic id="i-board" /></span>
                <h3>Teacher</h3>
                <p>Plan lessons, take live classes and keep track of every learner.</p>
                <ul>
                  <li><Ic id="i-check" />Live classes and recordings</li>
                  <li><Ic id="i-check" />Tests and question bank</li>
                  <li><Ic id="i-check" />Batch progress and doubts</li>
                </ul>
                <span className="role-cta">Sign in as teacher <Ic id="i-arrow" /></span>
              </Link>
              <Link className="role-card s reveal" href="/auth/sign-in?as=student" id="role-student" style={{ '--d': '.16s' } as CSSProperties}>
                <span className="role-top" aria-hidden="true"></span>
                <span className="role-icon"><Ic id="i-cap" /></span>
                <h3>Student</h3>
                <p>Lessons, tests and 1:1 sessions in one place, on any phone.</p>
                <ul>
                  <li><Ic id="i-check" />Continue where you left off</li>
                  <li><Ic id="i-check" />Join live classes in one tap</li>
                  <li><Ic id="i-check" />Pay fees and download invoices</li>
                </ul>
                <span className="role-cta">Sign in as student <Ic id="i-arrow" /></span>
              </Link>
            </div>
            <p className="login-note">New to D-Axis LMS? <a href="#demo" onClick={e => jump(e, '#demo')} style={{ color: 'var(--brand-strong)', fontWeight: 600 }}>Book a demo</a> and we will set up your institute with you.</p>
          </div>
        </section>

        {plans.length > 0 && (
          <section className="section alt" id="pricing">
            <div className="container">
              <div className="section-head reveal">
                <span className="eyebrow">Pricing</span>
                <h2>Simple monthly plans</h2>
                <p>Every plan includes courses, live classes, tests and your own branding. Prices are in rupees, plus 18% GST.</p>
              </div>
              <ul className="price-grid">
                {plans.map(p => (
                  <li className="price-card" key={p.id}>
                    <h3>{p.name}</h3>
                    <p className="price-amt">{rupees(p.price_minor)}<small> / {p.interval}</small></p>
                    <p className="price-gst">{rupees(withGst(p.price_minor).totalMinor)} with GST</p>
                    <ul>
                      {p.max_learners != null && <li><Ic id="i-check" />Up to {p.max_learners.toLocaleString('en-IN')} students</li>}
                      {p.max_storage_gb != null && <li><Ic id="i-check" />{p.max_storage_gb.toLocaleString('en-IN')} GB storage</li>}
                    </ul>
                    <a className="btn btn-secondary btn-block" href="#demo" onClick={e => jump(e, '#demo')}>Book a demo</a>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section className={plans.length > 0 ? 'section' : 'section alt'} id="faq">
          <div className="container faq-grid">
            <div className="section-head left reveal">
              <span className="eyebrow">FAQ</span>
              <h2>Questions, answered</h2>
              <p>Still unsure about something? Ask us on a demo call and we will walk you through it.</p>
              <a className="btn btn-secondary" href="#demo" onClick={e => jump(e, '#demo')} style={{ marginTop: 28 }}>Book a demo <Ic id="i-arrow" className="ic arrow" /></a>
            </div>
            <div className="faq-list reveal" style={{ '--d': '.1s' } as CSSProperties}>
              {FAQS.map((f, i) => (
                <div className={faqOpen === i ? 'faq-item open' : 'faq-item'} key={f.q}>
                  <button className="faq-q" type="button" aria-expanded={faqOpen === i} aria-controls={`faq-${i + 1}`} id={`faq-b${i + 1}`} onClick={() => setFaqOpen(faqOpen === i ? -1 : i)}>
                    {f.q}<span className="faq-plus" aria-hidden="true"><Ic id="i-plus" /></span>
                  </button>
                  <div className="faq-a" id={`faq-${i + 1}`} role="region" aria-labelledby={`faq-b${i + 1}`}><div><p>{f.a}</p></div></div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={plans.length > 0 ? 'section alt' : 'section'} id="demo">
          <div className="container">
            <div className="demo-card reveal">
              <div className="demo-copy">
                <span className="eyebrow">Book a demo</span>
                <h2>See it with your institute</h2>
                <p>Tell us a little about how you teach and we will walk you through the platform.</p>
                <ul className="demo-list">
                  <li><span className="tick"><Ic id="i-check" /></span>A walkthrough shaped around your batches</li>
                  <li><span className="tick"><Ic id="i-check" /></span>Your questions, answered live</li>
                  <li><span className="tick"><Ic id="i-check" /></span>No obligation</li>
                </ul>
                {WHATSAPP && (
                  <a className="btn btn-secondary btn-lg" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer" style={{ marginTop: 28 }}>Chat on WhatsApp <Ic id="i-arrow" className="ic arrow" /></a>
                )}
              </div>
              <form className="demo-form" id="demoForm" noValidate onSubmit={submitDemo}>
                <div>
                  <label htmlFor="demoName">Name</label>
                  <input className="input" id="demoName" name="name" type="text" autoComplete="name" placeholder="Priya Sharma" required ref={nameRef} value={fName} onChange={e => setFName(e.target.value)} aria-invalid={touched && !fName.trim()} />
                </div>
                <div>
                  <label htmlFor="demoPhone">Phone</label>
                  <div className="input-group">
                    <span>+91</span>
                    <input id="demoPhone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" required value={fPhone} onChange={e => setFPhone(e.target.value)} aria-invalid={touched && !fPhone.trim()} />
                  </div>
                </div>
                <div>
                  <label htmlFor="demoInstitute">Institute</label>
                  <input className="input" id="demoInstitute" name="institute" type="text" autoComplete="organization" placeholder="Your Academy" value={fInst} onChange={e => setFInst(e.target.value)} />
                </div>
                <button className="btn btn-primary btn-lg btn-block" type="submit">Book my free demo <Ic id="i-arrow" className="ic arrow" /></button>
                {DEMO_EMAIL && (
                  <p className="form-fine">or email us at <a href={`mailto:${DEMO_EMAIL}`} style={{ color: 'var(--brand-strong)', fontWeight: 600 }}>{DEMO_EMAIL}</a></p>
                )}
              </form>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-brand">
              <a className="logo" href="#top" aria-label="D-Axis LMS home" onClick={e => jump(e, '#top')}>
                <img className="logo-mark" src="/brand/daxis-logo-128.png" alt="" aria-hidden="true" width={32} height={32} />
                D-Axis LMS
              </a>
              <p>A white-label learning platform for coaching institutes, language academies and independent educators.</p>
            </div>
            <div className="footer-cols">
              <div>
                <h4>Product</h4>
                <ul>
                  <li><a href="#features" onClick={e => jump(e, '#features')}>Features</a></li>
                  <li><a href="#solutions" onClick={e => jump(e, '#solutions')}>Solutions</a></li>
                  <li><a href="#how" onClick={e => jump(e, '#how')}>How it works</a></li>
                  {plans.length > 0 && <li><a href="#pricing" onClick={e => jump(e, '#pricing')}>Pricing</a></li>}
                  <li><a href="#faq" onClick={e => jump(e, '#faq')}>FAQ</a></li>
                </ul>
              </div>
              <div>
                <h4>Login</h4>
                <ul>
                  <li><Link href="/auth/sign-in?as=admin">Institute admin</Link></li>
                  <li><Link href="/auth/sign-in?as=teacher">Teacher</Link></li>
                  <li><Link href="/auth/sign-in?as=student">Student</Link></li>
                </ul>
              </div>
              <div>
                <h4>Company</h4>
                <ul>
                  <li><a href="#demo" onClick={e => jump(e, '#demo')}>Book a demo</a></li>
                  <li><Link href="/contact">Contact us</Link></li>
                  <li><Link href="/privacy">Privacy Policy</Link></li>
                  <li><Link href="/terms">Terms &amp; Conditions</Link></li>
                  <li><Link href="/refund">Refund &amp; Cancellation</Link></li>
                  <li><Link href="/shipping">Shipping &amp; Delivery</Link></li>
                </ul>
              </div>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© 2026 D-Axis Digiweb Solutions LLP. All rights reserved.</span>
            <span className="footer-legal"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/refund">Refunds</Link><Link href="/shipping">Shipping</Link><Link href="/contact">Contact</Link></span>
          </div>
        </div>
      </footer>

      <div className={toast ? 'toast show' : 'toast'} id="toast" role="status" aria-live="polite">{toast}</div>
    </div>
  )
}
