import { supabase } from '@/lib/supabase/client'
import type { Doubt, DoubtReply, DoubtRow, DoubtStatus } from './types'

export const BUCKET = 'doubt-attachments'
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
export const ALLOWED_ATTACHMENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
]

export function isAllowedAttachment(file: File) {
  if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
    return { ok: false as const, reason: 'Only images and PDF files can be attached.' }
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return { ok: false as const, reason: 'Attachments must be 10 MB or smaller.' }
  }
  return { ok: true as const }
}

export function initialsOf(name: string) {
  return (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(p => p[0])
    .join('')
    .toUpperCase()
}

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

export async function fetchDoubtCounts(tenantId: string) {
  const [open, answered, resolved, all] = await Promise.all([
    supabase.from('doubts').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('status', 'open'),
    supabase.from('doubts').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('status', 'answered'),
    supabase.from('doubts').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('status', 'resolved'),
    supabase.from('doubts').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId),
  ])
  return {
    open: open.count || 0,
    answered: answered.count || 0,
    resolved: resolved.count || 0,
    all: all.count || 0,
  }
}

/**
 * Loads every doubt the signed-in user is allowed to see in this institute.
 * Row level security already narrows this down to the current user's scope,
 * so a teacher only ever receives doubts for their own assignments.
 */
export async function fetchDoubts(tenantId: string): Promise<DoubtRow[]> {
  const { data, error } = await supabase
    .from('doubts')
    .select(
      'id, tenant_id, lesson_id, course_id, batch_id, asked_by, body, image_url, attachment_url, ai_answer, status, assigned_teacher_id, resolved, created_at, updated_at, resolved_at',
    )
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })
    .limit(2000)

  if (error) throw error
  const doubts = (data || []) as Doubt[]

  if (!doubts.length) return []

  const studentIds = Array.from(new Set(doubts.map(d => d.asked_by)))
  const teacherIds = Array.from(new Set(doubts.map(d => d.assigned_teacher_id).filter(Boolean))) as string[]
  const doubtIds = doubts.map(d => d.id)

  const [profilesRes, teachersRes, repliesRes, coursesRes, lessonsRes, batchesRes] = await Promise.all([
    studentIds.length
      ? supabase.from('profiles').select('id, full_name, email, avatar_url').in('id', studentIds)
      : Promise.resolve({ data: [] as any[] }),
    teacherIds.length
      ? supabase.from('profiles').select('id, full_name').in('id', teacherIds)
      : Promise.resolve({ data: [] as any[] }),
    supabase.from('doubt_replies').select('id, doubt_id, created_at').in('doubt_id', doubtIds),
    supabase.from('courses').select('id, title').eq('tenant_id', tenantId),
    supabase.from('lessons').select('id, title').eq('tenant_id', tenantId),
    supabase.from('batches').select('id, name').eq('tenant_id', tenantId),
  ])

  const nameOf = (id: string) => {
    const p = (profilesRes.data || []).find((x: any) => x.id === id)
    return p?.full_name || p?.email?.split('@')[0] || 'Student'
  }
  const avatarOf = (id: string) => {
    const p = (profilesRes.data || []).find((x: any) => x.id === id)
    return p?.avatar_url || null
  }
  const emailOf = (id: string) => {
    const p = (profilesRes.data || []).find((x: any) => x.id === id)
    return p?.email || null
  }
  const teacherNameOf = (id: string | null) => {
    if (!id) return null
    const p = (teachersRes.data || []).find((x: any) => x.id === id)
    return p?.full_name || null
  }
  const courseTitleOf = (id: string | null) =>
    id ? (coursesRes.data || []).find((x: any) => x.id === id)?.title || null : null
  const lessonTitleOf = (id: string | null) =>
    id ? (lessonsRes.data || []).find((x: any) => x.id === id)?.title || null : null
  const batchNameOf = (id: string | null) =>
    id ? (batchesRes.data || []).find((x: any) => x.id === id)?.name || null : null

  const replyCount = new Map<string, number>()
  const lastReplyAt = new Map<string, string>()
  ;(repliesRes.data || []).forEach((r: any) => {
    replyCount.set(r.doubt_id, (replyCount.get(r.doubt_id) || 0) + 1)
    const prev = lastReplyAt.get(r.doubt_id)
    if (!prev || r.created_at > prev) lastReplyAt.set(r.doubt_id, r.created_at)
  })

  return doubts.map(d => ({
    ...d,
    student_name: nameOf(d.asked_by),
    student_email: emailOf(d.asked_by),
    student_avatar: avatarOf(d.asked_by),
    course_title: courseTitleOf(d.course_id),
    lesson_title: lessonTitleOf(d.lesson_id),
    batch_name: batchNameOf(d.batch_id),
    teacher_name: teacherNameOf(d.assigned_teacher_id),
    reply_count: replyCount.get(d.id) || 0,
    last_reply_at: lastReplyAt.get(d.id) || null,
  }))
}

export async function fetchDoubtThread(doubtId: string) {
  const { data: doubt, error } = await supabase
    .from('doubts')
    .select(
      'id, tenant_id, lesson_id, course_id, batch_id, asked_by, body, image_url, attachment_url, ai_answer, status, assigned_teacher_id, resolved, created_at, updated_at, resolved_at',
    )
    .eq('id', doubtId)
    .maybeSingle()
  if (error) throw error
  if (!doubt) return null

  const { data: replies } = await supabase
    .from('doubt_replies')
    .select('id, tenant_id, doubt_id, author_id, author_role, author_name, body, attachment_url, is_internal_note, created_at')
    .eq('doubt_id', doubtId)
    .order('created_at', { ascending: true })

  const ids = Array.from(
    new Set([
      ...(replies || []).map((r: any) => r.author_id),
      (doubt as any).asked_by,
    ]),
  ) as string[]

  const { data: profiles } = ids.length
    ? await supabase.from('profiles').select('id, full_name, email, avatar_url').in('id', ids)
    : { data: [] as any[] }

  const profileOf = (id: string) => (profiles || []).find((p: any) => p.id === id)

  const [courseRes, lessonRes] = await Promise.all([
    (doubt as any).course_id
      ? supabase.from('courses').select('id, title').eq('id', (doubt as any).course_id).maybeSingle()
      : Promise.resolve({ data: null as any }),
    (doubt as any).lesson_id
      ? supabase.from('lessons').select('id, title').eq('id', (doubt as any).lesson_id).maybeSingle()
      : Promise.resolve({ data: null as any }),
  ])

  return {
    doubt: {
      ...(doubt as Doubt),
      course_title: (courseRes.data as any)?.title || null,
      lesson_title: (lessonRes.data as any)?.title || null,
    },
    replies: ((replies || []) as DoubtReply[]).map(r => ({
      ...r,
      author_name: r.author_name || profileOf(r.author_id)?.full_name || 'Member',
      author_avatar: profileOf(r.author_id)?.avatar_url || null,
    })) as (DoubtReply & { author_avatar: string | null })[],
    student: {
      id: (doubt as any).asked_by,
      name: profileOf((doubt as any).asked_by)?.full_name || 'Student',
      email: profileOf((doubt as any).asked_by)?.email || null,
      avatar_url: profileOf((doubt as any).asked_by)?.avatar_url || null,
    },
  }
}

export async function fetchInstituteTeachers(tenantId: string) {
  const { data } = await supabase
    .from('memberships')
    .select('user_id, role')
    .eq('tenant_id', tenantId)
    .eq('is_active', true)
    .in('role', ['teacher', 'instructor'])

  const ids = Array.from(new Set((data || []).map((m: any) => m.user_id))) as string[]
  if (!ids.length) return [] as { id: string; name: string }[]
  const { data: profiles } = await supabase.from('profiles').select('id, full_name, email').in('id', ids)
  return (profiles || []).map((p: any) => ({
    id: p.id,
    name: p.full_name || p.email?.split('@')[0] || 'Teacher',
  }))
}

/* ------------------------------------------------------------------ */
/* Writes                                                              */
/* ------------------------------------------------------------------ */

export async function createDoubt(input: {
  tenantId: string
  userId: string
  body: string
  courseId?: string | null
  lessonId?: string | null
  batchId?: string | null
}) {
  const { data, error } = await supabase
    .from('doubts')
    .insert({
      tenant_id: input.tenantId,
      asked_by: input.userId,
      body: input.body,
      course_id: input.courseId || null,
      lesson_id: input.lessonId || null,
      batch_id: input.batchId || null,
      status: 'open',
    })
    .select('id')
    .maybeSingle()
  if (error) throw error
  return data?.id as string
}

export async function createReply(input: {
  tenantId: string
  doubtId: string
  authorId: string
  body: string
  isInternalNote?: boolean
  attachmentUrl?: string | null
}) {
  const { error } = await supabase.from('doubt_replies').insert({
    tenant_id: input.tenantId,
    doubt_id: input.doubtId,
    author_id: input.authorId,
    body: input.body,
    is_internal_note: !!input.isInternalNote,
    attachment_url: input.attachmentUrl || null,
  })
  if (error) throw error
}

export async function updateDoubtStatus(doubtId: string, status: DoubtStatus) {
  const { error } = await supabase
    .from('doubts')
    .update({ status })
    .eq('id', doubtId)
  if (error) throw error
}

export async function assignDoubt(doubtId: string, teacherId: string | null) {
  const { error } = await supabase
    .from('doubts')
    .update({ assigned_teacher_id: teacherId })
    .eq('id', doubtId)
  if (error) throw error
}

/* ------------------------------------------------------------------ */
/* Attachments                                                          */
/* ------------------------------------------------------------------ */

export async function uploadDoubtAttachment(file: File, tenantId: string, doubtId: string) {
  const check = isAllowedAttachment(file)
  if (!check.ok) throw new Error(check.reason)

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80)
  const path = `${tenantId}/${doubtId}/${Date.now()}-${safeName}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false })
  if (error) throw error
  return path
}

export async function signedAttachmentUrl(path: string | null | undefined) {
  if (!path) return null
  if (/^https?:\/\//i.test(path)) return path
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 60)
  return data?.signedUrl || null
}

/* ------------------------------------------------------------------ */
/* Notifications                                                        */
/* ------------------------------------------------------------------ */

export type DoubtEventType = 'new_doubt' | 'staff_reply' | 'student_reply' | 'resolved'

/** The event types that have an email counterpart. */
const DOUBT_EMAIL_TYPES: Partial<Record<DoubtEventType, 'new_doubt' | 'answered' | 'resolved'>> = {
  new_doubt: 'new_doubt',
  staff_reply: 'answered',
  resolved: 'resolved',
}

/**
 * Single entry point for doubt notifications. It creates an in-app
 * notification row through the `notify_doubt_event` database function and
 * then fires a background email request. Emails never block the UI.
 */
export async function notifyDoubtEvent(type: DoubtEventType, doubtId: string) {
  try {
    await supabase.rpc('notify_doubt_event', { p_type: type, p_doubt_id: doubtId })

    const emailType = DOUBT_EMAIL_TYPES[type]
    if (emailType) {
      // Fire and forget: never awaited, never allowed to break the flow.
      void fetch('/api/email/doubt-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: emailType, doubtId }),
      }).catch(() => {})
    }
  } catch {
    // notifications must never break the core flow
  }
}
