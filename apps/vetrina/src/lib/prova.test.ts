import { describe, expect, test } from 'vitest';
import { normalizzaTelefono, validaRichiesta } from './prova';

const modulo = (campi: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campi)) f.set(k, v);
  return f;
};
const giusto = { nome: 'Paola Neri', studio: 'Studio Neri', n_condomini: '72', telefono: '+39 333 1234567' };

describe('normalizzaTelefono', () => {
  test.each([
    ['+39 333 1234567', '+393331234567'],
    ['333-1234567', '3331234567'],
    ['0303456789', '0303456789'],
    ['(030) 345.67.89', '0303456789'],
    ['0039 333 1234567', '+393331234567'],
  ])('%s → %s', (scritto, atteso) => expect(normalizzaTelefono(scritto)).toBe(atteso));

  test.each(['ciao', '12345', '', '1234567890123456', 'chiamami al 3331234567', '333+1234567'])('«%s» non è un telefono', (s) =>
    expect(normalizzaTelefono(s)).toBeNull(),
  );
});

describe('validaRichiesta', () => {
  test('dati giusti: puliti e pronti da salvare', () => {
    expect(validaRichiesta(modulo({ ...giusto, nome: '  Paola Neri ' }))).toEqual({
      ok: true,
      dati: { nome: 'Paola Neri', studio: 'Studio Neri', n_condomini: 72, telefono: '+393331234567' },
    });
  });

  test('campi vuoti o mancanti: un messaggio per ogni campo', () => {
    for (const f of [modulo({}), modulo({ nome: ' ', studio: '', n_condomini: '', telefono: '' })]) {
      const r = validaRichiesta(f);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(Object.keys(r.errori)).toEqual(['nome', 'studio', 'n_condomini', 'telefono']);
        expect(r.errori.nome).toMatch(/Scrivi/);
      }
    }
  });

  test.each(['0', '-3', '2.5', 'tanti', '1e3', '99999999999'])('«%s» condomini → errore', (n) => {
    const r = validaRichiesta(modulo({ ...giusto, n_condomini: n }));
    expect(r.ok ? [] : Object.keys(r.errori)).toEqual(['n_condomini']);
  });

  test('un nome lunghissimo non passa', () => {
    const r = validaRichiesta(modulo({ ...giusto, nome: 'a'.repeat(101) }));
    expect(r.ok ? [] : Object.keys(r.errori)).toEqual(['nome']);
  });

  // Il filtro del modulo gira nel browser: chi manda la richiesta senza la pagina (curl) passa di qui.
  test.each(['Paola 2', 'Paola <script>', 'http://spam.example'])('nome «%s» → errore', (nome) => {
    const r = validaRichiesta(modulo({ ...giusto, nome }));
    expect(r.ok ? {} : r.errori).toEqual({ nome: 'Scrivi il nome solo con lettere.' });
  });

  test.each(["Maria D'Amico-Rossi", 'Nicolò Bianchi Jr.'])('nome «%s» va bene', (nome) => {
    expect(validaRichiesta(modulo({ ...giusto, nome })).ok).toBe(true);
  });
});
