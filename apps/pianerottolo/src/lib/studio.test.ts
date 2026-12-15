import { describe, expect, test } from 'vitest';
import { prossimoStato, quandoArrivata } from './studio';

describe('prossimoStato: una segnalazione va solo avanti', () => {
  test('aperta → presa in carico', () => expect(prossimoStato('aperta')).toBe('presa_in_carico'));
  test('presa in carico → chiusa', () => expect(prossimoStato('presa_in_carico')).toBe('chiusa'));
  test('chiusa → nessun altro stato', () => expect(prossimoStato('chiusa')).toBeNull());
});

describe('quandoArrivata: da quanto aspetta il residente', () => {
  const adesso = new Date(2026, 11, 14, 9, 0);
  test.each([
    ['stesso giorno', new Date(2026, 11, 14, 0, 5), 'Arrivata oggi'],
    ['ieri sera, anche se sono passate meno di 24 ore', new Date(2026, 11, 13, 23, 50), 'Arrivata ieri'],
    ['tre giorni prima', new Date(2026, 11, 11, 18, 0), 'Arrivata 3 giorni fa'],
  ])('%s', (_, data, atteso) => {
    expect(quandoArrivata(data.toISOString(), adesso)).toBe(atteso);
  });
});
