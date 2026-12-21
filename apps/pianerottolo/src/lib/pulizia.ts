import { supabase } from './supabase';

const PER_VOLTA = 100;

/**
 * Elimina dallo Storage le foto che il database ha messo in lista (residente cancellato
 * o scadenza passata). La riga sparisce solo se la foto non c'è più: se la rete cade, si riprova
 * alla prossima apertura dello studio.
 */
export async function eliminaFotoInLista(): Promise<void> {
  const { data, error } = await supabase.from('file_da_cancellare').select('percorso').order('created_at').limit(PER_VOLTA);
  if (error) throw error;
  if (data.length === 0) return;
  const percorsi = data.map((r) => r.percorso as string);
  const foto = await supabase.storage.from('foto').remove(percorsi);
  if (foto.error) throw foto.error;
  const righe = await supabase.from('file_da_cancellare').delete().in('percorso', percorsi);
  if (righe.error) throw righe.error;
}
