import { NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { appBaseUrl, loadInstitute, sendEmail } from '@/lib/email/send'
import { doubtAnsweredTemplate, doubtResolvedTemplate, newDoubtForStaffTemplate } from '@/lib/email/templates'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type DoubtEventType = 'new_doubt' | 'answered' | 'resolved'

const VALID_TYPES: DoubtEventType[] = ['new_doubt', 'answered', 'resolved']

function isValidType(value: unknown): value is DoubtEventType {
  return typeof value === 'string' && (VALID_TYPES as string[]).includes(value)
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

/**
 * Builds a client that acts *as the caller*, so row level security decides
 * what the caller is allowed to read. When the caller authenticated with a
 * bearer token we forward it; otherwise the cookie session is used.
 */
async function getCallerClient(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  const cookieClient = await getSupabaseServerClient()

  const authz = req.headers.get('authorization') || ''
  const bearer = authz.toLowerCase().startsWith('bearer ') ? authz.slice(7).trim() : ''

  if (bearer) {
    const { data } = await cookieClient.auth.getUser(bearer)
    if (data?.user) {
      const scoped = createClient(url, anonKey, {
        global: { headers: { Authorization: `Bearer ${bearer}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      })
      return { user: data.user, scoped }
    }
  }

  const { data } = await cookieClient.auth.getUser()
  if (!data?.user) return null
  return { user: data.user, scoped: cookieClient }
}

export async function POST(req: NextRequest) {
  // ------------------------------------------------------------------
  // 1. Authenticate the caller.
  // ------------------------------------------------------------------
  const caller = await getCallerClient(req)
  if (!caller) {
    return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  }

  // ------------------------------------------------------------------
  // 2. Read the body — only `type` and `doubtId` are ever trusted.
  // ------------------------------------------------------------------
  const body = (await req.json().catch(() => ({}))) as { type?: unknown; doubtId?: unknown }
  if (!isValidType(body.type) || !isUuid(body.doubtId)) {
    return Response.json({ ok: false, error: 'invalid_request' }, { status: 400 })
  }
  const type = body.type
  const doubtId = body.doubtId

  // ------------------------------------------------------------------
  // 3. Load the doubt with the CALLER-SCOPED client. RLS decides whether
  //    the caller may see it at all. No visibility => 404 (no leak).
  // ------------------------------------------------------------------
  const { data: doubt, error: doubtErr } = await caller.scoped
    .from('doubts')
    .select('id, tenant_id, asked_by, body, course_id, assigned_teacher_id, status')
    .eq('id', doubtId)
    .maybeSingle()
  if (doubtErr || !doubt) {
    return Response.json({ ok: false, error: 'not_found' }, { status: 404 })
  }

  // ------------------------------------------------------------------
  // 4. Everything below is best effort: an email problem must never
  //    break the flow that triggered it.
  // ------------------------------------------------------------------
  try {
    const admin = getSupabaseAdminClient()
    const institute = await loadInstitute(doubt.tenant_id)
    const base = appBaseUrl()

    const { data: course } = doubt.course_id
      ? await admin.from('courses').select('title').eq('id', doubt.course_id).maybeSingle()
      : { data: null as any }
    const courseTitle = (course as any)?.title || null

    const { data: studentProfile } = await admin
      .from('profiles')
      .select('id, full_name, email')
      .eq('id', doubt.asked_by)
      .maybeSingle()
    const studentName = (studentProfile as any)?.full_name || null
    const studentEmail = (studentProfile as any)?.email || null

    // Latest visible reply: used for the answer excerpt and the dedupe key.
    const { data: latestReply } = await admin
      .from('doubt_replies')
      .select('id, author_id, body, author_name')
      .eq('doubt_id', doubt.id)
      .eq('is_internal_note', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    const replyKey = (latestReply as any)?.id || 'open'
    const replyAuthorId = (latestReply as any)?.author_id || null

    const excerpt = String(doubt.body || '').slice(0, 400)
    const studentThreadUrl = `${base}/learn/doubt?d=${encodeURIComponent(doubt.id)}`
    const staffThreadUrl = `${base}/console/doubts/${encodeURIComponent(doubt.id)}`

    if (type === 'new_doubt') {
      // The asker (or an institute admin) raises the event.
      const isAsker = doubt.asked_by === caller.user.id
      if (!isAsker) {
        const { data: mem } = await admin
          .from('memberships')
          .select('role')
          .eq('user_id', caller.user.id)
          .eq('tenant_id', doubt.tenant_id)
          .eq('is_active', true)
          .in('role', ['owner', 'admin', 'staff'])
          .maybeSingle()
        if (!mem) return Response.json({ ok: true })
      }

      // Assigned teacher first, otherwise the institute admins of this tenant.
      let recipients: { id: string; email: string; name: string | null }[] = []
      if (doubt.assigned_teacher_id) {
        const { data: teacher } = await admin
          .from('profiles')
          .select('id, full_name, email')
          .eq('id', doubt.assigned_teacher_id)
          .maybeSingle()
        if ((teacher as any)?.email) {
          recipients = [
            {
              id: (teacher as any).id,
              email: (teacher as any).email,
              name: (teacher as any).full_name || null,
            },
          ]
        }
      } else {
        const { data: admins } = await admin
          .from('memberships')
          .select('user_id')
          .eq('tenant_id', doubt.tenant_id)
          .eq('is_active', true)
          .in('role', ['owner', 'admin', 'staff'])
        const ids = ((admins || []) as any[]).map((m) => m.user_id).filter((id) => id && id !== doubt.asked_by)
        if (ids.length) {
          const { data: profiles } = await admin
            .from('profiles')
            .select('id, full_name, email')
            .in('id', ids)
          recipients = ((profiles || []) as any[])
            .filter((p) => p.email)
            .map((p) => ({ id: p.id, email: p.email, name: p.full_name || null }))
        }
      }

      for (const recipient of recipients) {
        const mail = newDoubtForStaffTemplate({
          institute,
          staffName: recipient.name,
          studentName: studentName || 'A student',
          doubtExcerpt: excerpt,
          courseTitle,
          threadUrl: staffThreadUrl,
        })
        await sendEmail({
          to: recipient.email,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          tenantId: doubt.tenant_id,
          kind: 'new_doubt_staff',
          dedupeKey: `doubt:new_doubt:${doubt.id}:${replyKey}:${recipient.id}`,
        })
      }
    } else if (type === 'answered') {
      // Only a staff member may answer, and never the student themselves.
      if (caller.user.id === doubt.asked_by) return Response.json({ ok: true })
      const { data: mem } = await admin
        .from('memberships')
        .select('role')
        .eq('user_id', caller.user.id)
        .eq('tenant_id', doubt.tenant_id)
        .eq('is_active', true)
        .in('role', ['owner', 'admin', 'staff', 'teacher', 'instructor'])
        .maybeSingle()
      if (!mem) return Response.json({ ok: true })

      // The student replied to their own doubt — no answer email.
      if (!replyAuthorId || replyAuthorId === doubt.asked_by) return Response.json({ ok: true })
      if (!studentEmail) return Response.json({ ok: true })

      const { data: replier } = await admin
        .from('profiles')
        .select('full_name')
        .eq('id', replyAuthorId)
        .maybeSingle()

      const mail = doubtAnsweredTemplate({
        institute,
        studentName,
        doubtExcerpt: excerpt,
        answerExcerpt: String((latestReply as any)?.body || '').slice(0, 400),
        answeredBy: (replier as any)?.full_name || null,
        courseTitle,
        threadUrl: studentThreadUrl,
      })
      await sendEmail({
        to: studentEmail,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        tenantId: doubt.tenant_id,
        kind: 'doubt_answered',
        dedupeKey: `doubt:answered:${doubt.id}:${replyKey}:${doubt.asked_by}`,
      })
    } else if (type === 'resolved') {
      if (caller.user.id === doubt.asked_by) return Response.json({ ok: true })
      const { data: mem } = await admin
        .from('memberships')
        .select('role')
        .eq('user_id', caller.user.id)
        .eq('tenant_id', doubt.tenant_id)
        .eq('is_active', true)
        .in('role', ['owner', 'admin', 'staff', 'teacher', 'instructor'])
        .maybeSingle()
      if (!mem) return Response.json({ ok: true })
      if (!studentEmail) return Response.json({ ok: true })

      const mail = doubtResolvedTemplate({
        institute,
        studentName,
        doubtExcerpt: excerpt,
        answerExcerpt: '',
        courseTitle,
        threadUrl: studentThreadUrl,
      })
      await sendEmail({
        to: studentEmail,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        tenantId: doubt.tenant_id,
        kind: 'doubt_resolved',
        dedupeKey: `doubt:resolved:${doubt.id}:${replyKey}:${doubt.asked_by}`,
      })
    }
  } catch (e: any) {
    // Never fail the caller because of an email problem.
    console.warn('[email] doubt event email failed', { type, doubtId, error: e?.message || String(e) })
  }

  return Response.json({ ok: true })
}
