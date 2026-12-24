import type { Metadata } from 'next'
import { createClient } from '@supabase/supabase-js'
import LandingClient, { type LandingPlan } from './LandingClient'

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

// Prices come from the plans in the Control Panel, re-read every 5 minutes.
export const revalidate = 300

async function publicPlans(): Promise<LandingPlan[]> {
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } })
    const { data } = await supabase
      .from('plans')
      .select('id, name, price_minor, interval, max_learners, max_storage_gb')
      .eq('is_public', true).eq('currency', 'INR').gt('price_minor', 0).order('price_minor')
    return (data as LandingPlan[]) || []
  } catch {
    return [] // the page works without the pricing section
  }
}

export default async function Page() {
  return <LandingClient plans={await publicPlans()} />
}
