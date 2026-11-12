'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useRouter } from 'next/navigation'
import { getRedirectPath } from '@/lib/auth/redirectForUser'
import Link from 'next/link'
import './landing.css'

export default function LandingClient() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [scrolled, setScrolled] = useState(false)
  const [ddOpen, setDdOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const ddRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!loading && user) {
      getRedirectPath(user.id).then(p => router.replace(p))
    }
  }, [loading, user, router])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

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

  if (loading) return <div className="lp min-h-screen" />

  return (
    <div className="lp" id="top">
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
          <a className="logo" href="#top" aria-label="D-Axis LMS home">
            <svg className="logo-mark" viewBox="0 0 32 32" aria-hidden="true"><rect className="lm-bg" width="32" height="32" rx="9"/><path className="lm-d" d="M11.5 9.5h5a6.5 6.5 0 0 1 0 13h-5z"/><circle className="lm-dot" cx="16" cy="16" r="1.7"/></svg>
            D-Axis LMS
          </a>
          <nav className="nav-links" aria-label="Primary">
            <a href="#features">Features</a>
            <a href="#solutions">Solutions</a>
            <a href="#how">How it works</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="nav-actions">
            <div className={ddOpen ? 'dropdown open' : 'dropdown'} id="loginDd" ref={ddRef}>
              <button className="btn btn-ghost" id="loginBtn" type="button" aria-expanded={ddOpen} aria-controls="loginMenu" onClick={() => setDdOpen(v => !v)}>Login <svg className="ic chev" aria-hidden="true"><use href="#i-chev"></use></svg></button>
              <div className="dropdown-menu" id="loginMenu">
                <Link className="dd-item" href="/auth/sign-in?as=admin"><span className="dd-ic a"><svg className="ic" aria-hidden="true"><use href="#i-shield"></use></svg></span><span><b>Institute admin</b><small>Manage your institute</small></span></Link>
                <Link className="dd-item" href="/auth/sign-in?as=teacher"><span className="dd-ic t"><svg className="ic" aria-hidden="true"><use href="#i-board"></use></svg></span><span><b>Teacher</b><small>Classes, tests and batches</small></span></Link>
                <Link className="dd-item" href="/auth/sign-in?as=student"><span className="dd-ic s"><svg className="ic" aria-hidden="true"><use href="#i-cap"></use></svg></span><span><b>Student</b><small>Continue learning</small></span></Link>
              </div>
            </div>
            <a className="btn btn-primary nav-cta" href="#demo">Book a demo</a>
            <button className="icon-btn burger" id="burger" type="button" aria-label="Open menu" aria-expanded={sheetOpen} aria-controls="sheet" onClick={() => setSheetOpen(true)}><svg className="ic" aria-hidden="true"><use href="#i-menu"></use></svg></button>
          </div>
        </div>
      </header>

      <div className={sheetOpen ? 'sheet open' : 'sheet'} id="sheet" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="sheet-top">
          <a className="logo" href="#top">
            <svg className="logo-mark" viewBox="0 0 32 32" aria-hidden="true"><rect className="lm-bg" width="32" height="32" rx="9"/><path className="lm-d" d="M11.5 9.5h5a6.5 6.5 0 0 1 0 13h-5z"/><circle className="lm-dot" cx="16" cy="16" r="1.7"/></svg>
            D-Axis LMS
          </a>
          <button className="icon-btn" id="sheetClose" type="button" aria-label="Close menu" onClick={() => setSheetOpen(false)}><svg className="ic" aria-hidden="true"><use href="#i-x"></use></svg></button>
        </div>
        <nav className="sheet-links" aria-label="Mobile">
          <a href="#features" onClick={() => setSheetOpen(false)}>Features <svg className="ic" aria-hidden="true"><use href="#i-arrow"></use></svg></a>
          <a href="#solutions" onClick={() => setSheetOpen(false)}>Solutions <svg className="ic" aria-hidden="true"><use href="#i-arrow"></use></svg></a>
          <a href="#how" onClick={() => setSheetOpen(false)}>How it works <svg className="ic" aria-hidden="true"><use href="#i-arrow"></use></svg></a>
          <a href="#faq" onClick={() => setSheetOpen(false)}>FAQ <svg className="ic" aria-hidden="true"><use href="#i-arrow"></use></svg></a>
        </nav>
        <p className="sheet-label">Login as</p>
        <div className="sheet-roles">
          <Link className="dd-item" href="/auth/sign-in?as=admin" onClick={() => setSheetOpen(false)}><span className="dd-ic a"><svg className="ic" aria-hidden="true"><use href="#i-shield"></use></svg></span><span><b>Institute admin</b><small>Manage your institute</small></span></Link>
          <Link className="dd-item" href="/auth/sign-in?as=teacher" onClick={() => setSheetOpen(false)}><span className="dd-ic t"><svg className="ic" aria-hidden="true"><use href="#i-board"></use></svg></span><span><b>Teacher</b><small>Classes, tests and batches</small></span></Link>
          <Link className="dd-item" href="/auth/sign-in?as=student" onClick={() => setSheetOpen(false)}><span className="dd-ic s"><svg className="ic" aria-hidden="true"><use href="#i-cap"></use></svg></span><span><b>Student</b><small>Continue learning</small></span></Link>
        </div>
        <div className="sheet-cta"><a className="btn btn-primary btn-lg btn-block" href="#demo" onClick={() => setSheetOpen(false)}>Book a demo <svg className="ic arrow" aria-hidden="true"><use href="#i-arrow"></use></svg></a></div>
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
              <span className="pill"><span className="star" aria-hidden="true">{'\u2733\uFE0E'}</span> Built for Indian educators</span>
              <h1 className="hero-title"><span>Your institute.</span> <span className="grad">Your brand.</span> <span>One powerful platform.</span></h1>
              <p className="hero-sub">Courses, live classes, tests, 1:1 consultations and fee collection, all under your own logo and domain.</p>
              <div className="hero-cta">
                <a className="btn btn-primary btn-lg" href="#demo">Book a free demo <svg className="ic arrow" aria-hidden="true"><use href="#i-arrow"></use></svg></a>
                <a className="btn btn-secondary btn-lg" href="#features">Explore features</a>
              </div>
              <ul className="trust">
                <li><span className="tick"><svg className="ic" aria-hidden="true"><use href="#i-check"></use></svg></span>Made for Indian institutes</li>
                <li><span className="tick"><svg className="ic" aria-hidden="true"><use href="#i-check"></use></svg></span>Pay in ₹ with GST invoices</li>
                <li><span className="tick"><svg className="ic" aria-hidden="true"><use href="#i-check"></use></svg></span>Works on any phone</li>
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
                          <span className="b-nav on"><svg className="ic"><use href="#i-home"></use></svg>Dashboard</span>
                          <span className="b-nav"><svg className="ic"><use href="#i-book"></use></svg>Courses</span>
                          <span className="b-nav"><svg className="ic"><use href="#i-video"></use></svg>Live classes</span>
                          <span className="b-nav"><svg className="ic"><use href="#i-quiz"></use></svg>Tests</span>
                          <span className="b-nav"><svg className="ic"><use href="#i-users"></use></svg>Students</span>
                          <span className="b-nav"><svg className="ic"><use href="#i-rupee"></use></svg>Payments</span>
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
                      <div className="p-item"><span className="p-ico red"><svg className="ic"><use href="#i-video"></use></svg></span><div><b>Organic Chemistry</b><small>Live class · 7:00 PM</small></div></div>
                      <div className="p-item"><span className="p-ico blue"><svg className="ic"><use href="#i-quiz"></use></svg></span><div><b>Mock test 3</b><small>Due tomorrow</small></div></div>
                      <div className="p-tabs"><svg className="ic on"><use href="#i-home"></use></svg><svg className="ic"><use href="#i-book"></use></svg><svg className="ic"><use href="#i-video"></use></svg><svg className="ic"><use href="#i-user"></use></svg></div>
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
                    <div className="fcard"><span className="fcard-ic green"><svg className="ic"><use href="#i-check"></use></svg></span><div><b>Fee received ✓</b><small>₹12,500 · UPI</small></div></div>
                  </div></div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
