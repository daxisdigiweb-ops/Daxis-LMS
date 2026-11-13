import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getSupabaseServerClient } from '@/lib/supabase/server'
import PlayerClient from './player-client'

type CourseRow = { id: string; tenant_id: string; title: string; subtitle: string | null }
type SectionRow = { id: string; title?: string | null }
type LessonRow = {
  id: string
  section_id: string | null
  title: string
  kind: string | null
  video_asset_id: string | null
  file_url: string | null
  body: string | null
  duration_sec: number | null
  position: number | null
}

export default async function CoursePlayerPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params
  const sb = await getSupabaseServerClient()
  const { data: { user } } = await sb.auth.getUser()
  if (!user) redirect('/auth/sign-in?as=student')

  const [{ data: enrollment }, { data: course }] = await Promise.all([
    sb.from('enrollments')
      .select('id')
      .eq('user_id', user.id)
      .eq('course_id', courseId)
      .eq('status', 'active')
      .maybeSingle(),
    sb.from('courses')
      .select('id, tenant_id, title, subtitle')
      .eq('id', courseId)
      .maybeSingle(),
  ])

  if (!enrollment) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--foreground)] grid place-items-center p-6">
        <div className="card p-10 text-center max-w-md w-full">
          <h1 className="text-xl font-semibold">You&apos;re not enrolled in this course</h1>
          <p className="text-sm text-[var(--muted)] mt-2">
            {course?.title ? `Enroll in \u201C${course.title}\u201D to unlock its lessons.` : 'Enroll in this course to unlock its lessons.'}
          </p>
          <Link href="/learn" className="inline-flex items-center justify-center mt-6 px-5 h-11 rounded-[12px] bg-[var(--brand)] text-white text-sm font-medium">
            Back to My courses
          </Link>
        </div>
      </div>
    )
  }

  if (!course) notFound()

  const [{ data: sections }, lessonsRes] = await Promise.all([
    sb.from('course_sections').select('*').eq('course_id', courseId).order('position'),
    sb.from('lessons')
      .select('id, section_id, title, kind, video_asset_id, file_url, body, duration_sec, position')
      .eq('course_id', courseId)
      .eq('status', 'published')
      .order('position'),
  ])

  const lessonList = (lessonsRes.data || []) as LessonRow[]
  const lessonIds = lessonList.map(l => l.id)
  let completedIds: string[] = []
  if (lessonIds.length) {
    const { data: progress } = await sb
      .from('lesson_progress')
      .select('lesson_id')
      .eq('user_id', user.id)
      .in('lesson_id', lessonIds)
      .not('completed_at', 'is', null)
    completedIds = (progress || []).map(p => p.lesson_id as string)
  }

  const notice = lessonsRes.error
    ? `Lesson content couldn\u2019t be loaded: ${lessonsRes.error.message}. The enrollment access policy may not be deployed yet.`
    : lessonList.length === 0
      ? 'No published lessons are visible for this course yet. The enrollment access policy may not be deployed yet.'
      : null

  return (
    <PlayerClient
      course={course as CourseRow}
      sections={(sections || []) as SectionRow[]}
      lessons={lessonList}
      completedIds={completedIds}
      userId={user.id}
      notice={notice}
    />
  )
}
