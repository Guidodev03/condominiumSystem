/**
 * Che cosa può contenere un campo mentre lo si scrive. Serve a chi compila: il controllo
 * che conta lo rifà il server (prova.ts), perché una richiesta può arrivare anche senza la pagina.
 */
export type Regola = 'cifre' | 'telefono' | 'nome';

/** I caratteri di troppo in un valore. Il + del telefono è ammesso solo davanti. */
const estranei: Record<Regola, (s: string) => number> = {
  cifre: (s) => s.replace(/\d/g, '').length,
  telefono: (s) => s.replace(/^\+/, '').replace(/[\d ]/g, '').length,
  nome: (s) => s.replace(/[\p{L}\p{M} '’.-]/gu, '').length,
};

export const SPIEGAZIONE: Record<Regola, string> = {
  cifre: 'Qui vanno solo cifre, senza punti né virgole.',
  telefono: 'Qui vanno solo cifre, con il + davanti se serve il prefisso.',
  nome: 'Qui vanno solo lettere.',
};

export const rispetta = (regola: Regola, s: string) => estranei[regola](s) === 0;

/**
 * Dopo un tasto o un incolla. Se arriva un carattere che non va, resta il valore di prima,
 * intero: «240,50» non deve diventare 24050. Cancellare va sempre bene, anche da un valore già sbagliato.
 */
export function filtra(regola: Regola, prima: string, dopo: string): { valore: string; rifiutato: boolean } {
  // I separatori di un numero incollato («333-123.45.67») si possono togliere senza cambiarne il senso.
  const pulito = regola === 'telefono' ? dopo.replace(/[().\-/]/g, '') : dopo;
  const rifiutato = estranei[regola](pulito) > estranei[regola](prima);
  return rifiutato ? { valore: prima, rifiutato } : { valore: pulito, rifiutato };
}
