import { describe, expect, test } from 'vitest';
import { filtra } from './campi';

// [valore prima, valore dopo il tasto o l'incolla, valore che resta, rifiutato]
describe('filtra', () => {
  test.each([
    ['', '7', '7', false],
    ['72', '7', '7', false], // cancellare va sempre bene
    ['7', '7a', '7', true],
    ['24', '240,50', '24', true], // incollare «240,50» non deve diventare 24050
    ['', '1.200', '', true],
    ['', '-3', '', true],
    ['7a', '7', '7', false], // da un valore già sbagliato (rimandato dal server) si può sempre cancellare
  ])('cifre: «%s» → «%s» resta «%s»', (prima, dopo, resta, rifiutato) =>
    expect(filtra('cifre', prima, dopo)).toEqual({ valore: resta, rifiutato }),
  );

  test.each([
    ['', '+39 333', '+39 333', false],
    ['', '333-123.45(67)/8', '33312345678', false], // i separatori di chi incolla si tolgono e basta
    ['+39', '+39a', '+39', true],
    ['333', '333+', '333', true], // il + va solo davanti
    ['', '++39', '', true],
    ['', 'chiamami', '', true],
    ['333abc', '333ab', '333ab', false],
  ])('telefono: «%s» → «%s» resta «%s»', (prima, dopo, resta, rifiutato) =>
    expect(filtra('telefono', prima, dopo)).toEqual({ valore: resta, rifiutato }),
  );

  test.each([
    ['', "D'Amico-Rossi", "D'Amico-Rossi", false],
    ['', 'Nicolò Bianchi Jr.', 'Nicolò Bianchi Jr.', false],
    ['', 'Anna D’Urso', 'Anna D’Urso', false],
    ['Mario', 'Mario2', 'Mario', true],
    ['Ann', 'Ann@', 'Ann', true],
  ])('nome: «%s» → «%s» resta «%s»', (prima, dopo, resta, rifiutato) =>
    expect(filtra('nome', prima, dopo)).toEqual({ valore: resta, rifiutato }),
  );
});
