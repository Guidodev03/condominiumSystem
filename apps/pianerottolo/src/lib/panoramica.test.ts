import { describe, expect, test, vi } from 'vitest';

vi.mock('./supabase', () => ({ supabase: {} }));
import { ultimeSettimane } from './panoramica';

// Date locali, non UTC: le settimane sono quelle del calendario di chi guarda.
const giorno = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours()];

describe('ultimeSettimane', () => {
  test('la domenica sera appartiene ancora alla settimana cominciata lunedì', () => {
    const s = ultimeSettimane(new Date(2026, 11, 20, 22, 0), 2);
    expect(s.map((x) => x.etichetta)).toEqual(['7 dic', '14 dic']);
    expect(giorno(s[1].da)).toEqual([2026, 12, 14, 0]);
    expect(giorno(s[1].a)).toEqual([2026, 12, 21, 0]);
  });

  test('il lunedì a mezzanotte comincia una settimana nuova', () => {
    expect(ultimeSettimane(new Date(2026, 11, 21, 0, 0), 1)[0].etichetta).toBe('21 dic');
  });

  test('con il cambio dell’ora le settimane restano attaccate e cominciano a mezzanotte', () => {
    const s = ultimeSettimane(new Date(2026, 10, 4, 9, 0), 8); // l’ora cambia il 25 ottobre
    expect(s).toHaveLength(8);
    for (const x of s) expect([x.da.getDay(), x.da.getHours()]).toEqual([1, 0]);
    for (let i = 1; i < s.length; i++) expect(s[i].da).toEqual(s[i - 1].a);
  });
});
