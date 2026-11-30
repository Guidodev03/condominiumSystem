import { describe, expect, test } from 'vitest';
import { emailResidente, parseCodiceQR } from './accesso';

describe('parseCodiceQR: il frammento del link nella lettera', () => {
  test('legge codice e segreto', () => {
    expect(parseCodiceQR('#c=ROSSI01.abc123')).toEqual({ codice: 'ROSSI01', segreto: 'abc123' });
  });

  test('il segreto può contenere trattini (come nei dati demo)', () => {
    expect(parseCodiceQR('#c=ROSSI01.r1-6f1c')).toEqual({ codice: 'ROSSI01', segreto: 'r1-6f1c' });
  });

  test.each(['', '#', '#c=', '#c=ROSSI01', '#c=ROSSI01.', '#c=.abc', '#x=1'])('%j → null', (hash) => {
    expect(parseCodiceQR(hash)).toBeNull();
  });
});

test('emailResidente costruisce la mail sintetica', () => {
  expect(emailResidente('ROSSI01')).toBe('ROSSI01@residenti.pianerottolo.local');
});
