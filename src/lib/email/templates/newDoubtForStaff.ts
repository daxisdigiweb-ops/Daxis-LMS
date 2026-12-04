import { escapeHtml, layout, textLayout, type Institute, type LayoutAction } from './layout'

export type NewDoubtForStaffData = {
  institute: Institute
  staffName?: string | null
  studentName: string
  doubtExcerpt: string
  courseTitle?: string | null
  threadUrl: string
}

/** Sent to the assigned teacher (or institute admins) when a student raises a doubt. */
export function newDoubtForStaffTemplate(data: NewDoubtForStaffData): { subject: string; html: string; text: string } {
  const { institute, staffName, studentName, doubtExcerpt, courseTitle } = data
  const who = (staffName || '').trim()
  const subject = `New doubt from ${studentName}${courseTitle ? ` — ${courseTitle}` : ''}`
  const action: LayoutAction = { label: 'Answer this doubt', url: data.threadUrl }

  const html = layout({
    institute,
    title: 'A student needs help',
    preheader: `${studentName} raised a doubt.`,
    bodyHtml: `
      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#141821;">
        ${who ? `Hi ${escapeHtml(who)},` : 'Hi,'} ${escapeHtml(studentName)} raised a new doubt${
          courseTitle ? ` in ${escapeHtml(courseTitle)}` : ''
        }.
      </p>
      <div style="margin:0 0 14px 0;padding:14px 16px;background:#F7F8FB;border:1px solid #E6E9EF;border-radius:12px;">
        <div style="font-size:14px;line-height:1.6;color:#141821;">${escapeHtml(doubtExcerpt)}</div>
      </div>
      <p style="margin:0;font-size:15px;line-height:1.6;color:#141821;">
        Replying by email is not tracked — open the thread to answer.
      </p>`,
    action,
  })

  const text = textLayout({
    institute,
    title: 'A student needs help',
    body: [
      who ? `Hi ${who},` : 'Hi,',
      `${studentName} raised a new doubt${courseTitle ? ` in ${courseTitle}` : ''}.`,
      '',
      doubtExcerpt,
      '',
      'Replying by email is not tracked — open the thread to answer.',
    ].join('\n'),
    action,
  })

  return { subject, html, text }
}
