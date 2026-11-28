import type { Metadata } from 'next'

// D-Axis branding for the super-admin Control Panel only.
export const metadata: Metadata = {
  icons: {
    icon: [
      { url: '/brand/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/brand/daxis-logo.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/brand/apple-icon.png',
  },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children
}
