'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  Paperclip,
  Send,
  StickyNote,
  CheckCircle2,
  RotateCcw,
  UserPlus,
  Loader2,
  X,
  FileText,
  ImageIcon,
} from 'lucide-react'
import { useAuth } from '@/lib/auth/AuthProvider'
import { useTenant } from '@/lib/tenant/TenantContext'
import {
  assignDoubt,
  createReply,
  fetchDoubtThread,
  fetchInstituteTeachers,
  isAllowedAttachment,
  notifyDoubtEvent,
  signedAttachmentUrl,
  updateDoubtStatus,
  uploadDoubtAttachment,
} from '@/lib/doubts/data'
import { STATUS_CLASS, STATUS_LABEL, type Doubt, type DoubtReply } from '@/lib/doubts/types'
import { RichText } from './RichText'

const inputCls =
  'w-full border border-[var(--border)] rounded-[12px] px-3 py-2.5 bg-[var(--bg)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30 text-sm'

function timeAgo(d: string) {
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

function formatDateTime(d: string) {
  return new Date(d).toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function roleLabel(role: string | null | undefined, isStaff: boolean) {
  if (!role) return isStaff ? 'Staff' : 'Student'
  const map: Record<string, string> = {
    owner: 'Owner',
    admin: 'Admin',
    staff: 'Staff',
    teacher: 'Teacher',
    instructor: 'Instructor',
    student: 'Student',
    parent: 'Parent',
    org_manager: 'Manager',
  }
  return map[role] || role
}

function AttachmentPreview({ path, label }: { path: string | null; label?: string }) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!path) {
      setUrl(null)
      return
    }
    signedAttachmentUrl(path).then(u => {
      if (!cancelled) setUrl(u)
    })
    return () => {
      cancelled = true
    }
  }, [path])

  if (!path) return null

  const isPdf = /\.pdf($|\?)/i.test(path)

  if (isPdf) {
    return (
      <a
        href={url || '#'}
        target="_blank"
        rel="noopener noreferrer"
        onClick={e => {
          if (!url) e.preventDefault()
        }}
        className="inline-flex items-center gap-2 text-xs font-medium px-3 py-2 rounded-[10px] border border-[var(--border)] hover:bg-[var(--surface-2)] transition"
      >
        <FileText className="w-4 h-4 text-[var(--danger)]" />
        {label || 'Attachment (PDF)'}
      </a>
    )
  }

  return (
    <a href={url || '#'} target="_blank" rel="noopener noreferrer" className="inline-block">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={label || 'Attachment'}
          className="max-h-[220px] rounded-[12px] border border-[var(--border)] object-cover"
        />
      ) : (
        <span className="inline-flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <ImageIcon className="w-4 h-4" /> Loading attachment…
        </span>
      )}
    </a>
  )
}

export function DoubtThread({
  doubtId,
  scope,
  isStaff,
  canAssign,
}: {
  doubtId: string
  scope: 'admin' | 'teacher' | 'student'
  isStaff: boolean
  canAssign: boolean
}) {
  const { user } = useAuth()
  const { currentTenant } = useTenant()
  const tenantId = currentTenant?.id

  const [doubt, setDoubt] = useState<Doubt | null>(null)
  const [replies, setReplies] = useState<(DoubtReply & { author_avatar: string | null })[]>([])
  const [student, setStudent] = useState<{
    id: string
    name: string
    email: string | null
    avatar_url: string | null
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  const [body, setBody] = useState('')
  const [internal, setInternal] = useState(false)
  const [sending, setSending] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [teachers, setTeachers] = useState<{ id: string; name: string }[]>([])
  const [assignOpen, setAssignOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    if (!doubtId) return
    setLoading(true)
    try {
      const thread = await fetchDoubtThread(doubtId)
      if (!thread) {
        setNotFound(true)
        setDoubt(null)
        setReplies([])
      } else {
        setDoubt(thread.doubt)
        setReplies(thread.replies)
        setStudent(thread.student)
        setNotFound(false)
      }
    } catch {
      setNotFound(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doubtId, tenantId])

  useEffect(() => {
    if (!tenantId || scope === 'student') return
    fetchInstituteTeachers(tenantId).then(setTeachers)
  }, [tenantId, scope])

  const visibleReplies = useMemo(
    () => (isStaff ? replies : replies.filter(r => !r.is_internal_note)),
    [replies, isStaff],
  )

  const send = async () => {
    if (!user || !tenantId || !doubt) return
    if (!body.trim() && !file) {
      toast.error('Write a reply or attach a file.')
      return
    }
    setSending(true)
    try {
      let attachmentUrl: string | null = null
      if (file) {
        setUploading(true)
        attachmentUrl = await uploadDoubtAttachment(file, tenantId, doubt.id)
        setUploading(false)
      }

      await createReply({
        tenantId,
        doubtId: doubt.id,
        authorId: user.id,
        body: body.trim() || '(attachment)',
        isInternalNote: internal,
        attachmentUrl,
      })

      setBody('')
      setFile(null)
      setInternal(false)
      await load()
      toast.success(internal ? 'Internal note added' : 'Reply sent')
      if (!internal) {
        await notifyDoubtEvent(isStaff ? 'staff_reply' : 'student_reply', doubt.id)
      }
    } catch (e: any) {
      toast.error(e?.message || 'Could not send reply')
    } finally {
      setUploading(false)
      setSending(false)
    }
  }

  const markResolved = async () => {
    if (!doubt) return
    setBusy(true)
    try {
      await updateDoubtStatus(doubt.id, 'resolved')
      await load()
      toast.success('Doubt marked as resolved')
      await notifyDoubtEvent('resolved', doubt.id)
    } catch (e: any) {
      toast.error(e?.message || 'Could not update')
    } finally {
      setBusy(false)
    }
  }

  const reopen = async () => {
    if (!doubt) return
    setBusy(true)
    try {
      await updateDoubtStatus(doubt.id, 'open')
      await load()
      toast.success('Doubt reopened')
    } catch (e: any) {
      toast.error(e?.message || 'Could not update')
    } finally {
      setBusy(false)
    }
  }

  const doAssign = async (teacherId: string | null) => {
    if (!doubt) return
    setBusy(true)
    try {
      await assignDoubt(doubt.id, teacherId)
      setAssignOpen(false)
      await load()
      toast.success(teacherId ? 'Doubt assigned' : 'Assignment cleared')
    } catch (e: any) {
      toast.error(e?.message || 'Could not assign')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-40 rounded-[16px]" />
        <div className="skeleton h-64 rounded-[16px]" />
      </div>
    )
  }

  if (notFound || !doubt) {
    return (
      <div className="card p-12 text-center">
        <h2 className="font-semibold mb-1">Doubt not found</h2>
        <p className="text-sm text-[var(--muted-foreground)]">
          It may have been removed, or it belongs to a course you are not assigned to.
        </p>
      </div>
    )
  }

  const assignedName = teachers.find(t => t.id === doubt.assigned_teacher_id)?.name || null

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0">
        {/* Question */}
        <div className="card p-5">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold">{student?.name || 'Student'}</span>
                <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 border ${STATUS_CLASS[doubt.status]}`}>
                  {STATUS_LABEL[doubt.status]}
                </span>
              </div>
              <div className="text-xs text-[var(--muted-foreground)] mt-1">
                Asked {formatDateTime(doubt.created_at)} · {timeAgo(doubt.created_at)}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-none">
              {isStaff && (doubt.status === 'resolved' ? (
                <button
                  onClick={reopen}
                  disabled={busy}
                  className="inline-flex items-center gap-2 h-9 px-3 rounded-[12px] border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-2)] transition disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reopen
                </button>
              ) : (
                <button
                  onClick={markResolved}
                  disabled={busy}
                  className="inline-flex items-center gap-2 h-9 px-3 rounded-[12px] bg-[var(--success)] text-white text-xs font-medium hover:opacity-90 transition disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Mark resolved
                </button>
              ))}
              {canAssign && (
                <div className="relative">
                  <button
                    onClick={() => setAssignOpen(v => !v)}
                    disabled={busy}
                    className="inline-flex items-center gap-2 h-9 px-3 rounded-[12px] border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-2)] transition disabled:opacity-50"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    {assignedName ? 'Reassign' : 'Assign'}
                  </button>
                  {assignOpen && (
                    <div className="absolute right-0 mt-2 w-60 max-h-64 overflow-y-auto card p-1.5 z-20">
                      <button
                        onClick={() => doAssign(null)}
                        className="w-full text-left text-xs px-2.5 py-2 rounded-[8px] hover:bg-[var(--surface-2)] transition"
                      >
                        Unassigned
                      </button>
                      {teachers.map(t => (
                        <button
                          key={t.id}
                          onClick={() => doAssign(t.id)}
                          className={`w-full text-left text-xs px-2.5 py-2 rounded-[8px] hover:bg-[var(--surface-2)] transition ${
                            t.id === doubt.assigned_teacher_id ? 'text-[var(--brand)] font-semibold' : ''
                          }`}
                        >
                          {t.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 text-sm leading-relaxed">
            <RichText text={doubt.body} />
          </div>

          {(doubt.attachment_url || doubt.image_url) && (
            <div className="mt-4">
              <AttachmentPreview path={doubt.attachment_url || doubt.image_url} label="Student attachment" />
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-[var(--border)] text-xs text-[var(--muted-foreground)] flex flex-wrap gap-x-4 gap-y-1">
            {doubt.course_title && <span>Course: {doubt.course_title}</span>}
            {doubt.lesson_title && <span>Lesson: {doubt.lesson_title}</span>}
            {assignedName && <span>Assigned to: {assignedName}</span>}
          </div>
        </div>

        {/* Thread */}
        <div className="card p-5 mt-4">
          <div className="font-semibold mb-4">
            Conversation{' '}
            <span className="text-xs font-normal text-[var(--muted-foreground)]">
              ({visibleReplies.length} {visibleReplies.length === 1 ? 'reply' : 'replies'})
            </span>
          </div>

          {visibleReplies.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] py-4 text-center">
              No replies yet. {isStaff ? 'Send the first answer below.' : 'Your institute will reply here.'}
            </p>
          ) : (
            <div className="space-y-3">
              {visibleReplies.map(r => {
                const staff = r.author_role !== 'student' && r.author_role !== 'parent'
                return (
                  <div
                    key={r.id}
                    className={`rounded-[14px] p-3.5 border ${
                      r.is_internal_note
                        ? 'bg-[var(--warning-soft)] border-[color-mix(in_srgb,var(--warning)_32%,transparent)]'
                        : staff
                          ? 'bg-[var(--surface-2)] border-[var(--border)]'
                          : 'bg-[var(--surface)] border-[var(--border)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <span className="text-xs font-semibold">{r.author_name}</span>
                      <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--muted-foreground)]">
                        {roleLabel(r.author_role, staff)}
                      </span>
                      {r.is_internal_note && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--warning)]">
                          <StickyNote className="w-3 h-3" /> Internal note
                        </span>
                      )}
                      <span className="text-[11px] text-[var(--muted-foreground)] ml-auto">
                        {timeAgo(r.created_at)}
                      </span>
                    </div>
                    <div className="text-sm leading-relaxed">
                      <RichText text={r.body} />
                    </div>
                    {r.attachment_url && (
                      <div className="mt-2.5">
                        <AttachmentPreview path={r.attachment_url} label="Attachment" />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* Composer — sticky on mobile so the reply box is always reachable */}
          <div className="sticky bottom-0 z-10 -mx-5 mt-5 px-5 pt-3 pb-4 bg-[var(--surface)] border-t border-[var(--border)] sm:static sm:mx-0 sm:px-0 sm:pb-0 sm:bg-transparent sm:border-t-0">
            {isStaff ? (
              <label className="inline-flex items-center gap-2 text-xs text-[var(--muted-foreground)] mb-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={internal}
                  onChange={e => setInternal(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[var(--warning)]"
                />
                Internal note (hidden from student)
              </label>
            ) : null}

            <textarea
              value={body}
              onChange={e => setBody(e.target.value)}
              rows={4}
              placeholder={isStaff ? 'Write your reply…' : 'Ask a follow-up question…'}
              className={`${inputCls} min-h-[96px] resize-y ${internal ? 'bg-[var(--warning-soft)]' : ''}`}
            />

            {file && (
              <div className="mt-2 inline-flex items-center gap-2 text-xs px-2.5 py-1.5 rounded-[10px] bg-[var(--surface-2)]">
                <Paperclip className="w-3.5 h-3.5" />
                <span className="max-w-[220px] truncate">{file.name}</span>
                <button onClick={() => setFile(null)} aria-label="Remove attachment">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="mt-3 flex items-center justify-between gap-3 flex-wrap">
              <label className="inline-flex items-center gap-2 text-xs text-[var(--muted-foreground)] cursor-pointer">
                <Paperclip className="w-4 h-4" />
                <span className="hover:text-[var(--foreground)] transition">Attach image or PDF</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={e => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    const check = isAllowedAttachment(f)
                    if (!check.ok) {
                      toast.error(check.reason)
                      e.target.value = ''
                      return
                    }
                    setFile(f)
                  }}
                />
              </label>
              <button
                onClick={send}
                disabled={sending || uploading}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium hover:opacity-90 transition disabled:opacity-60"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {uploading ? 'Uploading…' : 'Send reply'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Side panel */}
      <aside className="space-y-4">
        {scope !== 'student' && (
          <div className="card p-4">
            <div className="text-xs uppercase tracking-wide text-[var(--muted)] mb-3">Student</div>
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-full grid place-items-center text-white text-sm font-semibold flex-none"
                style={{ background: 'linear-gradient(135deg, var(--brand), var(--accent,#1A1F2E))' }}
              >
                {(student?.name || 'S').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{student?.name || 'Student'}</div>
                {student?.email && (
                  <div className="text-[11px] text-[var(--muted-foreground)] truncate">{student.email}</div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="card p-4">
          <div className="text-xs uppercase tracking-wide text-[var(--muted)] mb-3">Details</div>
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--muted-foreground)]">Status</dt>
              <dd className={`font-semibold rounded-full px-2 py-0.5 border ${STATUS_CLASS[doubt.status]}`}>
                {STATUS_LABEL[doubt.status]}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--muted-foreground)]">Replies</dt>
              <dd className="font-semibold">{visibleReplies.length}</dd>
            </div>
            {doubt.course_title && (
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--muted-foreground)]">Course</dt>
                <dd className="font-medium text-right truncate">{doubt.course_title}</dd>
              </div>
            )}
            {doubt.lesson_title && (
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--muted-foreground)]">Lesson</dt>
                <dd className="font-medium text-right truncate">{doubt.lesson_title}</dd>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--muted-foreground)]">Asked</dt>
              <dd className="font-medium text-right">{formatDateTime(doubt.created_at)}</dd>
            </div>
            {doubt.resolved_at && (
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--muted-foreground)]">Resolved</dt>
                <dd className="font-medium text-right">{formatDateTime(doubt.resolved_at)}</dd>
              </div>
            )}
          </dl>
        </div>

        <Link
          href={scope === 'admin' ? '/console/doubts' : scope === 'teacher' ? '/teach/doubts' : '/learn/doubt'}
          className="block text-center text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition"
        >
          ← Back to all doubts
        </Link>
      </aside>
    </div>
  )
}
