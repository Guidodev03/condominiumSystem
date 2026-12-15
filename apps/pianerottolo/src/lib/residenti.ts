import { supabase } from './supabase';

export type ResidenteStudio = { user_id: string; nome: string; codice: string; palazzine: string[] };

const MAX_RISULTATI = 50;

/** Il link dentro il QR. Il segreto sta dopo `#`: il browser non lo manda al server. */
export const urlAccesso = (origin: string, codice: string, segreto: string) => `${origin}/entra#c=${codice}.${segreto}`;

/** Filtro «nome o codice contiene…». Restano solo lettere, numeri, spazi, apostrofi, punti e trattini. */
export function filtroTesto(testo: string): string | null {
  const pulito = testo.replace(/[^\p{L}\p{M}\p{N} '’.-]/gu, '').trim();
  return pulito ? `nome.ilike."%${pulito}%",codice.ilike."%${pulito}%"` : null;
}

type Riga = { user_id: string; nome: string; codice: string; residenze: { palazzine: { nome: string } }[] };

/** Cerca nel database e non nel browser: con 180 palazzine i residenti sono migliaia. */
export async function cercaResidenti(testo: string, palazzina_id: string): Promise<{ residenti: ResidenteStudio[]; altri: boolean }> {
  // `filtro` serve solo a scegliere chi; `residenze` elenca comunque tutte le sue palazzine.
  const colonne = `user_id, nome, codice, residenze(palazzine(nome))${palazzina_id ? ', filtro:residenze!inner(palazzina_id)' : ''}`;
  let query = supabase.from('profili').select(colonne).eq('ruolo', 'residente');
  if (palazzina_id) query = query.eq('filtro.palazzina_id', palazzina_id);
  const filtro = filtroTesto(testo);
  if (filtro) query = query.or(filtro);
  const { data, error } = await query.order('nome').limit(MAX_RISULTATI + 1); // uno in più: dice se ce ne sono altri
  if (error) throw error;
  const righe = data as unknown as Riga[];
  return {
    residenti: righe.slice(0, MAX_RISULTATI).map(({ residenze, ...r }) => ({ ...r, palazzine: residenze.map((x) => x.palazzine.nome).sort() })),
    altri: righe.length > MAX_RISULTATI,
  };
}

/** Il database crea il segreto, spegne quello vecchio e chiude le sessioni aperte. Si può leggere solo adesso. */
export async function rigeneraCodice(user_id: string): Promise<string> {
  const { data, error } = await supabase.rpc('rigenera_codice', { p_user: user_id });
  if (error) throw error;
  return data;
}
