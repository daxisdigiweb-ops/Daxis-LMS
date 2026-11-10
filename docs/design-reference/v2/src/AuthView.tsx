import { useState, type FormEvent } from 'react'
import { createClient } from '@supabase/supabase-js'
import { ArrowRight, ChevronLeft, Eye, EyeOff, Sparkles } from 'lucide-react'

const supabase = import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY ? createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY) : null

export default function AuthView({ signup = false }: { signup?: boolean }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    if (!supabase) { setMessage('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment.'); return }
    setBusy(true)
    try {
      const { data, error } = signup
        ? await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } })
        : await supabase.auth.signInWithPassword({ email, password })
      if (error) setMessage(error.message)
      else if (signup && !data.session) setMessage('Check your email to confirm your account.')
      else window.location.hash = '#/'
    } catch { setMessage('Unable to connect. Please try again.') }
    finally { setBusy(false) }
  }
  async function reset() {
    if (!email) { setMessage('Enter your email address first.'); return }
    if (!supabase) { setMessage('Supabase is not configured.'); return }
    const { error } = await supabase.auth.resetPasswordForEmail(email)
    setMessage(error?.message || 'Check your email for a password reset link.')
  }
  return <div className="auth-v2"><div className="auth-story"><div className="brand"><span className="brand-mark">✳</span><span>D-Axis <b>LMS</b><small>LEARNING, REIMAGINED</small></span></div><div><div className="eyebrow">LEARNING, REIMAGINED</div><h1>Big ideas start with<br/>great teaching.</h1><p>Everything you need to bring your learning community together, in one place.</p><div className="trust-line"><Sparkles size={16}/> Made for educators, built for growth.</div></div><small>© D-Axis LMS</small></div><div className="auth-form-side"><div className="auth-form-card"><a className="back-link" href="#/"><ChevronLeft size={16}/> Back to overview</a><div className="eyebrow">WELCOME TO D-AXIS</div><h1>{signup ? 'Create your account' : 'Welcome back'}</h1><p>{signup ? 'Start building a better learning experience.' : 'Sign in to manage your learning workspace.'}</p><form onSubmit={submit}>{signup && <label>Name<input required autoComplete="name" placeholder="Your name" value={name} onChange={e => setName(e.target.value)}/></label>}<label>Email address<input type="email" required autoComplete="email" placeholder="you@institute.com" value={email} onChange={e => setEmail(e.target.value)}/></label><label>Password<span className="password-wrap"><input type={visible ? 'text' : 'password'} minLength={6} required autoComplete={signup ? 'new-password' : 'current-password'} placeholder="Enter your password" value={password} onChange={e => setPassword(e.target.value)}/><button className="password-eye" type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button></span></label>{!signup && <button type="button" className="forgot" onClick={reset}>Forgot password?</button>}{message && <div className="form-message" role="status">{message}</div>}<button className="primary auth-button" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'} <ArrowRight size={16}/></button></form><div className="auth-switch">{signup ? 'Already have an account?' : 'New here?'} <a href={signup ? '#/sign-in' : '#/sign-up'}>{signup ? 'Sign in' : 'Create an account'}</a></div></div></div></div>
}
