'use client'

import { LegalPage, COMPANY } from '@/components/LegalPage'

export default function ShippingPage() {
  return (
    <LegalPage title="Shipping & Delivery Policy" updated="12 November 2026">
      <p>D-Axis LMS, operated by {COMPANY.name}, is a digital software-as-a-service product. No physical goods are sold or shipped.</p>

      <h2>1. Digital Delivery</h2>
      <p>All services are delivered electronically. When a subscription or course purchase is confirmed, access is granted through your online account — there is no physical shipment and no shipping charge.</p>

      <h2>2. Delivery Timeline</h2>
      <p>Access is typically activated immediately after a successful payment, and in any case within 24 hours of payment confirmation. If access is not available within this time, please contact us.</p>

      <h2>3. Accessing Your Purchase</h2>
      <p>Subscriptions and courses are accessed by signing in to the Platform with your registered account. Please ensure your account email and details are accurate so access can be provisioned correctly.</p>

      <h2>4. Support</h2>
      <p>If you face any issue accessing a purchased service, email <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> or call {COMPANY.phone} and we will assist you.</p>
    </LegalPage>
  )
}
