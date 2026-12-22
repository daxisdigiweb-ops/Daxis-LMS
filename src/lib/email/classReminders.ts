import type { SupabaseClient } from '@supabase/supabase-js'
import type { SendEmailInput, SendEmailResult } from './send'
import { classReminderTemplate, type Institute } from './templates'

/**
 * Morning "Your classes today" emails.
 *
 * Who gets one, per class:
 *   - class linked to a batch   -> active enrolments in that batch
 *   - class linked to a course  -> active enrolments in that course
 *   - class linked to neither   -> every active student of the institute
 *
 * Each student gets at most one email per institute per day (dedupe key),
 * listing all of their classes. Running the job twice is safe.
 */

const DEFAULT_TIMEZONE = 'Asia/Kolkata'
const PAGE = 1000
const ID_CHUNK = 100
const HOUR = 3_600_000

type LiveSession = {
  id: string
  tenant_id: string
  batch_id: string | null
  course_id: string | null
  title: string
  join_url: string | null
  starts_at: string
  duration_min: number | null
}

export type ClassReminderDeps = {
  admin: SupabaseClient
  send: (input: SendEmailInput) => Promise<SendEmailResult>
  loadInstitute: (tenantId: string) => Promise<Institute>
  isEnabled: (tenantId: string) => Promise<boolean>
  baseUrl: string
  now?: Date
  /** Pause between sends, to stay under the email provider's rate limit. */
  spacingMs?: number
  /** Stop starting new sends after this long. A re-run picks up the rest. */
  budgetMs?: number
}

export type ClassReminderSummary = {
  institutes: number
  classes: number
  sent: number
  duplicates: number
  notSent: number
  remaining: number
  errors: number
}

/** Falls back to India time when an institute has an invalid timezone. */
function safeTimezone(tz: string | null | undefined): string {
  try {
    if (tz) {
      new Intl.DateTimeFormat('en-IN', { timeZone: tz })
      return tz
    }
  } catch {
    /* fall through */
  }
  return DEFAULT_TIMEZONE
}

/** YYYY-MM-DD in the given timezone. */
function dateKey(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

/** Only web links may end up behind a button in an email. */
function safeJoinUrl(url: string | null): string | null {
  const value = (url || '').trim()
  return /^https?:\/\//i.test(value) ? value : null
}

/** Reads every page of a query (PostgREST returns at most 1000 rows a time). */
async function readAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    const batch = (data || []) as T[]
    rows.push(...batch)
    if (batch.length < PAGE) return rows
  }
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

export async function runClassReminders(deps: ClassReminderDeps): Promise<ClassReminderSummary> {
  const { admin, send, baseUrl } = deps
  const now = deps.now || new Date()
  const spacingMs = deps.spacingMs ?? 550
  const deadline = Date.now() + (deps.budgetMs ?? 270_000)
  const summary: ClassReminderSummary = {
    institutes: 0,
    classes: 0,
    sent: 0,
    duplicates: 0,
    notSent: 0,
    remaining: 0,
    errors: 0,
  }

  // Wide window first, narrowed to each institute's own calendar day below.
  // It starts in the past so a class that is already running still counts.
  const sessions = await readAll<LiveSession>((from, to) =>
    admin
      .from('live_sessions')
      .select('id, tenant_id, batch_id, course_id, title, join_url, starts_at, duration_min')
      .gte('starts_at', new Date(now.getTime() - 6 * HOUR).toISOString())
      .lt('starts_at', new Date(now.getTime() + 24 * HOUR).toISOString())
      .order('starts_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to),
  )

  const byTenant = new Map<string, LiveSession[]>()
  for (const s of sessions) byTenant.set(s.tenant_id, [...(byTenant.get(s.tenant_id) || []), s])

  for (const [tenantId, tenantSessions] of byTenant) {
    // One institute's problem must not stop the others.
    try {
      await remindInstitute(tenantId, tenantSessions)
    } catch (e: any) {
      summary.errors += 1
      console.error('[cron/class-reminders] institute failed', { tenantId, error: e?.message || String(e) })
    }
  }
  return summary

  async function remindInstitute(tenantId: string, all: LiveSession[]) {
    const { data: tenant, error } = await admin
      .from('tenants')
      .select('status, timezone')
      .eq('id', tenantId)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (!tenant || !['active', 'trial'].includes((tenant as any).status)) return
    if (!(await deps.isEnabled(tenantId))) return

    const timeZone = safeTimezone((tenant as any).timezone)
    const today = dateKey(now, timeZone)
    const todays = all.filter((s) => {
      const start = new Date(s.starts_at)
      const end = start.getTime() + (s.duration_min || 60) * 60_000
      return dateKey(start, timeZone) === today && end > now.getTime()
    })
    if (!todays.length) return
    summary.institutes += 1
    summary.classes += todays.length

    // Active students of this institute.
    const members = await readAll<{ user_id: string }>((from, to) =>
      admin
        .from('memberships')
        .select('user_id')
        .eq('tenant_id', tenantId)
        .eq('is_active', true)
        .eq('role', 'student')
        .order('id', { ascending: true })
        .range(from, to),
    )
    const students = new Set(members.map((m) => m.user_id))

    const enrolments = await readAll<{
      user_id: string
      course_id: string | null
      batch_id: string | null
      expires_at: string | null
    }>((from, to) =>
      admin
        .from('enrollments')
        .select('user_id, course_id, batch_id, expires_at')
        .eq('tenant_id', tenantId)
        .eq('status', 'active')
        .order('id', { ascending: true })
        .range(from, to),
    )
    const current = enrolments.filter((e) => !e.expires_at || new Date(e.expires_at) > now)

    const classesByStudent = new Map<string, LiveSession[]>()
    for (const s of todays) {
      const audience = s.batch_id
        ? current.filter((e) => e.batch_id === s.batch_id).map((e) => e.user_id)
        : s.course_id
          ? current.filter((e) => e.course_id === s.course_id).map((e) => e.user_id)
          : [...students]
      for (const userId of new Set(audience)) {
        if (!students.has(userId)) continue
        classesByStudent.set(userId, [...(classesByStudent.get(userId) || []), s])
      }
    }
    if (!classesByStudent.size) return

    const courseTitles = new Map<string, string>()
    const courseIds = [...new Set(todays.map((s) => s.course_id).filter((id): id is string => !!id))]
    for (const ids of chunk(courseIds, ID_CHUNK)) {
      const { data } = await admin.from('courses').select('id, title').in('id', ids)
      for (const c of (data || []) as { id: string; title: string }[]) courseTitles.set(c.id, c.title)
    }

    const institute = await deps.loadInstitute(tenantId)
    const dateLabel = new Intl.DateTimeFormat('en-IN', {
      timeZone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(now)
    const timeFormat = new Intl.DateTimeFormat('en-IN', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZoneName: 'short',
    })

    for (const ids of chunk([...classesByStudent.keys()], ID_CHUNK)) {
      const { data: profiles, error: profileError } = await admin
        .from('profiles')
        .select('id, full_name, email')
        .in('id', ids)
      if (profileError) throw new Error(profileError.message)

      for (const p of (profiles || []) as { id: string; full_name: string | null; email: string | null }[]) {
        if (!p.email) {
          summary.notSent += 1
          continue
        }
        if (Date.now() > deadline) {
          summary.remaining += 1
          continue
        }
        const mail = classReminderTemplate({
          institute,
          recipientName: p.full_name,
          dateLabel,
          classes: (classesByStudent.get(p.id) || []).map((s) => ({
            title: s.title,
            timeLabel: timeFormat.format(new Date(s.starts_at)),
            joinUrl: safeJoinUrl(s.join_url),
            courseTitle: s.course_id ? courseTitles.get(s.course_id) || null : null,
          })),
          scheduleUrl: `${baseUrl}/learn/live`,
        })
        const result = await send({
          to: p.email,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          tenantId,
          kind: 'class_reminder',
          dedupeKey: `reminder:${tenantId}:${p.id}:${today}`,
        })
        if (!result.skipped) summary.sent += 1
        else if (result.reason === 'duplicate') summary.duplicates += 1
        else summary.notSent += 1

        if (result.reason !== 'duplicate' && spacingMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, spacingMs))
        }
      }
    }
  }
}
