import { describe, expect, test } from 'vitest';
import { etichettaStato } from './segnalazioni';

describe('etichettaStato: lo stato della segnalazione in parole', () => {
  test('aperta', () => {
    expect(etichettaStato({ stato: 'aperta', presa_in_carico_at: null, chiusa_at: null })).toBe('Aperta');
  });
  test('presa in carico, con la data', () => {
    expect(etichettaStato({ stato: 'presa_in_carico', presa_in_carico_at: '2026-12-03T09:15:00Z', chiusa_at: null })).toBe(
      'Presa in carico il 3 dicembre 2026',
    );
  });
  test('chiusa, con la data', () => {
    expect(
      etichettaStato({ stato: 'chiusa', presa_in_carico_at: '2026-12-03T09:15:00Z', chiusa_at: '2026-12-10T16:00:00Z' }),
    ).toBe('Chiusa il 10 dicembre 2026');
  });
});
