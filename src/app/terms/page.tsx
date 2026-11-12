'use client'

import { LegalPage, COMPANY } from '@/components/LegalPage'

export default function TermsPage() {
  return (
    <LegalPage title="Terms & Conditions" updated="12 November 2026">
      <p>These Terms &amp; Conditions (&quot;Terms&quot;) govern your access to and use of the D-Axis LMS platform, websites and related services (collectively, the &quot;Platform&quot;) operated by {COMPANY.name} (&quot;D-Axis&quot;, &quot;we&quot;, &quot;us&quot;). By accessing or using the Platform, you agree to be bound by these Terms. If you do not agree, please do not use the Platform.</p>

      <h2>1. Definitions</h2>
      <ul>
        <li><strong>Institute</strong> — a coaching institute, academy or educator that subscribes to the Platform to deliver courses.</li>
        <li><strong>Learner</strong> — a student or end user who accesses an Institute&apos;s content through the Platform.</li>
        <li><strong>Subscription</strong> — a paid plan under which an Institute uses the Platform.</li>
      </ul>

      <h2>2. The Service</h2>
      <p>D-Axis provides a white-label learning management system that enables Institutes to publish courses, manage learners, conduct tests and live classes, and sell their own content. D-Axis provides the software; the educational content is owned and controlled by each Institute.</p>

      <h2>3. Accounts &amp; Eligibility</h2>
      <p>You must provide accurate information when creating an account and are responsible for maintaining the confidentiality of your login credentials and for all activity under your account. You must be legally capable of entering into a binding contract to use the Platform.</p>

      <h2>4. Institute Responsibilities</h2>
      <p>Each Institute is solely responsible for its own content, pricing, learner communications, tax compliance, and for obtaining all rights and consents necessary for the content it uploads. Institutes must not use the Platform to distribute unlawful, infringing or harmful material.</p>

      <h2>5. Acceptable Use</h2>
      <p>You agree not to misuse the Platform, including attempting to gain unauthorised access, disrupting the service, reverse-engineering the software, or using it to violate any applicable law or third-party rights.</p>

      <h2>6. Intellectual Property</h2>
      <p>The Platform software, design and trademarks are owned by D-Axis. Content uploaded by an Institute remains the property of that Institute. You may not copy, resell or redistribute the Platform without our written permission.</p>

      <h2>7. Subscriptions, Fees &amp; Taxes</h2>
      <p>Institutes pay subscription fees as per the plan selected. Fees are exclusive of applicable taxes (including GST) unless stated otherwise. Fees are billed in advance and are governed by our <a href="/refund">Refund &amp; Cancellation Policy</a>.</p>

      <h2>8. Payments</h2>
      <p>Payments are processed through third-party payment gateways. We do not store your complete card or bank details on our servers. Course purchases made by Learners are collected by the respective Institute through its own payment arrangement; such transactions are between the Learner and the Institute, and the Institute&apos;s own terms and refund policy apply to them.</p>

      <h2>9. Third-Party Services</h2>
      <p>The Platform may integrate third-party services (for example payment gateways, video hosting, communication tools). Your use of those services may be subject to their own terms, and we are not responsible for their acts or omissions.</p>

      <h2>10. Disclaimers &amp; Limitation of Liability</h2>
      <p>The Platform is provided on an &quot;as is&quot; and &quot;as available&quot; basis. To the maximum extent permitted by law, D-Axis shall not be liable for any indirect, incidental or consequential damages, and our total liability shall not exceed the fees paid by you to us in the three months preceding the claim.</p>

      <h2>11. Suspension &amp; Termination</h2>
      <p>We may suspend or terminate access for breach of these Terms or non-payment. You may cancel your Subscription at any time in accordance with the Refund &amp; Cancellation Policy.</p>

      <h2>12. Governing Law &amp; Jurisdiction</h2>
      <p>These Terms are governed by the laws of India. The courts at New Delhi shall have exclusive jurisdiction over any disputes arising out of or relating to these Terms.</p>

      <h2>13. Changes</h2>
      <p>We may update these Terms from time to time. Continued use of the Platform after changes constitutes acceptance of the revised Terms.</p>

      <h2>14. Contact</h2>
      <p>For any questions about these Terms, contact us at <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.</p>
    </LegalPage>
  )
}
