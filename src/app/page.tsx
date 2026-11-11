import type { Metadata } from 'next'
import LandingClient from './LandingClient'

export const metadata: Metadata = {
  title: 'D-Axis LMS – Learning platform for Indian institutes',
  description: 'Courses, live classes, tests, consultations and fees under your own brand. Built for Indian coaching institutes, language academies and independent educators.',
  openGraph: {
    title: 'D-Axis LMS – Learning platform for Indian institutes',
    description: 'Run your entire institute from one platform.',
    type: 'website',
  }
}

export default function Page() {
  return <LandingClient />
}
