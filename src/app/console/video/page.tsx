'use client'
import { ConsoleShell } from '@/components/ConsoleShell'

export default function VideoPage() {
  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold">Secure Video</h1>
      <p className="mt-4 text-[var(--muted)]">Bunny Stream / Mux integration with signed playback tokens, watermarking and adaptive bitrate. TODO implementation.</p>
    </ConsoleShell>
  )
}
