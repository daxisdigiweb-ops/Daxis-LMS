import { escapeHtml, layout, textLayout, type Institute, type LayoutAction } from './layout'

export type PaymentReceiptData = {
  institute: Institute
  orderId: string
  courseNames: string[]
  amount: string
  currency: string
  paidAt: string
  receiptUrl?: string | null
}

/** Payment receipt for a completed order. */
export function paymentReceiptTemplate(data: PaymentReceiptData): { subject: string; html: string; text: string } {
  const { institute, orderId, courseNames, amount, currency, paidAt } = data
  const subject = `Your receipt from ${institute.name} — ${amount} ${currency}`
  const action: LayoutAction | null = data.receiptUrl ? { label: 'View order', url: data.receiptUrl } : null

  const html = layout({
    institute,
    title: 'Payment received',
    preheader: `Receipt for order ${orderId}`,
    bodyHtml: `
      <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#141821;">
        Thank you for your payment. Here is your receipt.
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px 0;">
        <tr>
          <td style="padding:10px 0;font-size:14px;color:#667085;border-bottom:1px solid #E6E9EF;">Order ID</td>
          <td style="padding:10px 0;font-size:14px;font-weight:600;text-align:right;color:#141821;border-bottom:1px solid #E6E9EF;">${escapeHtml(
            orderId,
          )}</td>
        </tr>
        <tr>
          <td style="padding:10px 0;font-size:14px;color:#667085;border-bottom:1px solid #E6E9EF;">Courses</td>
          <td style="padding:10px 0;font-size:14px;font-weight:600;text-align:right;color:#141821;border-bottom:1px solid #E6E9EF;">${escapeHtml(
            courseNames.length ? courseNames.join(', ') : '—',
          )}</td>
        </tr>
        <tr>
          <td style="padding:10px 0;font-size:14px;color:#667085;border-bottom:1px solid #E6E9EF;">Amount paid</td>
          <td style="padding:10px 0;font-size:14px;font-weight:600;text-align:right;color:#141821;border-bottom:1px solid #E6E9EF;">${escapeHtml(
            `${amount} ${currency}`,
          )}</td>
        </tr>
        <tr>
          <td style="padding:10px 0;font-size:14px;color:#667085;">Date</td>
          <td style="padding:10px 0;font-size:14px;font-weight:600;text-align:right;color:#141821;">${escapeHtml(paidAt)}</td>
        </tr>
      </table>
      <p style="margin:0;font-size:15px;line-height:1.6;color:#141821;">
        Your courses are already unlocked. Reply to this email if anything looks wrong with the amount.
      </p>`,
    action,
  })

  const text = textLayout({
    institute,
    title: 'Payment received',
    body: [
      'Thank you for your payment. Here is your receipt.',
      `Order ID: ${orderId}`,
      `Courses: ${courseNames.length ? courseNames.join(', ') : '—'}`,
      `Amount paid: ${amount} ${currency}`,
      `Date: ${paidAt}`,
      'Your courses are already unlocked.',
    ].join('\n'),
    action,
  })

  return { subject, html, text }
}
