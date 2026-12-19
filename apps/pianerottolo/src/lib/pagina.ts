import { supabase } from './supabase';

/** L'unica riga della tabella `pagina_pubblica`: quello che legge la vetrina (Task 9). */
export type PaginaPubblica = {
  testo: string;
  prezzo_fino_50: number;
  prezzo_51_150: number;
  prezzo_oltre_150: number;
  updated_at: string;
};

/** Nel modulo un prezzo può mancare (`undefined`) o essere scritto male (`NaN`). */
export type ModuloPagina = Omit<Partial<PaginaPubblica>, 'updated_at'>;
type CampoPrezzo = 'prezzo_fino_50' | 'prezzo_51_150' | 'prezzo_oltre_150';
export type ErroriPagina = Partial<Record<'testo' | CampoPrezzo, string>>;

export const MAX_TESTO = 1200;

/** Le tre fasce, nell'ordine in cui le vede il collega. */
export const FASCE: { campo: CampoPrezzo; nome: string; chi: string }[] = [
  { campo: 'prezzo_fino_50', nome: 'Fino a 50', chi: 'fino a 50 condomini' },
  { campo: 'prezzo_51_150', nome: 'Da 51 a 150', chi: 'da 51 a 150 condomini' },
  { campo: 'prezzo_oltre_150', nome: 'Oltre 150', chi: 'oltre 150 condomini' },
];

const FUSO = 'Europe/Rome'; // lo studio è in Italia, qualunque sia il fuso del computer

/** Da quello che è scritto nel campo al numero: vuoto → undefined; centesimi, punti o lettere → NaN. */
export function leggiPrezzo(scritto: string): number | undefined {
  const pulito = scritto.replace(/[\s€]/g, '');
  if (pulito === '') return undefined;
  return /^\d+$/.test(pulito) ? Number(pulito) : Number.NaN;
}

export const euro = (n: number) => `${n.toLocaleString('it-IT')} €`;

/** Gli stessi controlli del database (vedi lo schema), detti in italiano e campo per campo. */
export function erroriPagina(p: ModuloPagina): ErroriPagina {
  const errori: ErroriPagina = {};
  const testo = (p.testo ?? '').trim();
  if (testo === '') errori.testo = 'Scrivi qualche riga per i colleghi.';
  else if (testo.length > MAX_TESTO) {
    const troppi = testo.length - MAX_TESTO;
    errori.testo = `Il testo è troppo lungo: togli ${troppi} ${troppi === 1 ? 'carattere' : 'caratteri'} (massimo ${MAX_TESTO}).`;
  }
  for (const { campo, chi } of FASCE) {
    const prezzo = p[campo];
    if (prezzo === undefined) errori[campo] = `Scrivi il prezzo per chi ha ${chi}.`;
    else if (!Number.isInteger(prezzo)) errori[campo] = `Il prezzo per chi ha ${chi} va scritto in euro interi, senza centesimi.`;
    else if (prezzo <= 0) errori[campo] = `Il prezzo per chi ha ${chi} deve essere più di 0 €.`;
  }
  return errori;
}

/** Tutti gli errori in una lista; `[]` vuol dire che si può salvare. */
export const validaPagina = (p: ModuloPagina): string[] => Object.values(erroriPagina(p));

/**
 * Non è un errore, ma quasi sempre è una svista: una fascia più grande che costa meno
 * di quella prima (per esempio 16 al posto di 160).
 */
export function avvisoPrezzi(p: ModuloPagina): string | null {
  if (validaPagina({ ...p, testo: 'x' }).length) return null;
  for (let i = 1; i < FASCE.length; i++) {
    const prima = FASCE[i - 1];
    const dopo = FASCE[i];
    const [a, b] = [p[prima.campo]!, p[dopo.campo]!];
    if (b < a) {
      return `Chi ha ${dopo.chi} pagherebbe meno di chi ne ha ${prima.chi.replace(' condomini', '')} (${euro(b)} contro ${euro(a)}). Se è voluto, salva pure.`;
    }
  }
  return null;
}

const ora = (iso: string) => new Date(iso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: FUSO });
const giorno = (d: Date) => d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: FUSO });

export const messaggioSalvato = (updated_at: string) => `Salvato alle ${ora(updated_at)} — è già online`;

/** «oggi alle 22:04» oppure «10 dicembre alle 10:15». */
export function quando(iso: string, adesso = new Date()): string {
  const d = new Date(iso);
  return `${giorno(d) === giorno(adesso) ? 'oggi' : giorno(d)} alle ${ora(iso)}`;
}

const COLONNE = 'testo, prezzo_fino_50, prezzo_51_150, prezzo_oltre_150, updated_at';

export async function caricaPagina(): Promise<PaginaPubblica> {
  const { data, error } = await supabase.from('pagina_pubblica').select(COLONNE).eq('id', 1).single();
  if (error) throw error;
  return data;
}

/**
 * Salva e restituisce la riga come l'ha scritta il database (con la sua ora).
 * Chi non è titolare non cambia niente: la RLS non gli fa trovare la riga e `single()` dà errore.
 */
export async function salvaPagina(p: Omit<PaginaPubblica, 'updated_at'>): Promise<PaginaPubblica> {
  const { data, error } = await supabase.from('pagina_pubblica').update(p).eq('id', 1).select(COLONNE).single();
  if (error) throw error;
  return data;
}
