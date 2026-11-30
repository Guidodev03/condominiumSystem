import { supabase } from './supabase';

export type Documento = {
  id: string;
  palazzina_id: string;
  tipo: 'verbale' | 'preventivo';
  titolo: string;
  data_assemblea: string; // 'AAAA-MM-GG': come stringa si ordina già bene
  storage_path: string;
};

const ORDINE_TIPO: Record<Documento['tipo'], number> = { verbale: 0, preventivo: 1 };

/**
 * Per ogni palazzina tiene solo i documenti dell'ultima assemblea (R1),
 * con i verbali prima dei preventivi.
 */
export function ultimaAssemblea(docs: Documento[]): Map<string, Documento[]> {
  const ultimaData = new Map<string, string>();
  for (const d of docs) {
    const attuale = ultimaData.get(d.palazzina_id);
    if (!attuale || d.data_assemblea > attuale) ultimaData.set(d.palazzina_id, d.data_assemblea);
  }

  const risultato = new Map<string, Documento[]>();
  for (const d of docs) {
    if (d.data_assemblea !== ultimaData.get(d.palazzina_id)) continue;
    risultato.set(d.palazzina_id, [...(risultato.get(d.palazzina_id) ?? []), d]);
  }
  for (const lista of risultato.values()) lista.sort((a, b) => ORDINE_TIPO[a.tipo] - ORDINE_TIPO[b.tipo]);
  return risultato;
}

export type Palazzina = { id: string; nome: string };

/** Documenti e palazzine visibili a chi è entrato: il filtro lo fa la RLS, non questo codice. */
export async function caricaDocumenti(): Promise<{ documenti: Documento[]; palazzine: Palazzina[] }> {
  const [documenti, palazzine] = await Promise.all([
    supabase.from('documenti').select('id, palazzina_id, tipo, titolo, data_assemblea, storage_path'),
    supabase.from('palazzine').select('id, nome').order('nome'),
  ]);
  if (documenti.error) throw documenti.error;
  if (palazzine.error) throw palazzine.error;
  return { documenti: documenti.data, palazzine: palazzine.data };
}

/** Link temporaneo al PDF: scade dopo 60 secondi, quindi non serve a niente se inoltrato. */
export async function apriDocumento(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('documenti').createSignedUrl(path, 60);
  if (error) throw error;
  return data.signedUrl;
}
