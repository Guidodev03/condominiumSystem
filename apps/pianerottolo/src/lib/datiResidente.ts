import { eliminaFotoInLista } from './pulizia';
import type { ResidenteStudio } from './residenti';
import { etichettaStato, type Segnalazione } from './segnalazioni';
import { supabase } from './supabase';

type SegnalazioneFascicolo = Omit<Segnalazione, 'id'> & { palazzina: string; foto: string[] };
export type Fascicolo = { nome: string; codice: string; palazzine: string[]; segnalazioni: SegnalazioneFascicolo[] };

const SPECIALI: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const testo = (s: string) => s.replace(/[&<>"']/g, (c) => SPECIALI[c]);
const giorno = (d: string | Date) => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

/** Un solo file che si apre con un doppio clic e si stampa, con le foto dentro. */
export function fascicoloHTML(f: Fascicolo): string {
  const segnalazioni = f.segnalazioni.map(
    (s) => `<section><h3>${testo(s.descrizione)}</h3>
<p>${testo(s.palazzina)}. Inviata il ${giorno(s.created_at)}. ${testo(etichettaStato(s))}.</p>
${s.foto.map((url, i) => `<img src="${testo(url)}" alt="Foto ${i + 1}">`).join('\n')}</section>`,
  );
  return `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><title>Dati di ${testo(f.nome)}</title>
<style>body{font:18px/1.5 system-ui,sans-serif;max-width:44rem;margin:2rem auto;padding:0 1rem;color:#171a21}img{max-width:100%;margin:.5rem 0}section{border-top:1px solid #bbb;break-inside:avoid}</style></head>
<body><h1>I dati di ${testo(f.nome)}</h1>
<p>Dati personali presenti nel Pianerottolo il ${giorno(new Date())}.</p>
<ul><li>Nome: ${testo(f.nome)}</li><li>Codice residente: ${testo(f.codice)}</li><li>Palazzine: ${f.palazzine.map(testo).join(', ')}</li></ul>
<h2>Segnalazioni</h2>
${segnalazioni.join('\n') || '<p>Nessuna segnalazione.</p>'}
</body></html>`;
}

const comeDataURL = (b: Blob) =>
  new Promise<string>((ok, ko) => {
    const lettore = new FileReader();
    lettore.onload = () => ok(lettore.result as string);
    lettore.onerror = () => ko(lettore.error);
    lettore.readAsDataURL(b);
  });

type Riga = Segnalazione & { palazzine: { nome: string }; segnalazione_foto: { storage_path: string }[] };

/** Diritto di accesso (art. 15). Se manca anche una sola foto lancia: un fascicolo incompleto sembrerebbe completo. */
export async function scaricaFascicolo(r: ResidenteStudio): Promise<void> {
  const { data, error } = await supabase
    .from('segnalazioni')
    .select('id, descrizione, stato, created_at, presa_in_carico_at, chiusa_at, palazzine(nome), segnalazione_foto(storage_path)')
    .eq('autore', r.user_id)
    .order('created_at');
  if (error) throw error;

  const segnalazioni: SegnalazioneFascicolo[] = [];
  for (const { id: _, palazzine, segnalazione_foto, ...s } of data as unknown as Riga[]) {
    const foto: string[] = [];
    for (const f of segnalazione_foto) {
      const file = await supabase.storage.from('foto').download(f.storage_path);
      if (file.error) throw file.error;
      foto.push(await comeDataURL(file.data));
    }
    segnalazioni.push({ ...s, palazzina: palazzine.nome, foto });
  }

  const html = fascicoloHTML({ nome: r.nome, codice: r.codice, palazzine: r.palazzine, segnalazioni });
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `dati-${r.codice}.html`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function contaDaSeguire(user_id: string): Promise<number> {
  const { count, error } = await supabase
    .from('segnalazioni')
    .select('id', { count: 'exact', head: true })
    .eq('autore', user_id)
    .neq('stato', 'chiusa');
  if (error) throw error;
  return count ?? 0;
}

const NON_TROVATO = 'P0002';

/** Diritto alla cancellazione (art. 17). Il permesso lo controlla il database: solo il titolare. */
export async function cancellaResidente(user_id: string): Promise<void> {
  const { error } = await supabase.rpc('cancella_residente', { p_user: user_id });
  // Già cancellato: succede riprovando dopo che si era persa solo la risposta.
  if (error && error.code !== NON_TROVATO) throw error;
  // Le foto sono già in lista: se adesso la rete manca, partono alla prossima apertura.
  await eliminaFotoInLista().catch(() => {});
}
