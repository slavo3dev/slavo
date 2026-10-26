import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseAnonKey, supabaseUrl } from "./config";

/**
 * A sessionless anon client for server-side public reads (static pages, public feeds) and
 * anonymous inserts the database allows (contact messages). Row-level security and column
 * grants decide what it can see: display fields only. Never use it to act for a learner.
 */
export const supabasePublic: SupabaseClient = createClient(supabaseUrl(), supabaseAnonKey(), {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
