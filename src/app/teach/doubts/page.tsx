'use client'

import { Suspense, useEffect } from 'react'
import { TeachShell } from '@/components/teach/TeachShell'
import { DoubtInbox } from '@/components/doubts/DoubtInbox'
import { fadeUp } from '@/lib/motion'
import { MessageCircleQuestion } from 'lucide-react'

function DoubtsInner() {
  useEffect(() => {
    fadeUp('.teach-reveal', 0.05)
  }, [])

  return (
    <>
      <div className="mb-4 teach-reveal">
        <div className="text-[11px] uppercase tracking-wide text-[var(--brand)] mb-1 flex items-center gap-1.5">
          <MessageCircleQuestion className="w-3.5 h-3.5" /> Q&amp;A
        </div>
        <h1 className="text-2xl font-bold">Doubts</h1>
        <p className="text-sm text-[var(--muted)] mt-1">
          Questions from your students, for the courses and batches you teach.
        </p>
      </div>

      <div className="teach-reveal">
        <DoubtInbox scope="teacher" baseHref="/teach/doubts" />
      </div>
    </>
  )
}

export default function TeachDoubtsPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] grid place-items-center text-[var(--muted-foreground)]">Loading…</div>}>
      <TeachShell active="doubts">
        <DoubtsInner />
      </TeachShell>
    </Suspense>
  )
}
