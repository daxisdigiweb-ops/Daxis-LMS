'use client'
import { ConsoleShell } from '@/components/ConsoleShell'

export default function AIPage() {
  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold">AI Gateway</h1>
      <p className="mt-4 text-[var(--muted)]">Provider-agnostic AI module for question generation. First feature per Section 6.12.</p>
    </ConsoleShell>
  )
}
