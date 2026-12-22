import type { Palazzina } from './documenti';
import { supabase } from './supabase';

/**
 * Un condominio nuovo in gestione. La RLS lascia aggiungere solo allo studio;
 * il database rifiuta nomi vuoti e un nome già usato (anche con maiuscole diverse).
 */
export async function creaPalazzina(nome: string, indirizzo: string): Promise<Palazzina | 'nome-usato'> {
  const { data, error } = await supabase.from('palazzine').insert({ nome, indirizzo }).select('id, nome').single<Palazzina>();
  if (error?.code === '23505') return 'nome-usato';
  if (error) throw error;
  return data;
}
