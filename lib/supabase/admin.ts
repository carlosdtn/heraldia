import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getSupabaseRateLimitConfig } from "@/lib/config/env";
import type { Database } from "@/lib/supabase/database.types";

export function createSupabaseAdmin() {
  const config = getSupabaseRateLimitConfig();
  return createClient<Database>(config.url, config.serverKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}
