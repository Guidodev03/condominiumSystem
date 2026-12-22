import { supabase } from './supabase';

/** Una persona dello studio. `ultimo_accesso` vuoto: non ha ancora usato l'email di invito. */
export type PersonaStudio = {
  user_id: string;
  nome: string;
  ruolo: 'titolare' | 'dipendente';
  email: string;
  ultimo_accesso: string | null;
};

/** L'email porta qui: la persona sceglie la sua password ed entra (vedi ImpostaPassword.tsx). */
const dove = () => ({ redirectTo: `${window.location.origin}/studio/password` });

/** Solo il titolare: per gli altri il database risponde con un errore (elenco_staff). */
export async function caricaStaff(): Promise<PersonaStudio[]> {
  const { data, error } = await supabase.rpc('elenco_staff');
  if (error) throw error;
  return data as PersonaStudio[];
}

/**
 * Due passi: il database crea la persona (crea_dipendente), poi Auth le manda l'email.
 * Se il secondo passo non riesce la persona esiste già: si rimanda l'email, non si ricrea.
 */
export async function invitaDipendente(nome: string, email: string): Promise<'invitato' | 'email-usata' | 'senza-email'> {
  const { error } = await supabase.rpc('crea_dipendente', { p_nome: nome, p_email: email });
  if (error?.code === '23505') return 'email-usata';
  if (error) throw error;
  const invio = await supabase.auth.resetPasswordForEmail(email, dove());
  return invio.error ? 'senza-email' : 'invitato';
}

export async function reinviaInvito(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, dove());
  if (error) throw error;
}

/** Cancella l'utente: profilo e sessioni se ne vanno con lui; i documenti che ha caricato restano. */
export async function rimuoviDipendente(user_id: string): Promise<void> {
  const { error } = await supabase.rpc('rimuovi_dipendente', { p_user: user_id });
  if (error) throw error;
}
