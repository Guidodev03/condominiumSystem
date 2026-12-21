/**
 * Che cosa può contenere un campo mentre lo si scrive. Serve a chi compila: i controlli
 * che contano restano quelli del modulo e del database.
 */
export type Regola = 'cifre' | 'nome';

/** I caratteri di troppo in un valore. */
const estranei: Record<Regola, (s: string) => number> = {
  cifre: (s) => s.replace(/\d/g, '').length,
  nome: (s) => s.replace(/[\p{L}\p{M} '’.-]/gu, '').length,
};

export const SPIEGAZIONE: Record<Regola, string> = {
  cifre: 'Qui vanno solo cifre, senza punti né virgole.',
  nome: 'Qui vanno solo lettere.',
};

/**
 * Dopo un tasto o un incolla. Se arriva un carattere che non va, resta il valore di prima,
 * intero: «240,50» non deve diventare 24050. Cancellare va sempre bene, anche da un valore già sbagliato.
 */
export function filtra(regola: Regola, prima: string, dopo: string): { valore: string; rifiutato: boolean } {
  const rifiutato = estranei[regola](dopo) > estranei[regola](prima);
  return { valore: rifiutato ? prima : dopo, rifiutato };
}
