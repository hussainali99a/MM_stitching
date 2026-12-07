import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export type SupabaseConnectionStatus =
  | 'connected'
  | 'access-restricted'
  | 'schema-unavailable'
  | 'configuration-error'
  | 'connection-error'

export interface SupabaseConnectionCheck {
  status: SupabaseConnectionStatus
  message: string
  checkedAt: string
}

let client: SupabaseClient | null = null

function getSupabaseClient() {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
  const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.')
  }

  let parsedUrl: URL
  try {
    parsedUrl = new URL(supabaseUrl)
  } catch {
    throw new Error('VITE_SUPABASE_URL must be a valid Supabase project URL.')
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('VITE_SUPABASE_URL must use HTTP or HTTPS.')
  }

  if (!client) {
    client = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  }
  return client
}

export async function verifySupabaseConnection(): Promise<SupabaseConnectionCheck> {
  const checkedAt = new Date().toISOString()
  try {
    const { error } = await getSupabaseClient()
      .from('garments')
      .select('id')
      .limit(0)

    if (!error) {
      return {
        status: 'connected',
        message: 'Supabase is reachable and the publishable key can query the garments table.',
        checkedAt,
      }
    }

    if (error.code === '42501') {
      return {
        status: 'access-restricted',
        message: 'Supabase is reachable. The database denied direct browser access to business tables, as required by the current RLS/grant configuration.',
        checkedAt,
      }
    }

    if (error.code === 'PGRST205' || error.code === '42P01') {
      return {
        status: 'schema-unavailable',
        message: 'Supabase is reachable, but the garments table is not available through the Data API. Check that the existing database migration is applied and the schema cache is current.',
        checkedAt,
      }
    }

    return {
      status: 'connection-error',
      message: `Supabase responded, but the read-only database check failed (${error.code || 'unknown error'}).`,
      checkedAt,
    }
  } catch (reason) {
    const configurationError = reason instanceof Error
      && (reason.message.startsWith('Set VITE_SUPABASE_')
        || reason.message.startsWith('VITE_SUPABASE_URL'))
    return {
      status: configurationError ? 'configuration-error' : 'connection-error',
      message: reason instanceof Error
        ? reason.message
        : 'Could not connect to Supabase. Check the project URL and network connection.',
      checkedAt,
    }
  }
}
