'use client'

import { Suspense, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import { LearnShell } from '@/components/learn/LearnShell'
import { Award, GraduationCap } from 'lucide-react'

type Cert = { courseTitle: string; date: string }

function CertificatesInner() {
  const { user } = useAuth()
  const { currentTenantId } = useTenant()
  const [name, setName] = useState('')
  const [certs, setCerts] = useState<Cert[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user || !currentTenantId) return
    ;(async () => {
      const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()
      setName(profile?.full_name || (user.email ? user.email.split('@')[0] : 'Learner'))
      const { data: enroll } = await supabase.from('enrollments')
        .select('courses!inner(id,title,status)').eq('user_id', user.id).eq('tenant_id', currentTenantId).eq('courses.status', 'published')
      const out: Cert[] = []
      for (const e of (enroll || []) as any[]) {
        const courseId = e.courses.id
        const { data: lessons } = await supabase.from('lessons').select('id').eq('course_id', courseId).eq('status', 'published')
        const total = lessons?.length || 0
        if (!total) continue
        const ids = lessons!.map(l => l.id)
        const { data: prog } = await supabase.from('lesson_progress').select('completed_at').eq('user_id', user.id).in('lesson_id', ids).not('completed_at', 'is', null)
        if ((prog?.length || 0) >= total) {
          const last = (prog || []).map((p: any) => p.completed_at).sort().pop()
          out.push({ courseTitle: e.courses.title, date: last ? new Date(last).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '' })
        }
      }
      setCerts(out)
      setLoading(false)
    })()
  }, [user, currentTenantId])

  return (
    <>
      <div className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)] mb-1">ACHIEVEMENTS</div>
      <h1 className="text-2xl font-bold mb-6">Certificates</h1>

      {loading ? (
        <div className="card h-56 skeleton rounded-[16px]" />
      ) : certs.length === 0 ? (
        <div className="card p-10 text-center">
          <GraduationCap className="w-10 h-10 text-[var(--muted-foreground)] mx-auto mb-3" />
          <h2 className="font-semibold mb-1">No certificates yet</h2>
          <p className="text-[var(--muted-foreground)]">Finish all the lessons in a course to earn a certificate of completion.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {certs.map((c, i) => (
            <div key={i} className="relative rounded-[18px] p-8 text-center overflow-hidden border border-[var(--border)]"
              style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--brand) 6%, var(--surface)), var(--surface))' }}>
              <div className="absolute inset-3 rounded-[14px] border border-[var(--brand)]/20 pointer-events-none" />
              <Award className="w-10 h-10 text-[var(--brand)] mx-auto mb-3" />
              <div className="text-[11px] uppercase tracking-[0.2em] text-[var(--muted-foreground)]">Certificate of Completion</div>
              <div className="text-sm text-[var(--muted-foreground)] mt-4">This certifies that</div>
              <div className="text-2xl font-bold mt-1">{name}</div>
              <div className="text-sm text-[var(--muted-foreground)] mt-3">has successfully completed</div>
              <div className="text-lg font-semibold text-[var(--brand)] mt-1">{c.courseTitle}</div>
              {c.date && <div className="text-xs text-[var(--muted-foreground)] mt-4">Issued on {c.date}</div>}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

export default function CertificatesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <LearnShell active="certificates"><CertificatesInner /></LearnShell>
    </Suspense>
  )
}
