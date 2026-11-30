import { createClient } from '@supabase/supabase-js';

// Le chiavi arrivano da .env.local (scritto da `npm run setup`).
// La chiave "anon" è pubblica per definizione: la sicurezza la fa la RLS.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321',
  import.meta.env.VITE_SUPABASE_ANON_KEY ?? 'chiave-mancante',
  { auth: { persistSession: true, autoRefreshToken: true } },
);
