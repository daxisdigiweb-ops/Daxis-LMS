import type { Metadata } from 'next'
import LandingClient from './LandingClient'

export const metadata: Metadata = {
  title: 'D-Axis LMS – Learning platform for Indian institutes',
  description: 'Courses, live classes, tests, consultations and fees under your own brand. Built for Indian coaching institutes, language academies and independent educators.',
  openGraph: {
    title: 'D-Axis LMS – Learning platform for Indian institutes',
    description: 'Run your entire institute from one platform.',
    type: 'website',
    images: [{ url: '/brand/og-image.png', width: 1200, height: 630, alt: 'D-Axis LMS' }],
  },
  twitter: { card: 'summary_large_image', images: ['/brand/og-image.png'] },
  icons: {
    icon: [
      { url: '/brand/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/brand/daxis-logo.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/brand/apple-icon.png',
  },
}

export default function Page() {
  return <LandingClient />
}
