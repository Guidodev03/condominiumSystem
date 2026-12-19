import { quando } from './pagina';
import { supabase } from './supabase';

/** Chi ha chiesto la prova dalla vetrina. La riga la scrive il server della vetrina. */
export type Richiesta = {
  id: string;
  nome: string;
  studio: string;
  n_condomini: number;
  telefono: string;
  created_at: string;
  notificata_at: string | null;
};

const MAX_RICHIESTE = 100;

export async function caricaRichieste(): Promise<Richiesta[]> {
  const { data, error } = await supabase
    .from('richieste_prova')
    .select('id, nome, studio, n_condomini, telefono, created_at, notificata_at')
    .order('created_at', { ascending: false })
    .limit(MAX_RICHIESTE);
  if (error) throw error;
  return data;
}

export function quandoArrivata(iso: string, adesso = new Date()): string {
  const testo = quando(iso, adesso);
  return testo.charAt(0).toUpperCase() + testo.slice(1);
}

/** «+39 333 123 4567»: a gruppi si detta e si ricontrolla meglio. Gli altri formati restano com'erano. */
export const telefonoLeggibile = (t: string) =>
  t.replace(/^(\+39)?(\d{3})(\d{3})(\d{4})$/, (_, prefisso, a, b, c) => [prefisso, a, b, c].filter(Boolean).join(' '));
