import 'server-only'

import { Resend } from 'resend'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import type { Institute } from './templates/layout'

export type EmailKind =
  | 'welcome'
  | 'payment_receipt'
  | 'class_reminder'
  | 'doubt_answered'
  | 'doubt_resolved'
  | 'new_doubt_staff'
  | 'invite_accepted'

/** Which per-tenant toggle governs this kind of email. */
const TOGGLE_BY_KIND: Record<string, 'receipts' | 'welcome' | 'class_reminders' | 'doubt_alerts'> = {
  welcome: 'welcome',
  payment_receipt: 'receipts',
  class_reminder: 'class_reminders',
  doubt_answered: 'doubt_alerts',
  doubt_resolved: 'doubt_alerts',
  new_doubt_staff: 'doubt_alerts',
}

export type SendEmailInput = {
  to: string
  subject: string
  html: string
  text?: string
  tenantId?: string | null
  kind: EmailKind | string
  dedupeKey?: string | null
  replyTo?: string | null
}

export type SendEmailResult = {
  skipped: boolean
  reason?: string
  id?: string
}

/** The public origin used in email links. */
export function appBaseUrl(): string {
  const explicit = (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_BASE_URL || '').trim()
  if (explicit) return explicit.replace(/\/+$/, '')
  return 'https://daxislms.com'
}

function fromAddress(): string {
  return (process.env.EMAIL_FROM_ADDRESS || 'no-reply@daxislms.com').trim()
}

/**
 * Loads the institute details used for branding (name, logo, colours) and the
 * reply-to address. Never throws: branding is optional.
 */
export async function loadInstitute(tenantId?: string | null): Promise<Institute & { replyTo: string | null }> {
  const fallback: Institute & { replyTo: string | null } = {
    name: 'D-Axis LMS',
    logoUrl: null,
    primary: null,
    accent: null,
    contactEmail: null,
    replyTo: null,
  }
  if (!tenantId) return fallback

  try {
    const admin = getSupabaseAdminClient()
    const { data: tenant } = await admin
      .from('tenants')
      .select('name, branding')
      .eq('id', tenantId)
      .maybeSingle()

    const branding = (tenant?.branding || {}) as any
    const { data: settings } = await admin
      .from('tenant_email_settings')
      .select('contact_email')
      .eq('tenant_id', tenantId)
      .maybeSingle()

    const contactEmail = settings?.contact_email || branding?.contact_email || null

    return {
      name: tenant?.name || fallback.name,
      logoUrl: branding?.logo_url || null,
      primary: branding?.primary || null,
      accent: branding?.accent || null,
      contactEmail,
      replyTo: contactEmail,
    }
  } catch {
    return fallback
  }
}

/**
 * Reads the per-tenant notification toggles. Missing row => all enabled.
 */
export async function emailEnabled(tenantId: string | null | undefined, kind: EmailKind | string): Promise<boolean> {
  if (!tenantId) return true
  const toggle = TOGGLE_BY_KIND[kind]
  if (!toggle) return true
  try {
    const admin = getSupabaseAdminClient()
    const { data } = await admin
      .from('tenant_email_settings')
      .select('receipts, welcome, class_reminders, doubt_alerts')
      .eq('tenant_id', tenantId)
      .maybeSingle()
    if (!data) return true
    return (data as any)[toggle] !== false
  } catch {
    return true
  }
}

let resendClient: Resend | null = null
function getResend(): Resend | null {
  const key = (process.env.RESEND_API_KEY || '').trim()
  if (!key) return null
  if (!resendClient) resendClient = new Resend(key)
  return resendClient
}

/**
 * Sends one email through Resend.
 *
 * Never throws: a failed email must never break the surrounding user flow.
 * The `dedupeKey` is claimed in `email_log` *before* sending, so a retried
 * payment webhook cannot produce a second receipt.
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const { to, subject, html, text, tenantId, kind, dedupeKey, replyTo } = input

  if (!to || !to.includes('@')) {
    console.warn('[email] skipped: no valid recipient', { kind })
    return { skipped: true, reason: 'invalid_recipient' }
  }

  const resend = getResend()
  if (!resend) {
    console.warn('[email] RESEND_API_KEY is not configured — email skipped', { kind, to })
    return { skipped: true, reason: 'no_api_key' }
  }

  if (!(await emailEnabled(tenantId, kind))) {
    console.warn('[email] skipped: disabled for this institute', { kind, tenantId })
    return { skipped: true, reason: 'disabled_for_tenant' }
  }

  // Claim the dedupe key first. A unique violation means this email already
  // went out (or is already in flight) — do not send it again.
  let logId: string | null = null
  if (dedupeKey) {
    try {
      const admin = getSupabaseAdminClient()
      const { data, error } = await admin
        .from('email_log')
        .insert({
          tenant_id: tenantId || null,
          to_email: to,
          kind,
          dedupe_key: dedupeKey,
          status: 'skipped',
        })
        .select('id')
        .maybeSingle()
      if (error) {
        // 23505 = unique violation => already handled
        if (error.code === '23505' || /duplicate key/i.test(error.message || '')) {
          console.warn('[email] skipped: duplicate dedupe key', { kind, dedupeKey })
          return { skipped: true, reason: 'duplicate' }
        }
        console.warn('[email] could not claim dedupe key', { kind, error: error.message })
      } else {
        logId = (data as any)?.id || null
      }
    } catch (e: any) {
      console.warn('[email] could not claim dedupe key', { kind, error: e?.message })
    }
  }

  const institute = await loadInstitute(tenantId)
  const from = `"${institute.name.replace(/"/g, '')}" <${fromAddress()}>`
  const finalReplyTo = replyTo || institute.replyTo || null

  try {
    const { data, error } = await resend.emails.send({
      from,
      to,
      subject,
      html,
      ...(text ? { text } : {}),
      ...(finalReplyTo ? { reply_to: finalReplyTo } : {}),
    })
    if (error) throw new Error(error.message || 'resend_error')

    const providerId = (data as any)?.id || null
    if (logId) {
      try {
        const admin = getSupabaseAdminClient()
        await admin
          .from('email_log')
          .update({ status: 'sent', provider_id: providerId, error: null })
          .eq('id', logId)
      } catch {
        /* logging must never break sending */
      }
    }
    return { skipped: false, id: providerId || undefined }
  } catch (e: any) {
    console.error('[email] send failed', { kind, to, error: e?.message || String(e) })
    if (logId) {
      try {
        const admin = getSupabaseAdminClient()
        await admin
          .from('email_log')
          .update({ status: 'failed', error: String(e?.message || e).slice(0, 500) })
          .eq('id', logId)
      } catch {
        /* ignore */
      }
    }
    return { skipped: true, reason: 'send_failed' }
  }
}
