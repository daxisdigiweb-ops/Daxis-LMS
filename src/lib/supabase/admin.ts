import { createClient } from '@supabase/supabase-js'

export function getSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('SERVICE_ROLE_MISSING: set SUPABASE_SERVICE_ROLE_KEY in the server environment to enable payment features.')
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
