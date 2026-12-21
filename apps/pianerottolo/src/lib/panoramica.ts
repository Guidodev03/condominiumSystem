import { supabase } from './supabase';

const SETTIMANE = 8;
const GIORNI = 30;
const MAX_IN_ATTESA = 3;

export type Settimana = { da: Date; a: Date; etichetta: string };
export type InAttesa = { id: string; descrizione: string; palazzina: string; created_at: string };
export type DatiPanoramica = {
  aperte: number;
  inCorso: number;
  /** Ultimi 30 giorni, come le richieste. */
  chiuse: number;
  richieste: number;
  settimane: { etichetta: string; quante: number }[];
  inAttesa: InAttesa[];
};

/** Le ultime n settimane da lunedì a lunedì, compresa quella in corso. Giorni di calendario: il cambio dell'ora non le sposta. */
export function ultimeSettimane(adesso = new Date(), n = SETTIMANE): Settimana[] {
  const daLunedi = (adesso.getDay() + 6) % 7;
  const lunedi = (indietro: number) =>
    new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() - daLunedi - indietro * 7);
  return Array.from({ length: n }, (_, i) => {
    const da = lunedi(n - 1 - i);
    return { da, a: lunedi(n - 2 - i), etichetta: da.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) };
  });
}

async function conta(richiesta: PromiseLike<{ count: number | null; error: unknown }>): Promise<number> {
  const { count, error } = await richiesta;
  if (error) throw error;
  return count ?? 0;
}

// Conta il database (`head: true`): non arrivano righe, quindi il limite di 1000 righe
// di Supabase non può falsare le cifre.
const segnalazioni = () => supabase.from('segnalazioni').select('id', { count: 'exact', head: true });

export async function caricaPanoramica(adesso = new Date()): Promise<DatiPanoramica> {
  const settimane = ultimeSettimane(adesso);
  const limite = new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() - GIORNI).toISOString();

  const [aperte, inCorso, chiuse, richieste, perSettimana, attesa] = await Promise.all([
    conta(segnalazioni().eq('stato', 'aperta')),
    conta(segnalazioni().eq('stato', 'presa_in_carico')),
    conta(segnalazioni().eq('stato', 'chiusa').gte('chiusa_at', limite)),
    conta(supabase.from('richieste_prova').select('id', { count: 'exact', head: true }).gte('created_at', limite)),
    Promise.all(settimane.map((s) => conta(segnalazioni().gte('created_at', s.da.toISOString()).lt('created_at', s.a.toISOString())))),
    supabase
      .from('segnalazioni')
      .select('id, descrizione, created_at, palazzine(nome)')
      .eq('stato', 'aperta')
      .order('created_at')
      .limit(MAX_IN_ATTESA),
  ]);
  if (attesa.error) throw attesa.error;

  return {
    aperte,
    inCorso,
    chiuse,
    richieste,
    settimane: settimane.map((s, i) => ({ etichetta: s.etichetta, quante: perSettimana[i] })),
    inAttesa: (attesa.data as unknown as (Omit<InAttesa, 'palazzina'> & { palazzine: { nome: string } })[]).map(
      ({ palazzine, ...s }) => ({ ...s, palazzina: palazzine.nome }),
    ),
  };
}
