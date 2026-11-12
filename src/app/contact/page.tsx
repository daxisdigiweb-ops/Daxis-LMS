'use client'

import Link from 'next/link'
import { Mail, Phone, MapPin, Building2, FileText } from 'lucide-react'
import { COMPANY } from '@/components/LegalPage'

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)]">
      <header className="border-b border-[var(--border)]">
        <div className="max-w-3xl mx-auto px-5 py-5 flex items-center justify-between">
          <Link href="/" className="font-bold text-lg">D-Axis LMS</Link>
          <Link href="/" className="text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)]">← Home</Link>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-5 py-10">
        <h1 className="text-3xl font-bold mb-2">Contact Us</h1>
        <p className="text-[var(--muted-foreground)] mb-8">We&apos;d love to hear from you. Reach out with any question about D-Axis LMS, billing or support.</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="card p-5 flex items-start gap-3">
            <Building2 className="w-5 h-5 text-[var(--brand)] mt-0.5 flex-none" />
            <div>
              <div className="text-sm text-[var(--muted-foreground)]">Company</div>
              <div className="font-medium">{COMPANY.name}</div>
            </div>
          </div>
          <div className="card p-5 flex items-start gap-3">
            <Mail className="w-5 h-5 text-[var(--brand)] mt-0.5 flex-none" />
            <div>
              <div className="text-sm text-[var(--muted-foreground)]">Email</div>
              <a href={`mailto:${COMPANY.email}`} className="font-medium text-[var(--brand)]">{COMPANY.email}</a>
            </div>
          </div>
          <div className="card p-5 flex items-start gap-3">
            <Phone className="w-5 h-5 text-[var(--brand)] mt-0.5 flex-none" />
            <div>
              <div className="text-sm text-[var(--muted-foreground)]">Phone</div>
              <a href={`tel:${COMPANY.phoneHref}`} className="font-medium text-[var(--brand)]">{COMPANY.phone}</a>
            </div>
          </div>
          <div className="card p-5 flex items-start gap-3">
            <MapPin className="w-5 h-5 text-[var(--brand)] mt-0.5 flex-none" />
            <div>
              <div className="text-sm text-[var(--muted-foreground)]">Address</div>
              <div className="font-medium">{COMPANY.address}</div>
            </div>
          </div>
          <div className="card p-5 flex items-start gap-3">
            <FileText className="w-5 h-5 text-[var(--brand)] mt-0.5 flex-none" />
            <div>
              <div className="text-sm text-[var(--muted-foreground)]">GSTIN</div>
              <div className="font-medium">{COMPANY.gstin}</div>
            </div>
          </div>
        </div>

        <div className="mt-6 text-sm text-[var(--muted-foreground)]">
          <p>Support hours: Monday to Saturday, 10:00 AM – 7:00 PM IST.</p>
        </div>
      </main>
    </div>
  )
}
