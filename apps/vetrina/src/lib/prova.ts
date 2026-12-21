import { rispetta } from './campi';

export type RichiestaProva = { nome: string; studio: string; n_condomini: number; telefono: string };
export type EsitoValidazione = { ok: true; dati: RichiestaProva } | { ok: false; errori: Record<string, string> };

const MAX_NOME = 100;
const MAX_CONDOMINI = 10_000;

/** Solo cifre, con un eventuale «+» davanti; `null` se non può essere un telefono. */
export function normalizzaTelefono(s: string): string | null {
  const pulito = s.replace(/[\s().\-/]/g, '').replace(/^00/, '+');
  return /^\+?\d{6,15}$/.test(pulito) ? pulito : null;
}

export function validaRichiesta(form: FormData): EsitoValidazione {
  const leggi = (campo: string) => String(form.get(campo) ?? '').trim();
  const nome = leggi('nome');
  const studio = leggi('studio');
  const scritto = leggi('n_condomini');
  const n_condomini = /^\d+$/.test(scritto) ? Number(scritto) : 0;
  const telefono = normalizzaTelefono(leggi('telefono'));

  const errori: Record<string, string> = {};
  if (!nome) errori.nome = 'Scrivi il tuo nome.';
  else if (nome.length > MAX_NOME) errori.nome = `Il nome è troppo lungo: al massimo ${MAX_NOME} caratteri.`;
  else if (!rispetta('nome', nome)) errori.nome = 'Scrivi il nome solo con lettere.';
  if (!studio) errori.studio = 'Scrivi il nome del tuo studio.';
  else if (studio.length > MAX_NOME) errori.studio = `Il nome dello studio è troppo lungo: al massimo ${MAX_NOME} caratteri.`;
  if (n_condomini < 1 || n_condomini > MAX_CONDOMINI) errori.n_condomini = 'Scrivi quanti condomini amministri, in cifre: per esempio 72.';
  if (!telefono) errori.telefono = 'Scrivi un numero di telefono a cui richiamarti: per esempio 333 1234567.';

  return Object.keys(errori).length ? { ok: false, errori } : { ok: true, dati: { nome, studio, n_condomini, telefono: telefono! } };
}
