import { describe, expect, test, vi } from 'vitest';

vi.mock('./supabase', () => ({ supabase: {} }));
import { quandoArrivata, telefonoLeggibile } from './richieste';

const adesso = new Date('2026-12-19T21:30:00Z'); // 22:30 a Roma

describe('quandoArrivata', () => {
  test.each([
    ['2026-12-19T21:00:00Z', 'Oggi alle 22:00'],
    ['2026-12-18T23:30:00Z', 'Oggi alle 00:30'],
    ['2026-12-18T10:15:00Z', '18 dicembre alle 11:15'],
  ])('%s → %s', (iso, atteso) => expect(quandoArrivata(iso, adesso)).toBe(atteso));
});

test('il telefono si legge a gruppi', () => {
  expect(telefonoLeggibile('+393331234567')).toBe('+39 333 123 4567');
  expect(telefonoLeggibile('3331234567')).toBe('333 123 4567');
  expect(telefonoLeggibile('0303456789')).toBe('030 345 6789');
  expect(telefonoLeggibile('+41791234567')).toBe('+41791234567');
});
