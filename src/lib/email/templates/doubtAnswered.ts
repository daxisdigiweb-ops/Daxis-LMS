import { escapeHtml, layout, textLayout, type Institute, type LayoutAction } from './layout'

export type DoubtAnsweredData = {
  institute: Institute
  studentName?: string | null
  doubtExcerpt: string
  answerExcerpt: string
  answeredBy?: string | null
  courseTitle?: string | null
  threadUrl: string
}

/**
 * Sent to a student when their doubt is marked as resolved.
 * Shares the shell of the "answered" email but with resolved wording.
 */
export function doubtResolvedTemplate(data: DoubtAnsweredData): { subject: string; html: string; text: string } {
  const { institute, studentName, doubtExcerpt, courseTitle } = data
  const who = (studentName || '').trim()
  const subject = `Your doubt has been resolved${courseTitle ? ` — ${courseTitle}` : ''}`
  const action: LayoutAction = { label: 'Open the thread', url: data.threadUrl }

  const html = layout({
    institute,
    title: 'Your doubt has been resolved',
    preheader: 'Your question was marked as resolved.',
    bodyHtml: `
      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#141821;">
        ${who ? `Hi ${escapeHtml(who)},` : 'Hi,'} your question has been marked as resolved.
      </p>
      <div style="margin:0 0 14px 0;padding:14px 16px;background:#F7F8FB;border:1px solid #E6E9EF;border-radius:12px;">
        <div style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#667085;margin-bottom:6px;">Your question</div>
        <div style="font-size:14px;line-height:1.6;color:#141821;">${escapeHtml(doubtExcerpt)}</div>
      </div>
      <p style="margin:0;font-size:15px;line-height:1.6;color:#141821;">
        If you still need help, reopen the thread and we will get back to you.
      </p>`,
    action,
  })

  const text = textLayout({
    institute,
    title: 'Your doubt has been resolved',
    body: [
      who ? `Hi ${who},` : 'Hi,',
      'Your question has been marked as resolved.',
      '',
      'Your question:',
      doubtExcerpt,
      '',
      'If you still need help, reopen the thread and we will get back to you.',
    ].join('\n'),
    action,
  })

  return { subject, html, text }
}

/** Sent to a student when staff answer their doubt. */
export function doubtAnsweredTemplate(data: DoubtAnsweredData): { subject: string; html: string; text: string } {
  const { institute, studentName, doubtExcerpt, answerExcerpt, answeredBy, courseTitle } = data
  const who = (studentName || '').trim()
  const subject = `Your doubt has an answer${courseTitle ? ` — ${courseTitle}` : ''}`
  const action: LayoutAction = { label: 'Open the thread', url: data.threadUrl }

  const html = layout({
    institute,
    title: 'Your doubt has an answer',
    preheader: answeredBy ? `${answeredBy} replied to your doubt.` : 'A teacher replied to your doubt.',
    bodyHtml: `
      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#141821;">
        ${who ? `Hi ${escapeHtml(who)},` : 'Hi,'} your question has been answered${answeredBy ? ` by ${escapeHtml(answeredBy)}` : ''}.
      </p>
      <div style="margin:0 0 14px 0;padding:14px 16px;background:#F7F8FB;border:1px solid #E6E9EF;border-radius:12px;">
        <div style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#667085;margin-bottom:6px;">Your question</div>
        <div style="font-size:14px;line-height:1.6;color:#141821;">${escapeHtml(doubtExcerpt)}</div>
      </div>
      <div style="margin:0 0 14px 0;padding:14px 16px;background:#F7F8FB;border:1px solid #E6E9EF;border-radius:12px;">
        <div style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#667085;margin-bottom:6px;">Answer</div>
        <div style="font-size:14px;line-height:1.6;color:#141821;">${escapeHtml(answerExcerpt)}</div>
      </div>
      <p style="margin:0;font-size:15px;line-height:1.6;color:#141821;">
        Reply in the thread if you need more help.
      </p>`,
    action,
  })

  const text = textLayout({
    institute,
    title: 'Your doubt has an answer',
    body: [
      who ? `Hi ${who},` : 'Hi,',
      `Your question has been answered${answeredBy ? ` by ${answeredBy}` : ''}.`,
      '',
      'Your question:',
      doubtExcerpt,
      '',
      'Answer:',
      answerExcerpt,
      '',
      'Reply in the thread if you need more help.',
    ].join('\n'),
    action,
  })

  return { subject, html, text }
}
