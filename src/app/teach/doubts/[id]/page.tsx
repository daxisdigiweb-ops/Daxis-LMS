'use client'

import { Suspense, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { TeachShell } from '@/components/teach/TeachShell'
import { DoubtThread } from '@/components/doubts/DoubtThread'

function ThreadInner() {
  const params = useParams<{ id: string }>()
  const doubtId = params?.id || ''

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [doubtId])

  return (
    <div>
      <Link
        href="/teach/doubts"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Back to all doubts
      </Link>

      <DoubtThread doubtId={doubtId} scope="teacher" isStaff canAssign={false} />
    </div>
  )
}

export default function TeachDoubtThreadPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <TeachShell active="doubts">
        <ThreadInner />
      </TeachShell>
    </Suspense>
  )
}
