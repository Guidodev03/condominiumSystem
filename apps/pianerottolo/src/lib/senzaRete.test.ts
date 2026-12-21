import { beforeEach, describe, expect, test, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

// Un Supabase finto: decide il test se c'è rete, chi è entrato e cosa risponde il database.
const getSession = vi.fn();
const leggiProfilo = vi.fn();
const leggiPalazzine = vi.fn();
let suEvento: (evento: string) => void = () => {};

vi.mock('./supabase', () => ({
  supabase: {
    auth: {
      getSession: () => getSession(),
      onAuthStateChange: (f: (evento: string) => void) => {
        suEvento = f;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
    from: (tabella: string) => ({
      select: () =>
        tabella === 'profili'
          ? { eq: () => ({ maybeSingle: () => leggiProfilo() }) }
          : { order: () => leggiPalazzine() },
    }),
  },
}));

import { caricaProfilo } from './accesso';
import { palazzineSalvate, profiloSalvato } from './memoria';
import { caricaPalazzineMie } from './segnalazioni';
import { useProfilo } from './useProfilo';

const ROSSI = { user_id: 'u-rossi', codice: 'ROSSI01', nome: 'Maria Rossi', ruolo: 'residente' as const };
const SARA = { user_id: 'u-sara', codice: null, nome: 'Sara', ruolo: 'dipendente' as const };
const MILANO = { id: 'p-milano', nome: 'Condominio Via Milano 12' };
const RETE = { message: 'TypeError: Failed to fetch' };

const entrato = (uid: string) => getSession.mockResolvedValue({ data: { session: { user: { id: uid } } }, error: null });
const uscito = () => getSession.mockResolvedValue({ data: { session: null }, error: null });
// Dopo un'ora l'accesso va rinnovato: senza rete Supabase risponde «nessuna sessione» PIÙ un errore.
const nonRinnovabile = () => getSession.mockResolvedValue({ data: { session: null }, error: RETE });

/** Una visita con la rete: lascia profilo e palazzine sul telefono. */
async function visitaConRete(profilo: typeof ROSSI | typeof SARA = ROSSI) {
  entrato(profilo.user_id);
  leggiProfilo.mockResolvedValue({ data: profilo, error: null });
  leggiPalazzine.mockResolvedValue({ data: [MILANO], error: null });
  await caricaProfilo();
  await caricaPalazzineMie();
}

beforeEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
});

describe('caricaProfilo senza rete', () => {
  test('il database non risponde → il profilo salvato', async () => {
    await visitaConRete();
    leggiProfilo.mockResolvedValue({ data: null, error: RETE });
    expect(await caricaProfilo()).toEqual(ROSSI);
  });

  test('accesso scaduto da rinnovare → il profilo salvato', async () => {
    await visitaConRete();
    nonRinnovabile();
    expect(await caricaProfilo()).toEqual(ROSSI);
  });

  test('è entrata un’altra persona → mai il profilo di quella prima', async () => {
    await visitaConRete();
    entrato('u-bianchi');
    leggiProfilo.mockResolvedValue({ data: null, error: RETE });
    expect(await caricaProfilo()).toBeNull();
  });

  test('uscito, o codice rigenerato → null, e dal telefono sparisce tutto', async () => {
    await visitaConRete();
    uscito();
    expect(await caricaProfilo()).toBeNull();
    expect(profiloSalvato()).toBeNull();
    expect(palazzineSalvate()).toBeNull();
  });

  test('residente cancellato dallo studio → null, e dal telefono sparisce tutto', async () => {
    await visitaConRete();
    leggiProfilo.mockResolvedValue({ data: null, error: null });
    expect(await caricaProfilo()).toBeNull();
    expect(profiloSalvato()).toBeNull();
  });

  test('il personale dello studio non si salva sul dispositivo', async () => {
    await visitaConRete();
    await visitaConRete(SARA);
    expect(profiloSalvato()).toBeNull();
    expect(palazzineSalvate()).toBeNull();
  });

  test('dati salvati rovinati → come se non ci fossero', () => {
    localStorage.setItem('pianerottolo-residente', '{rotto');
    expect(profiloSalvato()).toBeNull();
  });
});

describe('caricaPalazzineMie', () => {
  test('con la rete salva le palazzine sul telefono', async () => {
    await visitaConRete();
    expect(palazzineSalvate()).toEqual([MILANO]);
  });

  test('una risposta vuota senza accesso valido non cancella quelle salvate', async () => {
    await visitaConRete();
    nonRinnovabile(); // la richiesta parte come anonimo e la RLS risponde «niente»
    leggiPalazzine.mockResolvedValue({ data: [], error: null });
    await expect(caricaPalazzineMie()).rejects.toBeTruthy();
    expect(palazzineSalvate()).toEqual([MILANO]);
  });
});

describe('useProfilo', () => {
  test('mostra subito il profilo salvato, senza aspettare la rete', async () => {
    await visitaConRete();
    getSession.mockReturnValue(new Promise(() => {})); // la rete non risponde mai
    const { result } = renderHook(() => useProfilo());
    expect(result.current).toEqual({ profilo: ROSSI, caricamento: false });
  });

  test('quando l’accesso non vale più, esce', async () => {
    await visitaConRete();
    const { result } = renderHook(() => useProfilo());
    await act(async () => {});
    uscito();
    act(() => suEvento('SIGNED_OUT'));
    await waitFor(() => expect(result.current.profilo).toBeNull());
  });

  test('senza niente di salvato, quando torna la rete riprova da solo', async () => {
    entrato(ROSSI.user_id);
    leggiProfilo.mockResolvedValue({ data: null, error: RETE });
    const { result } = renderHook(() => useProfilo());
    await waitFor(() => expect(result.current).toEqual({ profilo: null, caricamento: false }));
    leggiProfilo.mockResolvedValue({ data: ROSSI, error: null });
    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(result.current.profilo).toEqual(ROSSI));
  });

  test('una risposta vecchia arrivata tardi non copre quella nuova', async () => {
    await visitaConRete();
    let vecchia: (v: unknown) => void = () => {};
    getSession.mockReturnValueOnce(new Promise((r) => (vecchia = r)));
    const { result } = renderHook(() => useProfilo());
    uscito();
    act(() => suEvento('SIGNED_OUT'));
    await waitFor(() => expect(result.current.profilo).toBeNull());
    await act(async () => vecchia({ data: { session: { user: { id: ROSSI.user_id } } }, error: null }));
    expect(result.current.profilo).toBeNull();
  });
});
