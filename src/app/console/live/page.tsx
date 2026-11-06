'use client'
import { ConsoleShell } from '@/components/ConsoleShell'

export default function LivePage() {
  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold">Live Classes</h1>
      <p className="mt-4 text-[var(--muted)]">Zoom / Google Meet / YouTube Live scheduling, OAuth & webhooks per Section 6.6.</p>
    </ConsoleShell>
  )
}
