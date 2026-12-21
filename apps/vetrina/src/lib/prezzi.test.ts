import { describe, expect, test } from 'vitest';
import { euro, fasciaPer, paragrafi } from './prezzi';

describe('fasciaPer', () => {
  test.each([
    [1, 'fino_50'], [50, 'fino_50'],
    [51, '51_150'], [150, '51_150'],
    [151, 'oltre_150'], [4000, 'oltre_150'],
  ])('%i condomini → %s', (n, fascia) => expect(fasciaPer(n)).toBe(fascia));

  test.each([0, -3, 2.5, Number.NaN])('%d non è un numero di condomini', (n) => expect(fasciaPer(n)).toBeNull());
});

test('euro scrive il prezzo come nell’anteprima dello studio', () => {
  expect(euro(90)).toBe('90 €');
});

test('una riga vuota comincia un nuovo paragrafo', () => {
  expect(paragrafi('Uno.\nAncora uno.\n\n \nDue.\n')).toEqual(['Uno.\nAncora uno.', 'Due.']);
  expect(paragrafi('Uno.\r\n\r\nDue.')).toEqual(['Uno.', 'Due.']);
});
