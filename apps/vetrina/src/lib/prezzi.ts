export type Fascia = 'fino_50' | '51_150' | 'oltre_150';

/** Le tre fasce, con gli stessi nomi dell'anteprima nell'area studio. */
export const FASCE: { id: Fascia; nome: string }[] = [
  { id: 'fino_50', nome: 'Fino a 50' },
  { id: '51_150', nome: 'Da 51 a 150' },
  { id: 'oltre_150', nome: 'Oltre 150' },
];

export function fasciaPer(n: number): Fascia | null {
  if (!Number.isInteger(n) || n < 1) return null;
  if (n <= 50) return 'fino_50';
  return n <= 150 ? '51_150' : 'oltre_150';
}

export const euro = (n: number) => `${n.toLocaleString('it-IT')} €`;

/** Una riga vuota nel testo di Marelli comincia un nuovo paragrafo. */
export const paragrafi = (testo: string) => testo.split(/\r?\n\s*\n/).map((p) => p.trim()).filter(Boolean);
