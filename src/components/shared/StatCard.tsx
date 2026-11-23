'use client'

import { useEffect, useRef } from 'react'
import { animateCountUp } from '@/lib/motion'

export function StatCard({ label, value, icon, tone, delay = 0 }: { label: string; value: number; icon?: React.ReactNode; tone?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const toneMap: Record<string,string> = {
    red: 'var(--brand-soft)',
    orange: 'var(--warning-soft)',
    green: 'var(--success-soft)',
    blue: 'var(--info-soft)',
  }
  const iconColorMap: Record<string,string> = {
    red: 'var(--brand)',
    orange: 'var(--warning)',
    green: 'var(--success)',
    blue: 'var(--info)',
  }
  useEffect(()=>{
    const el = ref.current
    if (!el) return
    animateCountUp(el, value, 0.9, false, delay)
  },[value, delay])
  return (
    <div className="stat-card card p-5">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-[var(--muted)] mb-3">
        <div className="stat-badge w-8 h-8 rounded-lg grid place-items-center" style={{background:toneMap[tone||'red'], color:iconColorMap[tone||'red']}}>{icon}</div>
        {label}
      </div>
      <div className="text-3xl font-bold" data-stat ref={ref}>0</div>
    </div>
  )
}
