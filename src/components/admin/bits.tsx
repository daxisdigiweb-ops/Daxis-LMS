'use client'

import { useEffect, useRef, useState } from 'react'
import { animateCountUp } from '@/lib/motion'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'

export const inputCls = 'w-full border border-[var(--border)] rounded-[12px] h-11 px-3 mt-1.5 bg-[var(--bg)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30 text-sm'
export const textareaCls = 'w-full border border-[var(--border)] rounded-[12px] px-3 py-2.5 mt-1.5 bg-[var(--bg)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30 text-sm min-h-[90px] resize-y'
export const labelCls = 'text-xs text-[var(--muted-foreground)] block'

export function fmtPrice(minor: number | null | undefined, currency?: string | null) {
  if (minor == null) return 'Free'
  const sym = currency === 'INR' || !currency ? '₹' : currency + ' '
  return `${sym}${new Intl.NumberFormat('en-IN').format(Math.round(minor / 100))}`
}

export function fmtDate(d: string | null | undefined) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function timeAgo(d: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(d).getTime()) / 1000))
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const days = Math.floor(h / 24)
  if (days < 30) return `${days}d ago`
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export function slugify(t: string) {
  return t.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'institute'
}

export function uniqueSlug(base: string, existing: string[]) {
  const taken = new Set(existing)
  if (!taken.has(base)) return base
  let i = 2
  while (taken.has(`${base}-${i}`)) i++
  return `${base}-${i}`
}

export function TenantStatusBadge({ status }: { status: string | null | undefined }) {
  const map: Record<string, string> = {
    active: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    trial: 'text-[var(--info)] bg-[var(--info-soft)] border-[var(--info)]/20',
    suspended: 'text-amber-700 bg-amber-50 border-amber-200',
    past_due: 'text-amber-700 bg-amber-50 border-amber-200',
    cancelled: 'text-[var(--muted)] bg-[var(--surface-2)] border-[var(--border)]',
  }
  return (
    <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 border capitalize ${map[status || ''] || 'bg-[var(--surface-2)] text-[var(--muted-foreground)] border-[var(--border)]'}`}>
      {(status || 'unknown').replace('_', ' ')}
    </span>
  )
}

export function RoleBadge({ role }: { role: string | null | undefined }) {
  const map: Record<string, string> = {
    owner: 'text-[var(--brand)] bg-[var(--brand)]/10 border-[var(--brand)]/20',
    admin: 'text-[var(--info)] bg-[var(--info-soft)] border-[var(--info)]/20',
    staff: 'text-[var(--info)] bg-[var(--info-soft)] border-[var(--info)]/20',
    teacher: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    instructor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    student: 'text-[var(--muted)] bg-[var(--surface-2)] border-[var(--border)]',
    parent: 'text-[var(--muted)] bg-[var(--surface-2)] border-[var(--border)]',
  }
  return (
    <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 border capitalize ${map[role || ''] || 'bg-[var(--surface-2)] text-[var(--muted-foreground)] border-[var(--border)]'}`}>
      {role || 'member'}
    </span>
  )
}

export function Stat({ icon, value, label, suffix, delay = 0, money = false }: { icon: React.ReactNode; value: number; label: string; suffix?: string; delay?: number; money?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => { const el = ref.current; if (el) animateCountUp(el, value, 0.8, money, delay) }, [value, delay, money])
  return (
    <div className="card stat-card p-4 flex items-center gap-3 dx-tile">
      <div className="stat-badge w-10 h-10 rounded-[12px] grid place-items-center bg-[var(--brand)]/10 text-[var(--brand)] flex-none">{icon}</div>
      <div className="min-w-0">
        <div className="text-2xl font-bold leading-none"><span ref={ref}>0</span>{suffix && <span className="text-base font-semibold text-[var(--muted-foreground)]">{suffix}</span>}</div>
        <div className="text-xs text-[var(--muted-foreground)] mt-1">{label}</div>
      </div>
    </div>
  )
}

export function ConfirmButton({
  onConfirm, title, description, confirmLabel = 'Delete', children, className = '',
}: {
  onConfirm: () => void
  title: string
  description: string
  confirmLabel?: string
  children: React.ReactNode
  className?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent className="rounded-[16px]">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-[12px]">Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => { setOpen(false); onConfirm() }}
            className="rounded-[12px] bg-[var(--danger)] text-white hover:bg-[var(--danger)]/90 focus-visible:ring-[var(--danger)]/30"
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle: string; actions?: React.ReactNode }) {
  return (
    <div className="dx-head flex items-start justify-between gap-4 flex-wrap mb-6">
      <div className="min-w-0">
        <h1 className="dx-head-line text-2xl font-bold">{title}</h1>
        <p className="dx-head-line text-sm text-[var(--muted-foreground)] mt-1">{subtitle}</p>
      </div>
      {actions && <div className="dx-head-line flex gap-2 flex-none">{actions}</div>}
    </div>
  )
}
