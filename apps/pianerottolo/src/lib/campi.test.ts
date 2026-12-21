import { describe, expect, test } from 'vitest';
import { filtra } from './campi';

// [valore prima, valore dopo il tasto o l'incolla, valore che resta, rifiutato]
describe('filtra', () => {
  test.each([
    ['', '9', '9', false],
    ['90', '9', '9', false], // cancellare va sempre bene
    ['9', '9e', '9', true],
    ['240', '240,50', '240', true], // «240,50» non deve diventare 24050
    ['', '1.200', '', true],
    ['9e', '9', '9', false], // da un valore già sbagliato si può sempre cancellare
  ])('cifre: «%s» → «%s» resta «%s»', (prima, dopo, resta, rifiutato) =>
    expect(filtra('cifre', prima, dopo)).toEqual({ valore: resta, rifiutato }),
  );

  test.each([
    ['', "Maria D'Amico-Rossi", "Maria D'Amico-Rossi", false],
    ['', 'Nicolò Bianchi', 'Nicolò Bianchi', false],
    ['Maria', 'Maria3', 'Maria', true],
    ['Maria', 'Maria <b>', 'Maria', true],
  ])('nome: «%s» → «%s» resta «%s»', (prima, dopo, resta, rifiutato) =>
    expect(filtra('nome', prima, dopo)).toEqual({ valore: resta, rifiutato }),
  );
});
