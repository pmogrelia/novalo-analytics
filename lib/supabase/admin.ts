// Service role Supabase client - bypasses RLS
// WARNING: Only use in server-side code (API routes, Inngest functions)
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/db/types'

// Check for service role key at runtime
function getAdminClient() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured')
  }

  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  )
}

// Lazy initialization to avoid errors during build
let adminClient: ReturnType<typeof getAdminClient> | null = null

export function getSupabaseAdmin() {
  if (!adminClient) {
    adminClient = getAdminClient()
  }
  return adminClient
}

// Direct export for convenience (throws if service key not set)
export const supabaseAdmin = {
  get client() {
    return getSupabaseAdmin()
  }
}
