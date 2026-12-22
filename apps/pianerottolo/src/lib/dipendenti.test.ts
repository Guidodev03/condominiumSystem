import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const supabase = vi.hoisted(() => ({ rpc: vi.fn(), auth: { resetPasswordForEmail: vi.fn() } }));
vi.mock('./supabase', () => ({ supabase }));

import { caricaStaff, invitaDipendente, reinviaInvito, rimuoviDipendente } from './dipendenti';

const DOVE = `${window.location.origin}/studio/password`;

beforeEach(() => {
  supabase.rpc.mockResolvedValue({ data: 'u7', error: null });
  supabase.auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
});
afterEach(() => vi.resetAllMocks());

describe('invitaDipendente', () => {
  test('crea la persona e le manda l’email che porta a «Imposta la password»', async () => {
    expect(await invitaDipendente('Carla Neri', 'carla@studio.it')).toBe('invitato');
    expect(supabase.rpc).toHaveBeenCalledWith('crea_dipendente', { p_nome: 'Carla Neri', p_email: 'carla@studio.it' });
    expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('carla@studio.it', { redirectTo: DOVE });
  });

  test('un’email già nel Pianerottolo non crea nessuno e non manda niente', async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: { code: '23505', message: 'esiste già' } });
    expect(await invitaDipendente('Carla Neri', 'carla@studio.it')).toBe('email-usata');
    expect(supabase.auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  test('se l’email non parte la persona resta creata: lo dice, invece di fallire', async () => {
    supabase.auth.resetPasswordForEmail.mockResolvedValue({ data: null, error: { status: 429, message: 'troppe email' } });
    expect(await invitaDipendente('Carla Neri', 'carla@studio.it')).toBe('senza-email');
  });

  test('senza conferma dal database è un errore', async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: { message: 'Failed to fetch' } });
    await expect(invitaDipendente('Carla Neri', 'carla@studio.it')).rejects.toBeTruthy();
  });
});

test('reinviaInvito manda di nuovo la stessa email e segnala se non parte', async () => {
  await reinviaInvito('carla@studio.it');
  expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('carla@studio.it', { redirectTo: DOVE });
  supabase.auth.resetPasswordForEmail.mockResolvedValue({ data: null, error: { status: 429 } });
  await expect(reinviaInvito('carla@studio.it')).rejects.toBeTruthy();
});

test('caricaStaff restituisce le persone dello studio così come arrivano dal database', async () => {
  const righe = [{ user_id: 'u2', nome: 'Giancarlo', ruolo: 'titolare', email: 'g@studio.it', ultimo_accesso: '2026-12-20T09:00:00Z' }];
  supabase.rpc.mockResolvedValue({ data: righe, error: null });
  expect(await caricaStaff()).toEqual(righe);
  expect(supabase.rpc).toHaveBeenCalledWith('elenco_staff');
});

test('rimuoviDipendente chiama il database e segnala se non riesce', async () => {
  supabase.rpc.mockResolvedValue({ data: null, error: null });
  await rimuoviDipendente('u7');
  expect(supabase.rpc).toHaveBeenCalledWith('rimuovi_dipendente', { p_user: 'u7' });
  supabase.rpc.mockResolvedValue({ data: null, error: { code: 'P0002' } });
  await expect(rimuoviDipendente('u7')).rejects.toBeTruthy();
});
