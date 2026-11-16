'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { AdminShell } from '@/components/admin/AdminShell'
import { PageHeader } from '@/components/admin/bits'
import { ShieldCheck, Palette, LifeBuoy, HardDrive, Info } from 'lucide-react'

export default function SettingsPage() {
  const [supers, setSupers] = useState<number | null>(null)

  useEffect(() => {
    supabase.from('super_admins').select('user_id', { count: 'exact', head: true }).then(({ count }) => setSupers(count ?? 0))
  }, [])

  return (
    <AdminShell active="settings">
      <div className="space-y-6">
        <PageHeader title="Settings" subtitle="Platform-level configuration for D-Axis." />

        <div className="card p-5">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4">
            <Palette className="w-3.5 h-3.5" /> D-Axis identity
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="w-11 h-11 rounded-[12px] grid place-items-center text-white" style={{ background: 'var(--brand,#D93C3C)' }}>
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold">D-Axis</div>
              <div className="text-xs text-[var(--muted-foreground)]">The platform behind every institute.</div>
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <div className="w-8 h-8 rounded-[10px] border border-[var(--border)]" style={{ background: 'var(--brand,#D93C3C)' }} title="Brand color" />
              <div className="w-8 h-8 rounded-[10px] border border-[var(--border)]" style={{ background: 'var(--accent,#1A1F2E)' }} title="Accent color" />
            </div>
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-[12px] border border-[var(--info)]/20 bg-[var(--info-soft)] p-3 text-xs text-[var(--info)]">
            <Info className="w-3.5 h-3.5 flex-none mt-0.5" />
            <span>Platform-level settings aren&apos;t wired to a database table yet, so company name and support details are shown from the current theme defaults. This card becomes the real control panel once a settings table exists.</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card p-5">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4">
              <ShieldCheck className="w-3.5 h-3.5" /> Platform
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Super admins</span><span className="font-medium">{supers == null ? '…' : supers}</span></div>
              <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Environment</span><span className="font-medium">Production</span></div>
            </div>
          </div>
          <div className="card p-5">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4">
              <LifeBuoy className="w-3.5 h-3.5" /> Resources
            </div>
            <Link href="/admin/hardening" className="flex items-center gap-2.5 text-sm hover:text-[var(--brand)] transition">
              <HardDrive className="w-4 h-4 text-[var(--muted-foreground)]" /> Hardening &amp; go-live checklist
            </Link>
          </div>
        </div>
      </div>
    </AdminShell>
  )
}
