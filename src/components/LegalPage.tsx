'use client'

import Link from 'next/link'
import { ReactNode } from 'react'

export const COMPANY = {
  name: 'D-Axis Digiweb Solutions LLP',
  email: 'info@daxisdigiweb.com',
  phone: '+91 99113 05599',
  phoneHref: '+919911305599',
  address: 'New Delhi 110018',
  gstin: '07AASFD4501D1ZP',
}

export function LegalPage({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <style>{`
        .legal-prose h2{font-size:1.15rem;font-weight:600;margin-top:1.9rem;margin-bottom:.4rem;color:var(--foreground)}
        .legal-prose h3{font-size:1rem;font-weight:600;margin-top:1.1rem;margin-bottom:.2rem;color:var(--foreground)}
        .legal-prose p{margin:.55rem 0}
        .legal-prose ul{list-style:disc;padding-left:1.25rem;margin:.55rem 0}
        .legal-prose li{margin:.25rem 0}
        .legal-prose a{color:var(--brand);text-decoration:underline}
        .legal-prose strong{color:var(--foreground)}
      `}</style>
      <header className="border-b border-[var(--border)]">
        <div className="max-w-3xl mx-auto px-5 py-5 flex items-center justify-between">
          <Link href="/" className="font-bold text-lg">D-Axis LMS</Link>
          <Link href="/" className="text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)]">← Home</Link>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-5 py-10">
        <h1 className="text-3xl font-bold mb-1">{title}</h1>
        {updated && <p className="text-sm text-[var(--muted-foreground)] mb-8">Last updated: {updated}</p>}
        <div className="legal-prose text-[15px] leading-relaxed">{children}</div>

        <div className="mt-12 pt-6 border-t border-[var(--border)] text-sm text-[var(--muted-foreground)]">
          <p className="font-medium text-[var(--foreground)] mb-1">{COMPANY.name}</p>
          <p>Email: <a href={`mailto:${COMPANY.email}`} className="text-[var(--brand)]">{COMPANY.email}</a></p>
          <p>Phone: <a href={`tel:${COMPANY.phoneHref}`} className="text-[var(--brand)]">{COMPANY.phone}</a></p>
          <p>{COMPANY.address}</p>
          <p>GSTIN: {COMPANY.gstin}</p>
        </div>
      </main>
    </div>
  )
}
