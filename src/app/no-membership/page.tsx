'use client'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
export default function NoMembership(){
  const signOut = async()=>{ await supabase.auth.signOut(); location.href='/auth/sign-in' }
  return <div className="min-h-screen grid place-items-center p-8 text-center">
    <div>
      <h1 className="text-2xl font-semibold mb-2">You are not part of any institute yet</h1>
      <p className="text-[var(--muted)] mb-6">Contact your institute admin to get access.</p>
      <button onClick={signOut} className="px-4 h-10 rounded-[12px] border border-[var(--border)]">Sign out</button>
    </div>
  </div>
}
