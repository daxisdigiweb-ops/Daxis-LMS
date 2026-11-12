'use client'

import { LegalPage, COMPANY } from '@/components/LegalPage'

export default function RefundPage() {
  return (
    <LegalPage title="Refund & Cancellation Policy" updated="12 November 2026">
      <p>This policy explains cancellations and refunds for subscriptions to the D-Axis LMS platform operated by {COMPANY.name}.</p>

      <h2>1. Scope</h2>
      <p>This policy applies to subscription fees charged by D-Axis to Institutes for use of the Platform. Purchases of courses made by Learners from an Institute are collected by that Institute and are governed by the Institute&apos;s own refund policy; D-Axis is not a party to those transactions.</p>

      <h2>2. Cancellation</h2>
      <p>You may cancel your subscription at any time from your account or by writing to us. On cancellation, your plan remains active until the end of the current billing period, after which it will not renew.</p>

      <h2>3. Refund Eligibility</h2>
      <p>If you are not satisfied with a newly purchased subscription, you may request a refund within <strong>7 days</strong> of the initial payment, provided the Platform has not been substantially used. Renewal payments and partially used billing periods are generally non-refundable.</p>

      <h2>4. Non-Refundable Items</h2>
      <ul>
        <li>Billing periods that have already been used.</li>
        <li>Consumable add-ons that have been used, such as SMS, email or AI credits.</li>
        <li>Fees for custom setup or professional services already delivered.</li>
      </ul>

      <h2>5. How Refunds Are Processed</h2>
      <p>Approved refunds are issued to the original payment method through our payment gateway, typically within <strong>5–7 business days</strong> of approval. The time for the amount to reflect in your account depends on your bank or card issuer.</p>

      <h2>6. How to Request a Refund</h2>
      <p>Email <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> with your registered account details and reason for the request, or call {COMPANY.phone}. We aim to respond within 3 business days.</p>
    </LegalPage>
  )
}
