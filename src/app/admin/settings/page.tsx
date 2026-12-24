'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase/client'
import { AdminShell } from '@/components/admin/AdminShell'
import { PageHeader } from '@/components/admin/bits'
import { EmailStatusCard } from '@/components/admin/EmailStatusCard'
import { ShieldCheck, Palette, LifeBuoy, HardDrive, Info, CreditCard, ReceiptText, Database, Layers, Users } from 'lucide-react'

function StatusDot({ state }: { state: 'live' | 'pending' }) {
  return <span className={`mt-1 w-2 h-2 rounded-full flex-none ${state === 'live' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
}

export default function SettingsPage() {
  const [supers, setSupers] = useState<number | null>(null)

  useEffect(() => {
    supabase.from('super_admins').select('user_id', { count: 'exact', head: true }).then(({ count }) => setSupers(count ?? 0))
  }, [])

  return (
    <AdminShell active="settings">
      <div className="space-y-6">
        <PageHeader title="Settings" subtitle="Platform-level configuration for D-Axis." />

        <div className="grid lg:grid-cols-2 gap-4">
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
              <span>There is no platform-settings table in the database yet, so company name and brand colors render from the shared theme. Once a settings table exists, this card becomes editable and drives the whole platform.</span>
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4">
              <Database className="w-3.5 h-3.5" /> What&apos;s wired
            </div>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-2.5"><StatusDot state="pending" /><span><b>Payments</b> — institutes connect their own gateway for student fees. Institutes pay you by auto-pay once your Razorpay keys are added in Vercel.</span></li>
              <li className="flex items-start gap-2.5"><StatusDot state="live" /><span><b>Plans &amp; institute plan assignment</b> — managed under Plans and on each institute (there is no separate global &ldquo;default plan&rdquo; yet).</span></li>
              <li className="flex items-start gap-2.5"><StatusDot state="live" /><span><b>Subscription payments</b> — recorded on each institute, by hand or by auto-pay.</span></li>
              <li className="flex items-start gap-2.5"><StatusDot state="pending" /><span><b>Platform settings storage</b> — no settings table exists yet (identity above is theme-driven).</span></li>
            </ul>
          </div>
        </div>

        <EmailStatusCard />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card p-5">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4">
              <ShieldCheck className="w-3.5 h-3.5" /> Access
            </div>
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="text-sm">
                <span className="font-medium">{supers == null ? '…' : supers}</span> <span className="text-[var(--muted-foreground)]">super admin{supers === 1 ? '' : 's'} with full control-panel access</span>
              </div>
              <Link href="/admin/members" className="inline-flex items-center gap-2 h-9 px-3.5 rounded-[10px] border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-2)] transition">
                <Users className="w-3.5 h-3.5" /> Manage in Members
              </Link>
            </div>
          </div>
          <div className="card p-5">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted-foreground)] mb-4">
              <LifeBuoy className="w-3.5 h-3.5" /> Resources
            </div>
            <div className="space-y-2">
              <Link href="/admin/plans" className="flex items-center gap-2.5 text-sm hover:text-[var(--brand)] transition">
                <Layers className="w-4 h-4 text-[var(--muted-foreground)]" /> Manage subscription plans
              </Link>
              <Link href="/admin/hardening" className="flex items-center gap-2.5 text-sm hover:text-[var(--brand)] transition">
                <HardDrive className="w-4 h-4 text-[var(--muted-foreground)]" /> Hardening &amp; go-live checklist
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  )
}
