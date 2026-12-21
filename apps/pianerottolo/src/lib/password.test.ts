import { describe, expect, test } from 'vitest';
import { erroriPassword, esitoSalvataggio, problemaLink } from './password';

describe('erroriPassword', () => {
  test.each([
    ['lunga-abbastanza', 'lunga-abbastanza', {}],
    ['123456789', '123456789', { nuova: 'La password deve avere almeno 10 caratteri.' }],
    ['', '', { nuova: 'La password deve avere almeno 10 caratteri.' }],
    ['lunga-abbastanza', 'lunga-abbastanzA', { ripetuta: 'Le due password non sono uguali.' }],
    ['spazi va bene ', 'spazi va bene ', {}], // gli spazi fanno parte della password: niente trim
  ])('«%s» / «%s»', (nuova, ripetuta, atteso) => expect(erroriPassword(nuova, ripetuta)).toEqual(atteso));
});

describe('problemaLink: cosa dice il frammento con cui Auth rimanda qui', () => {
  test.each([
    ['', null],
    ['#access_token=abc&type=recovery', null],
    ['#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired', 'scaduto'],
    ['#error=server_error&error_description=Qualcosa', 'non-valido'],
  ])('«%s» → %s', (hash, atteso) => expect(problemaLink(hash)).toBe(atteso));
});

describe('esitoSalvataggio: la risposta di updateUser', () => {
  test.each([
    [null, 'ok'],
    [{ code: 'same_password', status: 422 }, 'uguale'],
    [{ code: 'weak_password', status: 422 }, 'debole'],
    [{ code: 'session_not_found', status: 403 }, 'link-scaduto'],
    [{ status: 401 }, 'link-scaduto'],
    [{ status: 0 }, 'rete'], // fetch fallita: Supabase la segnala con status 0
    [{ status: 500 }, 'rete'],
  ])('%j → %s', (errore, atteso) => expect(esitoSalvataggio(errore)).toBe(atteso));
});
