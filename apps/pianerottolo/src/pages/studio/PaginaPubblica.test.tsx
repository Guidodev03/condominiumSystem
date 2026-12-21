import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { PaginaPubblica as Pagina } from '../../lib/pagina';

const caricaPagina = vi.fn();
const salvaPagina = vi.fn();
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('sonner', () => ({ toast }));
vi.mock('../../lib/pagina', async (originale) => ({
  ...(await originale<typeof import('../../lib/pagina')>()),
  caricaPagina: (...a: unknown[]) => caricaPagina(...a),
  salvaPagina: (...a: unknown[]) => salvaPagina(...a),
}));

import PaginaPubblica from './PaginaPubblica';

const salvata: Pagina = {
  testo: 'Sono Giancarlo Marelli.',
  prezzo_fino_50: 90,
  prezzo_51_150: 160,
  prezzo_oltre_150: 240,
  updated_at: '2026-12-10T09:15:00Z',
};

beforeEach(() => {
  caricaPagina.mockResolvedValue(salvata);
  salvaPagina.mockImplementation(async (p: Omit<Pagina, 'updated_at'>) => ({ ...p, updated_at: '2026-12-15T21:04:00Z' }));
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const campo = (nome: RegExp) => screen.getByLabelText(nome) as HTMLInputElement;
const scrivi = (nome: RegExp, valore: string) => fireEvent.change(campo(nome), { target: { value: valore } });
const salva = () => fireEvent.click(screen.getByRole('button', { name: 'Salva' }));
const anteprima = () => within(screen.getByRole('region', { name: /Come la vede un collega/ }));
const pronta = async () => {
  render(<PaginaPubblica />);
  await waitFor(() => expect(campo(/Testo/).value).toBe('Sono Giancarlo Marelli.'));
};

describe('Pagina pubblica', () => {
  test('carica testo e prezzi salvati e dice quando è stata salvata l’ultima volta', async () => {
    await pronta();
    expect(campo(/Fino a 50/).value).toBe('90');
    expect(campo(/Da 51 a 150/).value).toBe('160');
    expect(campo(/Oltre 150/).value).toBe('240');
    expect(campo(/Fino a 50/).getAttribute('inputmode')).toBe('numeric');
    expect(screen.getByText(/Ultimo salvataggio: 10 dicembre alle 10:15/)).toBeTruthy();
  });

  test('salva i prezzi come numeri e il testo senza spazi in fondo, poi lo dice con l’ora', async () => {
    await pronta();
    scrivi(/Da 51 a 150/, '175');
    scrivi(/Testo/, 'Nuovo testo.  ');
    salva();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Salvato alle 22:04 — è già online'));
    expect(salvaPagina).toHaveBeenCalledWith({ testo: 'Nuovo testo.', prezzo_fino_50: 90, prezzo_51_150: 175, prezzo_oltre_150: 240 });
    expect(screen.getByText(/Ultimo salvataggio: oggi alle 22:04|Ultimo salvataggio: 15 dicembre alle 22:04/)).toBeTruthy();
  });

  test('dati sbagliati: errore sotto ogni campo, focus sul primo, niente salvataggio', async () => {
    await pronta();
    scrivi(/Testo/, '  ');
    scrivi(/Oltre 150/, '');
    salva();
    expect(await screen.findByText('Scrivi qualche riga per i colleghi.')).toBeTruthy();
    expect(screen.getByText('Scrivi il prezzo per chi ha oltre 150 condomini.')).toBeTruthy();
    expect(campo(/Oltre 150/).getAttribute('aria-invalid')).toBe('true');
    await waitFor(() => expect(document.activeElement).toBe(campo(/Testo/)));
    expect(salvaPagina).not.toHaveBeenCalled();
  });

  test('in un prezzo lettere, punti e virgole non entrano, e lo dice', async () => {
    await pronta();
    scrivi(/Oltre 150/, '240,50');
    expect(campo(/Oltre 150/).value).toBe('240');
    expect(screen.getByText('Qui vanno solo cifre, senza punti né virgole.')).toBeTruthy();
    // Resta mentre si continua a scrivere (non lampeggia) e sparisce uscendo dal campo.
    scrivi(/Oltre 150/, '250');
    expect(campo(/Oltre 150/).value).toBe('250');
    expect(screen.getByText('Qui vanno solo cifre, senza punti né virgole.')).toBeTruthy();
    fireEvent.blur(campo(/Oltre 150/));
    expect(screen.queryByText('Qui vanno solo cifre, senza punti né virgole.')).toBeNull();
    expect(campo(/Oltre 150/).maxLength).toBe(5);
  });

  test('l’errore di un campo sparisce appena lo si corregge', async () => {
    await pronta();
    scrivi(/Fino a 50/, '0');
    salva();
    await screen.findByText(/deve essere più di 0 €/);
    scrivi(/Fino a 50/, '95');
    expect(screen.queryByText(/deve essere più di 0 €/)).toBeNull();
    expect(campo(/Fino a 50/).getAttribute('aria-invalid')).toBeNull();
  });

  test('rete caduta: lo dice e non perde quello che si è scritto', async () => {
    salvaPagina.mockRejectedValue(new Error('rete'));
    await pronta();
    scrivi(/Fino a 50/, '99');
    salva();
    const avviso = await screen.findByRole('alert');
    expect(avviso.textContent).toMatch(/non salvata/i);
    await waitFor(() => expect(document.activeElement).toBe(avviso));
    expect(campo(/Fino a 50/).value).toBe('99');
    expect(toast.success).not.toHaveBeenCalled();
  });

  test('avvisa, senza bloccare, se chi ha più condomini pagherebbe meno', async () => {
    await pronta();
    scrivi(/Da 51 a 150/, '80');
    expect(screen.getByRole('status').textContent).toMatch(/pagherebbe meno/);
    salva();
    await waitFor(() => expect(salvaPagina).toHaveBeenCalledOnce());
  });

  test('il contatore dice quanti caratteri restano', async () => {
    await pronta();
    scrivi(/Testo/, 'a'.repeat(1150));
    expect(screen.getByText('Ancora 50 caratteri')).toBeTruthy();
    scrivi(/Testo/, 'a'.repeat(1203));
    expect(screen.getByText('3 caratteri di troppo')).toBeTruthy();
  });

  test('anteprima: mostra il testo e un prezzo alla volta, quello della fascia che si sta scrivendo', async () => {
    await pronta();
    expect(anteprima().getByText('Sono Giancarlo Marelli.')).toBeTruthy();
    fireEvent.click(anteprima().getByRole('button', { name: 'Oltre 150' }));
    expect(anteprima().getByRole('button', { name: 'Oltre 150' }).getAttribute('aria-pressed')).toBe('true');
    expect(anteprima().getByText('240 €')).toBeTruthy();

    fireEvent.focus(campo(/Da 51 a 150/));
    scrivi(/Da 51 a 150/, '175');
    expect(anteprima().getByText('175 €')).toBeTruthy();
    expect(anteprima().queryByText('240 €')).toBeNull();
  });

  test('se la pagina non si carica: messaggio e «Riprova»', async () => {
    caricaPagina.mockRejectedValueOnce(new Error('rete'));
    render(<PaginaPubblica />);
    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(campo(/Testo/).value).toBe('Sono Giancarlo Marelli.'));
  });
});
