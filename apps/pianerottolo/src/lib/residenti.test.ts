import { describe, expect, test } from 'vitest';
import { parseCodiceQR } from './accesso';
import { filtroTesto, urlAccesso } from './residenti';

test('urlAccesso: il segreto sta dopo # e la pagina di ingresso lo sa rileggere', () => {
  const url = urlAccesso('https://app.esempio.it', 'ROSSI01', 'abc123');
  expect(url).toBe('https://app.esempio.it/entra#c=ROSSI01.abc123');
  expect(parseCodiceQR(new URL(url).hash)).toEqual({ codice: 'ROSSI01', segreto: 'abc123' });
});

describe('filtroTesto: cerca per nome o codice', () => {
  test('testo normale, accenti e apostrofi compresi', () => {
    expect(filtroTesto("  D'Amicò ")).toBe(`nome.ilike."%D'Amicò%",codice.ilike."%D'Amicò%"`);
  });
  test('vuoto → nessun filtro', () => expect(filtroTesto('   ')).toBeNull());
  test('i simboli della query non passano: cercare «a,b)%"» non cambia il filtro', () => {
    expect(filtroTesto('a,b)%"\\')).toBe('nome.ilike."%ab%",codice.ilike."%ab%"');
  });
});
