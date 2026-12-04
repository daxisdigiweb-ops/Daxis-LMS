import { escapeHtml, layout, textLayout, type Institute, type LayoutAction } from './layout'

export type ClassReminderData = {
  institute: Institute
  recipientName?: string | null
  /** e.g. "Monday, 3 March" */
  dateLabel: string
  classes: { title: string; timeLabel: string; joinUrl?: string | null; courseTitle?: string | null }[]
  /** Where the recipient should go to see their full schedule. */
  scheduleUrl?: string | null
}

/** "Your classes today" reminder. */
export function classReminderTemplate(data: ClassReminderData): { subject: string; html: string; text: string } {
  const { institute, recipientName, dateLabel, classes } = data
  const who = (recipientName || '').trim()
  const subject = `Your classes today — ${dateLabel}`

  const firstJoin = classes.find((c) => c.joinUrl)?.joinUrl
  const action: LayoutAction | null = firstJoin
    ? { label: 'Join your class', url: firstJoin }
    : data.scheduleUrl
      ? { label: 'View my schedule', url: data.scheduleUrl }
      : null

  const items = classes
    .map(
      (c) => `<tr>
        <td style="padding:12px 0;border-bottom:1px solid #E6E9EF;">
          <div style="font-size:15px;font-weight:600;color:#141821;">${escapeHtml(c.title)}</div>
          <div style="font-size:13px;color:#667085;margin-top:2px;">${escapeHtml(c.timeLabel)}${
            c.courseTitle ? ` · ${escapeHtml(c.courseTitle)}` : ''
          }</div>
        </td>
        <td style="padding:12px 0;border-bottom:1px solid #E6E9EF;text-align:right;white-space:nowrap;">
          ${
            c.joinUrl
              ? `<a href="${escapeHtml(c.joinUrl)}" style="display:inline-block;background:#F1F3F7;color:#141821;text-decoration:none;font-size:13px;font-weight:600;padding:8px 14px;border-radius:8px;">Join</a>`
              : ''
          }
        </td>
      </tr>`,
    )
    .join('')

  const html = layout({
    institute,
    title: 'Your classes today',
    preheader: `${classes.length} class${classes.length === 1 ? '' : 'es'} on ${dateLabel}`,
    bodyHtml: `
      <p style="margin:0 0 6px 0;font-size:15px;line-height:1.6;color:#141821;">
        ${who ? `Hi ${escapeHtml(who)},` : 'Hi,'} here is your schedule for ${escapeHtml(dateLabel)}.
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 16px 0;">${items}</table>
      <p style="margin:0;font-size:15px;line-height:1.6;color:#141821;">
        Join a little early so your camera and mic are ready.
      </p>`,
    action,
  })

  const text = textLayout({
    institute,
    title: 'Your classes today',
    body: [
      who ? `Hi ${who},` : 'Hi,',
      `Here is your schedule for ${dateLabel}.`,
      ...classes.map(
        (c) => `- ${c.title} — ${c.timeLabel}${c.courseTitle ? ` (${c.courseTitle})` : ''}${c.joinUrl ? ` — ${c.joinUrl}` : ''}`,
      ),
      'Join a little early so your camera and mic are ready.',
    ].join('\n'),
    action,
  })

  return { subject, html, text }
}
