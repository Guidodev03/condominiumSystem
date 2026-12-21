import { supabase } from './supabase';
import type { Palazzina } from './documenti';
import { palazzineSalvate, salvaPalazzine } from './memoria';

export type StatoSegnalazione = 'aperta' | 'presa_in_carico' | 'chiusa';
export type Segnalazione = {
  id: string;
  descrizione: string;
  stato: StatoSegnalazione;
  created_at: string;
  presa_in_carico_at: string | null;
  chiusa_at: string | null;
};

const data = (iso: string) => new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

export function etichettaStato(s: Pick<Segnalazione, 'stato' | 'presa_in_carico_at' | 'chiusa_at'>): string {
  if (s.stato === 'chiusa' && s.chiusa_at) return `Chiusa il ${data(s.chiusa_at)}`;
  if (s.stato === 'presa_in_carico' && s.presa_in_carico_at) return `Presa in carico il ${data(s.presa_in_carico_at)}`;
  return 'Aperta';
}

/** Le palazzine dove abito: il filtro lo fa la RLS. Al residente restano salvate sul telefono. */
export async function caricaPalazzineMie(): Promise<Palazzina[]> {
  const { data, error } = await supabase.from('palazzine').select('id, nome').order('nome');
  if (error) throw error;
  if (data.length === 0 && palazzineSalvate()?.length) {
    // Con l'accesso scaduto la richiesta parte come anonimo e la RLS risponde «niente»: non è la verità.
    const { data: sessione } = await supabase.auth.getSession();
    if (!sessione.session) throw new Error('accesso da rinnovare');
  }
  salvaPalazzine(data);
  return data;
}

/** Le mie segnalazioni già arrivate allo studio (la RLS mostra al residente solo le sue). */
export async function caricaMieSegnalazioni(): Promise<Segnalazione[]> {
  const { data, error } = await supabase
    .from('segnalazioni')
    .select('id, descrizione, stato, created_at, presa_in_carico_at, chiusa_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
