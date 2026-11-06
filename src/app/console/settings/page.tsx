'use client'
import { ConsoleShell } from '@/components/ConsoleShell'

export default function SettingsPage() {
  return (
    <ConsoleShell>
      <h1 className="text-2xl font-bold">Settings & Onboarding Checklist</h1>
      <p className="mt-4 text-[var(--muted)]">Brand, domain, billing, users, feature flags.</p>
    </ConsoleShell>
  )
}
