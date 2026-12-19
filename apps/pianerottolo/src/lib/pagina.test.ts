import { describe, expect, test } from 'vitest';
import { avvisoPrezzi, erroriPagina, leggiPrezzo, messaggioSalvato, validaPagina, type PaginaPubblica } from './pagina';

const valida: PaginaPubblica = {
  testo: 'Sono Giancarlo Marelli.',
  prezzo_fino_50: 90,
  prezzo_51_150: 160,
  prezzo_oltre_150: 240,
  updated_at: '2026-12-15T21:04:00Z',
};

describe('validaPagina', () => {
  test('una pagina valida non ha errori', () => {
    expect(validaPagina(valida)).toEqual([]);
  });

  test.each([
    ['zero', 0],
    ['negativo', -5],
    ['decimale', 90.5],
    ['vuoto', undefined],
    ['non un numero', Number.NaN],
  ])('prezzo %s: errore in italiano', (_, prezzo) => {
    const errori = validaPagina({ ...valida, prezzo_51_150: prezzo });
    expect(errori).toHaveLength(1);
    expect(errori[0]).toMatch(/da 51 a 150 condomini/);
  });

  test('testo vuoto o di soli spazi: errore', () => {
    expect(validaPagina({ ...valida, testo: '' })).toHaveLength(1);
    expect(validaPagina({ ...valida, testo: '   \n ' })).toHaveLength(1);
  });

  test('testo: 1200 caratteri vanno bene, 1201 no e si dice quanti toglierne', () => {
    expect(validaPagina({ ...valida, testo: 'a'.repeat(1200) })).toEqual([]);
    expect(validaPagina({ ...valida, testo: 'a'.repeat(1201) })).toEqual(['Il testo è troppo lungo: togli 1 carattere (massimo 1200).']);
  });

  test('gli errori sono anche per campo, per scriverli sotto ognuno', () => {
    expect(erroriPagina({ ...valida, testo: '', prezzo_oltre_150: 0 })).toEqual({
      testo: 'Scrivi qualche riga per i colleghi.',
      prezzo_oltre_150: 'Il prezzo per chi ha oltre 150 condomini deve essere più di 0 €.',
    });
  });
});

describe('leggiPrezzo', () => {
  test('cifre, anche con spazi o il simbolo €', () => {
    expect(leggiPrezzo('90')).toBe(90);
    expect(leggiPrezzo(' 160 € ')).toBe(160);
  });
  test('campo vuoto: undefined; centesimi o lettere: NaN', () => {
    expect(leggiPrezzo('')).toBeUndefined();
    expect(leggiPrezzo('90,50')).toBeNaN();
    expect(leggiPrezzo('1.200')).toBeNaN();
    expect(leggiPrezzo('novanta')).toBeNaN();
  });
});

describe('avvisoPrezzi', () => {
  test('nessun avviso se chi ha più condomini paga di più', () => {
    expect(avvisoPrezzi(valida)).toBeNull();
  });
  test('avvisa se una fascia più grande costa meno della precedente', () => {
    expect(avvisoPrezzi({ ...valida, prezzo_51_150: 80 })).toBe(
      'Chi ha da 51 a 150 condomini pagherebbe meno di chi ne ha fino a 50 (80 € contro 90 €). Se è voluto, salva pure.',
    );
  });
  test('nessun avviso finché i prezzi non sono validi', () => {
    expect(avvisoPrezzi({ ...valida, prezzo_51_150: undefined })).toBeNull();
  });
});

test('messaggioSalvato: ora italiana, anche d’inverno e d’estate', () => {
  expect(messaggioSalvato('2026-12-15T21:04:00Z')).toBe('Salvato alle 22:04 — è già online');
  expect(messaggioSalvato('2026-07-01T06:30:00Z')).toBe('Salvato alle 08:30 — è già online');
});
