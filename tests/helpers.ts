import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { RESIDENTI, STAFF, emailResidente } from '../scripts/dati-demo.mjs';

// .env.test è scritto da `npm run setup` (scripts/env.mjs).
const env = Object.fromEntries(
  readFileSync(new URL('../.env.test', import.meta.url), 'utf8')
    .split('\n')
    .filter((r) => r.includes('='))
    .map((r) => [r.slice(0, r.indexOf('=')), r.slice(r.indexOf('=') + 1)]),
);

const opzioni = { auth: { persistSession: false, autoRefreshToken: false } };

export const clienteAnon = (): SupabaseClient =>
  createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, opzioni);

/** Solo per preparare/ripulire i dati dei test: ignora la RLS. */
export const clienteServizio = (): SupabaseClient =>
  createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, opzioni);

async function accedi(email: string, password: string): Promise<SupabaseClient> {
  const c = clienteAnon();
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`login fallito per ${email}: ${error.message}`);
  return c;
}

export function clienteResidente(codice: string, segreto?: string): Promise<SupabaseClient> {
  const r = RESIDENTI.find((x) => x.codice === codice);
  if (!r) throw new Error(`residente ${codice} non nei dati demo`);
  return accedi(emailResidente(codice), segreto ?? r.segreto);
}

export function clienteStaff(email: string): Promise<SupabaseClient> {
  const s = STAFF.find((x) => x.email === email);
  if (!s) throw new Error(`staff ${email} non nei dati demo`);
  return accedi(email, s.password);
}

/** user_id di un residente a partire dal codice (ROSSI01), letto da `profili`. */
export async function idResidente(codice: string): Promise<string> {
  const { data, error } = await clienteServizio().from('profili').select('user_id').eq('codice', codice).single();
  if (error) throw new Error(`residente ${codice}: ${error.message}`);
  return data.user_id;
}
