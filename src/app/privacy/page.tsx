'use client'

import { LegalPage, COMPANY } from '@/components/LegalPage'

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="12 November 2026">
      <p>{COMPANY.name} (&quot;D-Axis&quot;, &quot;we&quot;, &quot;us&quot;) respects your privacy. This Policy explains how we collect, use, share and protect personal data when you use the D-Axis LMS platform (the &quot;Platform&quot;), in line with the Digital Personal Data Protection Act, 2023 and applicable Indian law.</p>

      <h2>1. Information We Collect</h2>
      <ul>
        <li><strong>Account information</strong> — name, email, phone number and login credentials.</li>
        <li><strong>Institute &amp; learner data</strong> — information Institutes and Learners add to the Platform, such as courses, enrolments and test results.</li>
        <li><strong>Usage &amp; device data</strong> — pages visited, actions taken, IP address, browser and device information.</li>
        <li><strong>Payment information</strong> — processed by our payment gateway partners. We do not store complete card or bank-account numbers on our servers.</li>
      </ul>

      <h2>2. How We Use Information</h2>
      <p>We use personal data to provide and operate the Platform, authenticate users, process subscriptions and payments, provide support, improve our services, ensure security, and comply with legal obligations.</p>

      <h2>3. Legal Basis &amp; Consent</h2>
      <p>We process personal data based on your consent and to perform our contract with you. You may withdraw consent at any time, subject to legal or contractual limitations.</p>

      <h2>4. Cookies &amp; Tracking</h2>
      <p>We use cookies and similar technologies to keep you signed in, remember preferences and understand usage. You can control cookies through your browser settings.</p>

      <h2>5. How We Share Information</h2>
      <p>We share data only as needed with: service providers (such as cloud hosting, payment gateways and communication tools) acting on our instructions; Institutes, who act as the data controllers for their own Learners; and authorities where required by law. We do not sell your personal data.</p>

      <h2>6. Data Retention</h2>
      <p>We retain personal data for as long as your account is active or as needed to provide the service and meet legal, accounting or reporting requirements, after which it is deleted or anonymised.</p>

      <h2>7. Data Security</h2>
      <p>We use reasonable technical and organisational measures — including access controls and row-level data isolation between Institutes — to protect personal data against unauthorised access, loss or misuse.</p>

      <h2>8. Your Rights</h2>
      <p>Subject to applicable law, you may request access to, correction of, or deletion of your personal data, and may raise a grievance. To exercise these rights, email us at <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.</p>

      <h2>9. Children&apos;s Privacy</h2>
      <p>Where Learners are minors, their data is provided and managed through their Institute or guardian. We do not knowingly collect data directly from children without appropriate consent.</p>

      <h2>10. Grievance Officer</h2>
      <p>For any privacy concern or grievance, you may contact our grievance point of contact at <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> or {COMPANY.phone}. We will respond within the timelines required by law.</p>

      <h2>11. Changes</h2>
      <p>We may update this Policy from time to time. The &quot;Last updated&quot; date above reflects the latest revision.</p>
    </LegalPage>
  )
}
