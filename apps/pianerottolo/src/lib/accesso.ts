import { dimentica, profiloSalvato, salvaProfilo } from './memoria';
import { supabase } from './supabase';

export type Ruolo = 'residente' | 'dipendente' | 'titolare';
export type Profilo = { user_id: string; codice: string | null; nome: string; ruolo: Ruolo };

/**
 * Legge il frammento del link della lettera: `#c=ROSSI01.<segreto>`.
 * Il segreto sta dopo `#` perché il frammento non viene mai inviato al server
 * (non finisce nei log). Il primo punto separa codice e segreto.
 */
export function parseCodiceQR(hash: string): { codice: string; segreto: string } | null {
  const valore = new URLSearchParams(hash.replace(/^#/, '')).get('c');
  if (!valore) return null;
  const punto = valore.indexOf('.');
  if (punto <= 0 || punto === valore.length - 1) return null;
  return { codice: valore.slice(0, punto), segreto: valore.slice(punto + 1) };
}

export const emailResidente = (codice: string) => `${codice}@residenti.pianerottolo.local`;

export async function entraConQR(hash: string): Promise<'ok' | 'codice-non-valido' | 'errore-rete'> {
  const dati = parseCodiceQR(hash);
  if (!dati) return 'codice-non-valido';
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: emailResidente(dati.codice),
      password: dati.segreto,
    });
    if (!error) return 'ok';
    // 400 = credenziali sbagliate (codice rigenerato o lettera vecchia); il resto è rete/server.
    return error.status === 400 ? 'codice-non-valido' : 'errore-rete';
  } catch {
    return 'errore-rete';
  }
}

/** Il profilo di chi è entrato. Se la rete non risponde vale quello salvato sul telefono. */
export async function caricaProfilo(): Promise<Profilo | null> {
  const { data: sessione, error: nonRinnovata } = await supabase.auth.getSession();
  const uid = sessione.session?.user.id;
  if (!uid) {
    // Con un errore l'accesso c'è ma non si è potuto rinnovare. Se invece non vale più,
    // Supabase lo toglie e manda SIGNED_OUT: si ripassa di qui senza errore.
    if (nonRinnovata) return profiloSalvato();
    dimentica();
    return null;
  }
  const { data, error } = await supabase.from('profili').select('user_id, codice, nome, ruolo').eq('user_id', uid).maybeSingle();
  if (error) {
    const salvato = profiloSalvato();
    return salvato?.user_id === uid ? salvato : null;
  }
  if (data) salvaProfilo(data);
  else dimentica();
  return data;
}
