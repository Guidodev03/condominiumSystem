import { supabase } from './supabase';
import type { Documento } from './documenti';

export type ModuloDocumento = Pick<Documento, 'palazzina_id' | 'tipo' | 'titolo' | 'data_assemblea'>;
export type ErroriModulo = Partial<Record<keyof ModuloDocumento | 'file', string>>;

export const MAX_PDF = 50 * 1024 * 1024; // lo stesso limite di supabase/config.toml

/** Il primo pezzo è la palazzina: è quello che la RLS dello storage controlla. */
export const percorsoDocumento = (palazzina_id: string, doc_id: string) => `${palazzina_id}/${doc_id}.pdf`;

/** `oggi` in formato AAAA-MM-GG. */
export function controllaModulo(m: ModuloDocumento, oggi: string): ErroriModulo {
  const errori: ErroriModulo = {};
  if (!m.palazzina_id) errori.palazzina_id = 'Scegli la palazzina.';
  if (!m.data_assemblea) errori.data_assemblea = 'Scrivi la data dell’assemblea.';
  // I residenti vedono solo l'assemblea più recente: un anno sbagliato nasconderebbe tutte quelle vere.
  else if (m.data_assemblea > oggi) errori.data_assemblea = 'Questa data è nel futuro: controlla giorno e anno.';
  if (!m.titolo.trim()) errori.titolo = 'Scrivi il titolo che leggeranno i residenti.';
  return errori;
}

/** Guarda i primi byte: l'estensione .pdf si può dare a qualunque file. */
export async function controllaPDF(file: File): Promise<string | null> {
  if (file.size > MAX_PDF) return 'Il file supera i 50 MB. Prova a ridurlo prima di caricarlo.';
  const inizio = await file.slice(0, 1024).text();
  return inizio.includes('%PDF-') ? null : 'Questo file non è un PDF. Esportalo in PDF e riprova.';
}

/**
 * Prima il file, poi la riga: al contrario, i residenti vedrebbero per un momento
 * (o per sempre, se cade la rete) un documento che non si apre.
 * Con lo stesso `id` si può riprovare senza creare doppioni.
 */
export async function pubblicaDocumento(id: string, m: ModuloDocumento, file: File): Promise<void> {
  const storage_path = percorsoDocumento(m.palazzina_id, id);
  const caricato = await supabase.storage
    .from('documenti')
    .upload(storage_path, file, { contentType: 'application/pdf', upsert: false });
  const giaArrivato = (caricato.error as { statusCode?: string } | null)?.statusCode === '409';
  if (caricato.error && !giaArrivato) throw caricato.error;

  const { error } = await supabase.from('documenti').upsert({ id, ...m, storage_path });
  if (error) throw error;
}

export async function caricaDocumentiDi(palazzina_id: string): Promise<Documento[]> {
  const { data, error } = await supabase
    .from('documenti')
    .select('id, palazzina_id, tipo, titolo, data_assemblea, storage_path')
    .eq('palazzina_id', palazzina_id);
  if (error) throw error;
  return data;
}
