export type DoubtStatus = 'open' | 'answered' | 'resolved'

export type Doubt = {
  id: string
  tenant_id: string
  lesson_id: string | null
  course_id: string | null
  batch_id: string | null
  asked_by: string
  body: string
  image_url: string | null
  attachment_url: string | null
  ai_answer: string | null
  status: DoubtStatus
  assigned_teacher_id: string | null
  resolved: boolean
  created_at: string
  updated_at: string
  resolved_at: string | null
  course_title?: string | null
  lesson_title?: string | null
}

export type DoubtReply = {
  id: string
  tenant_id: string
  doubt_id: string
  author_id: string
  author_role: string | null
  author_name: string | null
  body: string
  attachment_url: string | null
  is_internal_note: boolean
  created_at: string
}

export type DoubtRow = Doubt & {
  student_name: string
  student_email: string | null
  student_avatar: string | null
  course_title: string | null
  lesson_title: string | null
  batch_name: string | null
  teacher_name: string | null
  reply_count: number
  last_reply_at: string | null
}

export const DOUBT_STATUSES: DoubtStatus[] = ['open', 'answered', 'resolved']

export const STATUS_LABEL: Record<DoubtStatus, string> = {
  open: 'Open',
  answered: 'Answered',
  resolved: 'Resolved',
}

export const STATUS_CLASS: Record<DoubtStatus, string> = {
  open: 'bg-[var(--warning-soft)] text-[var(--warning)] border-[color-mix(in_srgb,var(--warning)_28%,transparent)]',
  answered: 'bg-[var(--info-soft)] text-[var(--info)] border-[color-mix(in_srgb,var(--info)_28%,transparent)]',
  resolved: 'bg-[var(--success-soft)] text-[var(--success)] border-[color-mix(in_srgb,var(--success)_28%,transparent)]',
}

export const PAGE_SIZE = 25

export type DoubtFilters = {
  status: DoubtStatus | 'all'
  courseId: string
  batchId: string
  assignedTeacherId: string
  from: string
  to: string
  query: string
}
