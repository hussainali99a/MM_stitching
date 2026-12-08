import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'

let client: ReturnType<typeof createClient<Database>> | null = null

export function getSupabaseConfigurationError(): string | null {
  const url = import.meta.env.VITE_SUPABASE_URL
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

  if (!url || !publishableKey) {
    return 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.'
  }

  try {
    const parsedUrl = new URL(url)
    if (parsedUrl.protocol !== 'https:' || !parsedUrl.hostname.endsWith('.supabase.co')) {
      return 'VITE_SUPABASE_URL must be an HTTPS Supabase project URL.'
    }
  } catch {
    return 'VITE_SUPABASE_URL must be a valid HTTPS Supabase project URL.'
  }

  if (!publishableKey.startsWith('sb_publishable_')) {
    return 'VITE_SUPABASE_PUBLISHABLE_KEY must contain a Supabase publishable key, not a secret key.'
  }

  return null
}

export function getSupabaseClient(): ReturnType<typeof createClient<Database>> {
  const configurationError = getSupabaseConfigurationError()
  if (configurationError) throw new Error(configurationError)

  if (!client) {
    client = createClient<Database>(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      {
        auth: {
          autoRefreshToken: true,
          detectSessionInUrl: true,
          persistSession: true,
        },
      },
    )
  }

  return client
}
