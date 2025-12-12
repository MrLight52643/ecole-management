import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

/**
 * Client Supabase avec service_role key pour opérations admin
 * ⚠️ À utiliser UNIQUEMENT côté serveur (Server Actions, Route Handlers)
 */
export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Variables NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requises');
  }

  return createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
