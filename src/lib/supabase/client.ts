import { createBrowserClient } from '@supabase/ssr'

const supabaseUrl = typeof window !== 'undefined' ? window.location.origin + '/sb' : process.env.NEXT_PUBLIC_SUPABASE_URL!

// The address the page was opened with. The auth client removes sign-in codes
// from the address bar as soon as it has used them, so keep a copy first.
export const initialUrl = typeof window !== 'undefined' ? window.location.href : ''

export const supabase = createBrowserClient(
  supabaseUrl,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)
