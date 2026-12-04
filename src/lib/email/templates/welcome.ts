import { escapeHtml, layout, textLayout, type Institute, type LayoutAction } from './layout'

export type WelcomeData = {
  institute: Institute
  learnerName?: string | null
  courseNames: string[]
  learnUrl: string
}

/** Welcome email sent right after a purchase (or an invite acceptance). */
export function welcomeTemplate(data: WelcomeData): { subject: string; html: string; text: string } {
  const { institute, learnerName, courseNames, learnUrl } = data
  const who = (learnerName || '').trim()
  const subject = `Welcome to ${institute.name}${who ? `, ${who}` : ''}`
  const action: LayoutAction = { label: 'Start learning', url: learnUrl }

  const courseList = courseNames.length
    ? `<p style="margin:0 0 8px 0;font-size:15px;color:#141821;font-weight:600;">You now have access to:</p>
       <ul style="margin:0 0 16px 0;padding-left:20px;font-size:15px;line-height:1.7;color:#141821;">
         ${courseNames.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
       </ul>`
    : `<p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#141821;">Your learning space is ready. Browse the catalogue to find your next course.</p>`

  const html = layout({
    institute,
    title: subject,
    preheader: 'Your courses are ready — start learning.',
    bodyHtml: `
      <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#141821;">
        ${who ? `Hi ${escapeHtml(who)},` : 'Hi,'} welcome to ${escapeHtml(institute.name)}.
      </p>
      ${courseList}
      <p style="margin:0;font-size:15px;line-height:1.6;color:#141821;">
        If you have any questions, just reply to this email — we are happy to help.
      </p>`,
    action,
  })

  const text = textLayout({
    institute,
    title: subject,
    body: [
      who ? `Hi ${who},` : 'Hi,',
      `Welcome to ${institute.name}.`,
      courseNames.length ? 'You now have access to:' : '',
      ...courseNames.map((c) => `- ${c}`),
      'If you have any questions, just reply to this email — we are happy to help.',
    ]
      .filter(Boolean)
      .join('\n'),
    action,
  })

  return { subject, html, text }
}
