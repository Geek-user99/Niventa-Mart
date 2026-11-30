import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Public Supabase Project URL and Publishable Key (protected by PostgreSQL Row Level Security).
// Never store private/secret keys here.
export const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
  'https://crwfwfbvgwtytsrxgano.supabase.co';

export const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  'sb_publishable_f5tXsC17nw7jbSOixIBCGA_Y_4EZ4qD';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;
