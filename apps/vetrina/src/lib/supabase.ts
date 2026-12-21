// Solo server: questo file non va mai importato da uno <script> della pagina.
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from 'astro:env/server';

const opzioni = { auth: { persistSession: false, autoRefreshToken: false } };

/** Legge quello che può leggere chiunque (la pagina pubblica). */
export const anonimo = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, opzioni);
/** Ignora la RLS: serve solo a scrivere in `richieste_prova`. */
export const servizio = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, opzioni);
