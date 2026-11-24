'use client'

import { ConsoleShell } from '@/components/ConsoleShell'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import { useTenant } from '@/lib/tenant/TenantContext'
import { fadeUp } from '@/lib/motion'
import {
  siAnthropic, siDropbox, siGoogle, siGoogleads, siGoogleanalytics, siGooglecalendar, siGoogledrive, siGooglegemini,
  siGooglesheets, siGooglemeet, siGoogletagmanager, siHubspot, siIfttt, siMake, siMailchimp,
  siMeta, siMixpanel, siN8n, siNotion, siPaytm, siPhonepe, siQuickbooks,
  siRazorpay, siStripe, siTelegram, siVimeo, siWhatsapp, siYoutube, siZapier, siZoho, siZoom,
  type SimpleIcon,
} from 'simple-icons'
import type { LucideIcon } from 'lucide-react'
import { MessageSquare, Mail, Wallet, CreditCard, Calculator, Webhook, Slack, Users, Cloud, Sparkles, Landmark, Link2, ShieldCheck, MousePointerClick, Receipt, Workflow } from 'lucide-react'

type FallbackIcon = { Icon: LucideIcon; color: string }
type Integration = {
  name: string
  desc: string
  si?: SimpleIcon
  fallback?: FallbackIcon
  live?: boolean
  color?: string
}

const CATEGORIES: { title: string; items: Integration[] }[] = [
  {
    title: 'Communication',
    items: [
      { name: 'WhatsApp', desc: 'Send class reminders, fee nudges and receipts on WhatsApp', si: siWhatsapp },
      { name: 'SMS', desc: 'Transactional SMS and OTPs', fallback: { Icon: MessageSquare, color: '#0891B2' } },
      { name: 'Email', desc: 'Branded transactional emails', fallback: { Icon: Mail, color: '#D93025' } },
      { name: 'Telegram', desc: 'Broadcast to Telegram channels', si: siTelegram },
      { name: 'Slack', desc: 'Team alerts in Slack', fallback: { Icon: Slack, color: '#611F69' } },
      { name: 'Microsoft Teams', desc: 'Notify your team in Teams', fallback: { Icon: Users, color: '#6264A7' } },
    ],
  },
  {
    title: 'Live classes & video',
    items: [
      { name: 'Zoom', desc: 'Host and join live classes via Zoom', si: siZoom },
      { name: 'Google Meet', desc: 'Live classes on Google Meet', si: siGooglemeet },
      { name: 'YouTube', desc: 'Host recorded lectures on YouTube', si: siYoutube },
      { name: 'Vimeo', desc: 'Private video hosting', si: siVimeo },
      { name: 'VdoCipher', desc: 'DRM-protected, watermarked video', fallback: { Icon: ShieldCheck, color: '#2563EB' } },
    ],
  },
  {
    title: 'Payments',
    items: [
      { name: 'Razorpay', desc: 'Collect fees straight to your own account', si: siRazorpay, live: true },
      { name: 'Cashfree', desc: 'Coming next', fallback: { Icon: Wallet, color: '#1A73E8' } },
      { name: 'Easebuzz', desc: 'Coming next', fallback: { Icon: CreditCard, color: '#F58220' } },
      { name: 'PhonePe', desc: 'Accept PhonePe payments', si: siPhonepe },
      { name: 'Paytm', desc: 'Accept Paytm payments', si: siPaytm },
      { name: 'Stripe', desc: 'International card payments', si: siStripe },
      { name: 'PayU', desc: 'Cards, UPI and netbanking', fallback: { Icon: Landmark, color: '#F97316' } },
      { name: 'Instamojo', desc: 'Simple payment links', fallback: { Icon: Link2, color: '#FF6D3B' } },
    ],
  },
  {
    title: 'Marketing, CRM & leads',
    items: [
      { name: 'Meta Lead Ads', desc: 'Pull leads from Facebook and Instagram ads', si: siMeta },
      { name: 'Google Ads', desc: 'Import leads from Google', si: siGoogleads },
      { name: 'Zoho CRM', desc: 'Sync leads to Zoho CRM', si: siZoho },
      { name: 'HubSpot', desc: 'Leads and pipelines in HubSpot', si: siHubspot },
      { name: 'Mailchimp', desc: 'Email campaigns to students', si: siMailchimp, color: '#241C15' },
      { name: 'Salesforce', desc: 'Enterprise CRM sync', fallback: { Icon: Cloud, color: '#00A1E0' } },
    ],
  },
  {
    title: 'Analytics',
    items: [
      { name: 'Google Analytics', desc: 'Track your storefront traffic', si: siGoogleanalytics },
      { name: 'Meta Pixel', desc: 'Retarget your visitors', si: siMeta },
      { name: 'Google Tag Manager', desc: 'Manage all your tags', si: siGoogletagmanager },
      { name: 'Mixpanel', desc: 'Product analytics', si: siMixpanel },
      { name: 'Microsoft Clarity', desc: 'Free heatmaps and recordings', fallback: { Icon: MousePointerClick, color: '#0078D4' } },
    ],
  },
  {
    title: 'Storage & files',
    items: [
      { name: 'Google Drive', desc: 'Import content from Drive', si: siGoogledrive },
      { name: 'Google Sheets', desc: 'Export data to Sheets', si: siGooglesheets },
      { name: 'Dropbox', desc: 'Sync files from Dropbox', si: siDropbox },
      { name: 'Notion', desc: 'Connect your Notion workspace', si: siNotion },
    ],
  },
  {
    title: 'Productivity',
    items: [
      { name: 'Google Calendar', desc: 'Sync classes and consultations', si: siGooglecalendar },
      { name: 'Google Sign-In', desc: 'One-tap student login', si: siGoogle },
    ],
  },
  {
    title: 'Accounting',
    items: [
      { name: 'Tally', desc: 'Sync payments to Tally', fallback: { Icon: Calculator, color: '#1E40AF' } },
      { name: 'Zoho Books', desc: 'GST invoices and books', si: siZoho },
      { name: 'QuickBooks', desc: 'Sync to QuickBooks', si: siQuickbooks },
      { name: 'Vyapar', desc: 'Billing and GST with Vyapar', fallback: { Icon: Receipt, color: '#16A34A' } },
    ],
  },
  {
    title: 'Automation',
    items: [
      { name: 'Zapier', desc: 'Connect 5,000+ apps', si: siZapier },
      { name: 'Make', desc: 'Visual automations', si: siMake },
      { name: 'Webhooks', desc: 'Send events to your own systems', fallback: { Icon: Webhook, color: '#6366F1' } },
      { name: 'n8n', desc: 'Self-hosted automations', si: siN8n },
      { name: 'Pabbly', desc: 'Affordable automation', fallback: { Icon: Workflow, color: '#0EA5E9' } },
      { name: 'IFTTT', desc: 'Simple applets', si: siIfttt },
    ],
  },
  {
    title: 'AI',
    items: [
      { name: 'OpenAI', desc: 'AI quiz and content generation', fallback: { Icon: Sparkles, color: '#10A37F' } },
      { name: 'Anthropic', desc: 'AI doubt-solving assistant', si: siAnthropic },
      { name: 'Google Gemini', desc: 'AI-powered content', si: siGooglegemini },
    ],
  },
]

function BrandMark({ item }: { item: Integration }) {
  if (item.si) {
    const hex = `#${item.color || item.si.hex}`
    return (
      <div className="stat-badge w-10 h-10 rounded-[12px] grid place-items-center flex-none" style={{ background: `color-mix(in srgb, ${hex} 12%, transparent)` }}>
        <svg role="img" viewBox="0 0 24 24" width="20" height="20" fill={hex} aria-hidden="true">
          <path d={item.si.path} />
        </svg>
      </div>
    )
  }
  const fb = item.fallback!
  return (
    <div className="stat-badge w-10 h-10 rounded-[12px] grid place-items-center flex-none" style={{ background: `color-mix(in srgb, ${fb.color} 12%, transparent)`, color: fb.color }}>
      <fb.Icon className="w-5 h-5" />
    </div>
  )
}

export default function IntegrationsPage() {
  const { currentTenant } = useTenant()
  const [razorpayConnected, setRazorpayConnected] = useState(false)

  useEffect(() => {
    fadeUp('.int-card', 0.03)
  }, [])

  useEffect(() => {
    if (!currentTenant?.id) return
    let mounted = true
    supabase
      .from('tenant_payment_settings')
      .select('id')
      .eq('tenant_id', currentTenant.id)
      .eq('provider', 'razorpay')
      .maybeSingle()
      .then(({ data }) => { if (mounted) setRazorpayConnected(!!data) })
    return () => { mounted = false }
  }, [currentTenant?.id])

  return (
    <ConsoleShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Integrations</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">Connect D-Axis LMS to the tools your institute already uses.</p>
      </div>

      {CATEGORIES.map(cat => (
        <div key={cat.title} className="mb-7">
          <div className="text-[11px] uppercase tracking-wide text-[var(--muted)] mb-3">{cat.title}</div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {cat.items.map(item => {
              const live = item.live === true
              const connected = live && razorpayConnected
              return (
                <div key={item.name} className="int-card card p-4 flex gap-3">
                  <BrandMark item={item} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="text-sm font-semibold">{item.name}</div>
                      {connected ? (
                        <span className="text-[11px] font-semibold rounded-full px-2 py-0.5 border bg-emerald-50 text-emerald-700 border-emerald-200">Connected</span>
                      ) : live ? (
                        <span className="text-[11px] font-semibold rounded-full px-2 py-0.5 border bg-emerald-50 text-emerald-700 border-emerald-200">Available</span>
                      ) : (
                        <span className="text-[11px] font-semibold rounded-full px-2 py-0.5 border bg-[var(--surface-2)] text-[var(--muted-foreground)] border-[var(--border)]">Coming soon</span>
                      )}
                    </div>
                    <div className="text-xs text-[var(--muted-foreground)] mt-1">{item.desc}</div>
                    <div className="mt-3">
                      {connected ? (
                        <Link href="/console/fees" className="dx-lift inline-block px-3 py-1.5 text-xs rounded-lg border border-[var(--border)] bg-[var(--surface)] font-medium">Manage</Link>
                      ) : live ? (
                        <Link href="/console/fees" className="dx-lift inline-block px-3 py-1.5 text-xs rounded-lg bg-[var(--brand)] text-white font-medium">Set up</Link>
                      ) : (
                        <button
                          onClick={() => toast.success(`Thanks — we'll let you know when ${item.name} is ready`)}
                          className="dx-lift inline-block px-3 py-1.5 text-xs rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] font-medium"
                        >
                          Notify me
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </ConsoleShell>
  )
}
