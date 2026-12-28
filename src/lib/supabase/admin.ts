import "server-only";
import { createClient } from "@supabase/supabase-js";

import { env } from "@/lib/env";

/**
 * Client Supabase com service role para operações administrativas no Auth
 * (convites, bloqueio/desbloqueio e remoção de identidade em rollback).
 * Nunca deve ser importado por Client Components.
 */
export function createAdminClient() {
  return createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
