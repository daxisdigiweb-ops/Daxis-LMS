import { useLayoutEffect, useRef } from 'react'
import { BarChart3, BookOpen, CalendarDays, ChevronDown, CircleHelp, CreditCard, GraduationCap, LayoutDashboard, MoreHorizontal, Settings, Sparkles, Users, Video, X, ArrowRight } from 'lucide-react'
import { institute, learner } from './demo-data.js'

const adminItems = [
  { label: 'Overview', icon: LayoutDashboard, path: '/' }, { label: 'Courses', icon: BookOpen, path: '/courses' },
  { label: 'Students', icon: Users, path: '/students' }, { label: 'Live classes', icon: Video, path: '/live-classes' },
  { label: 'Consultations', icon: CalendarDays, path: '/consultations' }, { label: 'Payments', icon: CreditCard, path: '/payments' },
  { label: 'Reports', icon: BarChart3, path: '/reports' }, { label: 'Settings', icon: Settings, path: '/settings' },
  { label: 'Super admin', icon: Settings, path: '/admin' }, { label: 'Student home', icon: BookOpen, path: '/learn' },
]
const studentItems = [
  { label: 'My courses', icon: BookOpen, path: '/learn' }, { label: 'Live classes', icon: Video, path: '/learn/live-classes' },
  { label: 'Consultations', icon: CalendarDays, path: '/learn/consultations' }, { label: 'Certificates', icon: GraduationCap, path: '/learn/certificates' },
  { label: 'Profile', icon: Users, path: '/learn/profile' },
]
const go = (path: string) => { window.location.hash = `#${path}` }
export default function SidebarView({ path, mobile, close }: { path: string; mobile: boolean; close: () => void }) {
  const student = path === '/learn' || path.startsWith('/learn/')
  const selected = path.startsWith('/courses/') ? '/courses' : path
  const ref = useRef<HTMLElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const initialized = useRef(false)
  useLayoutEffect(() => {
    const active = ref.current?.querySelector<HTMLElement>('[data-active="true"]')
    if (!pill.current) return
    if (!active) { pill.current.style.opacity = '0'; return }
    pill.current.style.opacity = '1'
    const vars = { y: active.offsetTop, height: active.offsetHeight, duration: .3, ease: 'power3.out' }
    if (initialized.current && window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) window.gsap.to(pill.current, vars)
    else { pill.current.style.transform = `translateY(${active.offsetTop}px)`; pill.current.style.height = `${active.offsetHeight}px` }
    initialized.current = true
  }, [selected, student])
  const items = student ? studentItems : adminItems
  return <><aside className={'sidebar ' + (mobile ? 'sidebar-open' : '')}><div className="sidebar-brand"><div className="brand brand-light"><span className="brand-mark">✳</span><span>D-Axis <b>LMS</b><small>LEARNING, REIMAGINED</small></span></div><button className="mobile-close icon-button" onClick={close} aria-label="Close menu"><X size={19}/></button></div><button className="workspace" onClick={() => { go(student ? '/learn' : '/settings'); close() }}><span className="workspace-logo">A</span><span className="workspace-text"><strong>{institute}</strong><small>{student ? 'Student workspace' : 'Institute workspace'}</small></span><ChevronDown size={15}/></button><div className="nav-label">{student ? 'LEARNING' : 'WORKSPACE'}</div><nav className="nav-list sliding-nav" ref={ref}><span className="nav-highlight" ref={pill}/>{items.map(({ label, icon: Icon, path: itemPath }, i) => <button key={itemPath} data-active={selected === itemPath} onClick={() => { go(itemPath); close() }} className={'nav-item ' + (selected === itemPath ? 'selected' : '')}><Icon size={18} strokeWidth={1.7}/><span>{label}</span>{!student && i === 3 && <i className="nav-dot"/>}</button>)}</nav>{!student && <><div className="nav-label manage-label">MORE</div><nav className="nav-list"><button className="nav-item" onClick={() => { go('/settings'); close() }}><CircleHelp size={18}/><span>Help & support</span></button></nav></>}<div className="sidebar-bottom">{!student && <div className="upgrade"><span className="upgrade-icon"><Sparkles size={16}/></span><strong>Ready to grow?</strong><p>Unlock more tools for your learning business.</p><button onClick={() => go('/settings')}>Explore plans <ArrowRight size={14}/></button></div>}<button className="profile" onClick={() => go('/sign-in')}><span className="avatar avatar-profile">{student ? learner.name.slice(0, 2).toUpperCase() : 'AD'}</span><span><strong>{student ? learner.name : 'Admin User'}</strong><small>{student ? 'Student' : 'Institute admin'}</small></span><MoreHorizontal size={19}/></button></div></aside>{mobile && <div className="mobile-overlay" onClick={close}/>}</>
}
