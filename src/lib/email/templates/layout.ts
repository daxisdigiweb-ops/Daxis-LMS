/**
 * Shared HTML/text layout for every institute-branded email.
 *
 * Rules for institute emails:
 *  - Light, clean, premium. No D-Axis logo: the institute logo and the
 *    institute name are the only branding shown.
 *  - Every piece of user supplied content is escaped.
 */

export type Institute = {
  name: string
  logoUrl?: string | null
  primary?: string | null
  accent?: string | null
  contactEmail?: string | null
}

const BRAND_FALLBACK = '#D93C3C'
const ACCENT_FALLBACK = '#1A1F2E'
const TEXT = '#141821'
const MUTED = '#667085'
const BORDER = '#E6E9EF'
const SURFACE = '#FFFFFF'
const BG = '#F7F8FB'

/** Escape any user / database supplied content for safe HTML output. */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Plain-text friendly version of user content (no markup). */
export function plain(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value)
}

function brandColor(institute: Institute) {
  const c = (institute.primary || '').trim()
  return /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : BRAND_FALLBACK
}

function accentColor(institute: Institute) {
  const c = (institute.accent || '').trim()
  return /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : ACCENT_FALLBACK
}

export type LayoutAction = {
  label: string
  url: string
}

export type LayoutOptions = {
  institute: Institute
  title: string
  preheader?: string
  bodyHtml: string
  action?: LayoutAction | null
  footerNote?: string | null
}

/** Wrap content in the shared email shell. */
export function layout(opts: LayoutOptions): string {
  const { institute, title, preheader, bodyHtml, action, footerNote } = opts
  const brand = brandColor(institute)
  const accent = accentColor(institute)

  const logo = institute.logoUrl
    ? `<img src="${escapeHtml(institute.logoUrl)}" alt="${escapeHtml(institute.name)}" style="height:40px;max-height:40px;width:auto;border-radius:8px;display:block;" />`
    : `<div style="height:40px;width:40px;border-radius:10px;background:${brand};color:#fff;font-weight:700;font-size:18px;line-height:40px;text-align:center;">${escapeHtml(
        (institute.name || 'I').slice(0, 1).toUpperCase(),
      )}</div>`

  const button = action
    ? `<tr><td style="padding:8px 32px 28px 32px;">
         <a href="${escapeHtml(action.url)}" style="display:inline-block;background:${brand};color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 22px;border-radius:10px;">${escapeHtml(
           action.label,
         )}</a>
       </td></tr>`
    : ''

  const pre = preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>`
    : ''

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
${pre}
</head>
<body style="margin:0;padding:0;background:${BG};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${TEXT};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BG};padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${SURFACE};border:1px solid ${BORDER};border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid ${BORDER};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="vertical-align:middle;">${logo}</td>
                  <td style="vertical-align:middle;text-align:right;font-size:14px;font-weight:600;color:${TEXT};">${escapeHtml(institute.name)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr><td style="padding:28px 32px 8px 32px;">
            <h1 style="margin:0 0 10px 0;font-size:20px;line-height:1.35;font-weight:700;color:${TEXT};">${escapeHtml(title)}</h1>
          </td></tr>
          <tr><td style="padding:0 32px 8px 32px;font-size:15px;line-height:1.6;color:${TEXT};">${bodyHtml}</td></tr>
          ${button}
          <tr><td style="padding:20px 32px 28px 32px;border-top:1px solid ${BORDER};">
            <p style="margin:0;font-size:12px;line-height:1.6;color:${MUTED};">
              Sent by ${escapeHtml(institute.name)} via <a href="https://daxislms.com" style="color:${MUTED};">daxislms.com</a>.
              ${footerNote ? `<br />${escapeHtml(footerNote)}` : ''}
            </p>
          </td></tr>
        </table>
        <p style="margin:16px 0 0 0;font-size:11px;color:${MUTED};text-align:center;">This email was sent to you because you are part of ${escapeHtml(
          institute.name,
        )}.</p>
      </td>
    </tr>
  </table>
</body>
</html>`
}

/** Simple text shell used for the plain-text alternative. */
export function textLayout(opts: {
  institute: Institute
  title: string
  body: string
  action?: LayoutAction | null
  footerNote?: string | null
}): string {
  const { institute, title, body, action, footerNote } = opts
  const parts: string[] = []
  parts.push(institute.name)
  parts.push('')
  parts.push(title)
  parts.push('')
  parts.push(body.trim())
  if (action) {
    parts.push('')
    parts.push(`${action.label}: ${action.url}`)
  }
  parts.push('')
  parts.push(`Sent by ${institute.name} via daxislms.com.`)
  if (footerNote) parts.push(footerNote)
  return parts.join('\n')
}

/** A simple bordered key/value row used by the receipt template. */
export function detailRow(label: string, value: string): string {
  return `<tr>
      <td style="padding:10px 0;font-size:14px;color:${MUTED};border-bottom:1px solid ${BORDER};">${escapeHtml(label)}</td>
      <td style="padding:10px 0;font-size:14px;font-weight:600;text-align:right;color:${TEXT};border-bottom:1px solid ${BORDER};">${escapeHtml(
        value,
      )}</td>
    </tr>`
}

export function detailTable(rows: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 4px 0;">${rows}</table>`
}
