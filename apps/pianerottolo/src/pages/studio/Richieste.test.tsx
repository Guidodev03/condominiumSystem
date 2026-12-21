import { afterEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const caricaRichieste = vi.fn();
vi.mock('../../lib/supabase', () => ({ supabase: {} }));
vi.mock('../../lib/richieste', async (originale) => ({
  ...(await originale<typeof import('../../lib/richieste')>()),
  caricaRichieste: () => caricaRichieste(),
}));

import Richieste from './Richieste';

const paola = {
  id: 'r1', nome: 'Paola Neri', studio: 'Studio Neri', n_condomini: 72, telefono: '+393331234567',
  created_at: '2026-12-18T10:15:00Z', notificata_at: '2026-12-18T10:15:01Z',
};

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Richieste di prova', () => {
  test('dice chi è, quanti condomini ha e il telefono si tocca per chiamare', async () => {
    caricaRichieste.mockResolvedValue([paola]);
    render(<Richieste />);
    const riga = (await screen.findByText('Paola Neri')).closest('li')!;
    expect(riga.textContent).toMatch(/Studio Neri/);
    expect(riga.textContent).toMatch(/72 condomini/);
    expect(screen.getByRole('link', { name: 'Chiama Paola Neri: +39 333 123 4567' }).getAttribute('href')).toBe('tel:+393331234567');
    expect(riga.textContent).not.toMatch(/Telegram/);
  });

  test('se l’avviso Telegram non è partito lo dice', async () => {
    caricaRichieste.mockResolvedValue([{ ...paola, n_condomini: 1, notificata_at: null }]);
    render(<Richieste />);
    expect(await screen.findByText('Avviso Telegram non arrivato')).toBeTruthy();
    expect(screen.getByText(/1 condominio/)).toBeTruthy();
  });

  test('nessuna richiesta: spiega da dove arrivano', async () => {
    caricaRichieste.mockResolvedValue([]);
    render(<Richieste />);
    expect(await screen.findByText(/Nessuna richiesta/)).toBeTruthy();
  });

  test('errore di rete: «Riprova» ricarica', async () => {
    caricaRichieste.mockRejectedValueOnce(new Error('rete')).mockResolvedValue([paola]);
    render(<Richieste />);
    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('Paola Neri')).toBeTruthy();
  });
});
