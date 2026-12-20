import { supabase } from './supabase';
import type { Segnalazione, StatoSegnalazione } from './segnalazioni';

export type FotoStudio = { id: string; url: string | null };
export type SegnalazioneStudio = Segnalazione & { palazzina: string; /** null: il residente è stato cancellato. */ autore: string | null; foto: FotoStudio[] };

/** Una segnalazione va solo avanti: aperta → presa in carico → chiusa. */
export function prossimoStato(s: StatoSegnalazione): 'presa_in_carico' | 'chiusa' | null {
  if (s === 'aperta') return 'presa_in_carico';
  if (s === 'presa_in_carico') return 'chiusa';
  return null;
}

/** Giorni di calendario, non blocchi di 24 ore: un guasto di ieri sera è «ieri» anche alle 8 di mattina. */
export function quandoArrivata(iso: string, adesso = new Date()): string {
  const mezzanotte = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const giorni = Math.round((mezzanotte(adesso) - mezzanotte(new Date(iso))) / 86_400_000);
  if (giorni <= 0) return 'Arrivata oggi';
  if (giorni === 1) return 'Arrivata ieri';
  return `Arrivata ${giorni} giorni fa`;
}

// I link firmati si riusano finché valgono: altrimenti a ogni aggiornamento
// automatico le foto verrebbero scaricate di nuovo e lampeggerebbero.
const DURATA_LINK_S = 3600;
const linkFoto = new Map<string, { url: string; scade: number }>();

async function firmaFoto(percorsi: string[]) {
  const limite = Date.now() + 5 * 60_000;
  const daFirmare = percorsi.filter((p) => (linkFoto.get(p)?.scade ?? 0) < limite);
  if (daFirmare.length === 0) return;
  const { data, error } = await supabase.storage.from('foto').createSignedUrls(daFirmare, DURATA_LINK_S);
  if (error) throw error;
  for (const f of data) {
    if (f.path && f.signedUrl) linkFoto.set(f.path, { url: f.signedUrl, scade: Date.now() + DURATA_LINK_S * 1000 });
  }
}

type Riga = Segnalazione & {
  palazzine: { nome: string };
  profili: { nome: string } | null;
  segnalazione_foto: { id: string; storage_path: string }[];
};

/** Le segnalazioni ancora da seguire, di tutte le palazzine (la RLS lo permette solo allo staff). */
export async function caricaSegnalazioni(): Promise<SegnalazioneStudio[]> {
  const { data, error } = await supabase
    .from('segnalazioni')
    .select(
      'id, descrizione, stato, created_at, presa_in_carico_at, chiusa_at, palazzine(nome), profili(nome), segnalazione_foto(id, storage_path)',
    )
    .neq('stato', 'chiusa')
    .order('created_at')
    .order('created_at', { referencedTable: 'segnalazione_foto' });
  if (error) throw error;
  const righe = data as unknown as Riga[];
  await firmaFoto(righe.flatMap((r) => r.segnalazione_foto.map((f) => f.storage_path)));
  return righe.map(({ palazzine, profili, segnalazione_foto, ...s }) => ({
    ...s,
    palazzina: palazzine.nome,
    autore: profili?.nome ?? null,
    foto: segnalazione_foto.map((f) => ({ id: f.id, url: linkFoto.get(f.storage_path)?.url ?? null })),
  }));
}

/** Parte dopo ogni cambio di stato: il contatore nel menu si aggiorna subito. */
export const SEGNALAZIONI_CAMBIATE = 'segnalazioni-cambiate';

/** Quante sono ancora da prendere in carico (il numero accanto a «Segnalazioni»). */
export async function contaAperte(): Promise<number> {
  const { count, error } = await supabase.from('segnalazioni').select('id', { count: 'exact', head: true }).eq('stato', 'aperta');
  if (error) throw error;
  return count ?? 0;
}

export type CambioStato = Pick<Segnalazione, 'stato' | 'presa_in_carico_at' | 'chiusa_at'>;

/**
 * Cambia lo stato solo se è ancora quello che si vede sullo schermo.
 * Restituisce null se nel frattempo l'ha cambiato un collega. La data la mette il database.
 */
export async function cambiaStato(id: string, da: StatoSegnalazione, a: StatoSegnalazione): Promise<CambioStato | null> {
  const { data, error } = await supabase
    .from('segnalazioni')
    .update({ stato: a })
    .eq('id', id)
    .eq('stato', da)
    .select('stato, presa_in_carico_at, chiusa_at')
    .maybeSingle();
  if (error) throw error;
  window.dispatchEvent(new Event(SEGNALAZIONI_CAMBIATE));
  return data;
}
