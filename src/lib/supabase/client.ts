import { createBrowserClient } from '@supabase/ssr'

const supabaseUrl = typeof window !== 'undefined' ? window.location.origin + '/sb' : process.env.NEXT_PUBLIC_SUPABASE_URL!

export const supabase = createBrowserClient(
  supabaseUrl,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)
