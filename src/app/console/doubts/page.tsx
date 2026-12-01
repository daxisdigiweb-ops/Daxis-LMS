'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { DoubtInbox } from '@/components/doubts/DoubtInbox'
import { fadeUp } from '@/lib/motion'
import { MessageCircleQuestion } from 'lucide-react'
import { useEffect } from 'react'

export default function ConsoleDoubtsPage() {
  useEffect(() => {
    fadeUp('.doubt-reveal', 0.05)
  }, [])

  return (
    <ConsoleShell>
      <div className="mb-5">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-[var(--brand)] mb-1">
          <MessageCircleQuestion className="w-3.5 h-3.5" /> Q&amp;A
        </div>
        <h1 className="text-2xl font-bold">Doubts</h1>
        <p className="text-sm text-[var(--muted)] mt-1">
          Answer student questions, assign them to a teacher and track what is still open.
        </p>
      </div>

      <DoubtInbox scope="admin" baseHref="/console/doubts" />
    </ConsoleShell>
  )
}
