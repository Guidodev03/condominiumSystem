import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { SegnalazioneStudio } from '../../lib/studio';

const caricaSegnalazioni = vi.fn();
const cambiaStato = vi.fn();
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));

vi.mock('sonner', () => ({ toast }));
vi.mock('../../lib/studio', async (originale) => ({
  ...(await originale<typeof import('../../lib/studio')>()),
  caricaSegnalazioni: () => caricaSegnalazioni(),
  cambiaStato: (...a: unknown[]) => cambiaStato(...a),
}));

import Segnalazioni from './Segnalazioni';

const nuova = (id: string, extra: Partial<SegnalazioneStudio> = {}): SegnalazioneStudio => ({
  id,
  descrizione: `Guasto ${id}`,
  stato: 'aperta',
  created_at: '2026-12-10T10:00:00Z',
  presa_in_carico_at: null,
  chiusa_at: null,
  palazzina: 'Condominio Via Milano 12',
  autore: 'Maria Rossi',
  foto: [
    { id: `${id}-1`, url: 'blob:uno' },
    { id: `${id}-2`, url: 'blob:due' },
  ],
  ...extra,
});

const gruppo = (nome: RegExp) => within(screen.getByRole('region', { name: nome }));

beforeEach(() => caricaSegnalazioni.mockResolvedValue([]));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Segnalazioni dello studio', () => {
  test('divide per stato e mette in cima chi aspetta da più tempo', async () => {
    caricaSegnalazioni.mockResolvedValue([
      nuova('recente', { created_at: '2026-12-12T10:00:00Z' }),
      nuova('vecchia', { created_at: '2026-12-01T10:00:00Z' }),
      nuova('avviata', { stato: 'presa_in_carico', presa_in_carico_at: '2026-12-11T10:00:00Z' }),
    ]);
    render(<Segnalazioni />);
    await screen.findByText('Guasto vecchia');
    const titoli = (nome: RegExp) => gruppo(nome).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(titoli(/Da prendere in carico/)).toEqual(['Guasto vecchia', 'Guasto recente']);
    expect(titoli(/In corso/)).toEqual(['Guasto avviata']);
  });

  test('«Prendi in carico» sposta la segnalazione in corso e porta lì il focus', async () => {
    caricaSegnalazioni.mockResolvedValue([nuova('a')]);
    cambiaStato.mockResolvedValue({ stato: 'presa_in_carico', presa_in_carico_at: '2026-12-14T10:00:00Z', chiusa_at: null });
    render(<Segnalazioni />);
    fireEvent.click(await screen.findByRole('button', { name: /Prendi in carico/ }));
    const titolo = await waitFor(() => gruppo(/In corso/).getByRole('heading', { name: 'Guasto a' }));
    expect(cambiaStato).toHaveBeenCalledWith('a', 'aperta', 'presa_in_carico');
    expect(document.activeElement).toBe(titolo);
  });

  test('se il salvataggio fallisce la segnalazione resta dov’era e lo dice', async () => {
    caricaSegnalazioni.mockResolvedValue([nuova('a')]);
    cambiaStato.mockRejectedValue(new Error('rete'));
    render(<Segnalazioni />);
    fireEvent.click(await screen.findByRole('button', { name: /Prendi in carico/ }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(gruppo(/Da prendere in carico/).getByText('Guasto a')).toBeTruthy();
    expect(toast.success).not.toHaveBeenCalled();
  });

  test('se un collega l’ha già aggiornata avvisa e ricarica', async () => {
    caricaSegnalazioni.mockResolvedValueOnce([nuova('a')]).mockResolvedValue([nuova('a', { stato: 'presa_in_carico' })]);
    cambiaStato.mockResolvedValue(null);
    render(<Segnalazioni />);
    fireEvent.click(await screen.findByRole('button', { name: /Prendi in carico/ }));
    await waitFor(() => expect(gruppo(/In corso/).getByText('Guasto a')).toBeTruthy());
    expect(toast.info).toHaveBeenCalledOnce();
  });

  test('chiudere chiede conferma: «Annulla» non cambia niente, la conferma la toglie dalla lista', async () => {
    caricaSegnalazioni.mockResolvedValue([nuova('a', { stato: 'presa_in_carico' })]);
    cambiaStato.mockResolvedValue({ stato: 'chiusa', presa_in_carico_at: null, chiusa_at: '2026-12-14T10:00:00Z' });
    render(<Segnalazioni />);
    fireEvent.click(await screen.findByRole('button', { name: /Chiudi segnalazione/ }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Annulla' }));
    expect(cambiaStato).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Chiudi segnalazione/ }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Chiudi segnalazione' }));
    await waitFor(() => expect(screen.queryByText('Guasto a')).toBeNull());
    expect(cambiaStato).toHaveBeenCalledWith('a', 'presa_in_carico', 'chiusa');
  });

  test('la foto si apre in grande e con la freccia si passa alla successiva', async () => {
    caricaSegnalazioni.mockResolvedValue([nuova('a')]);
    render(<Segnalazioni />);
    fireEvent.click(await screen.findByRole('button', { name: /Apri la foto 1 di 2/ }));
    const visore = screen.getByRole('dialog');
    expect(within(visore).getByText('Foto 1 di 2')).toBeTruthy();
    fireEvent.keyDown(visore, { key: 'ArrowRight' });
    expect(within(visore).getByText('Foto 2 di 2')).toBeTruthy();
  });

  test('chiudendo un dialogo il focus torna al pulsante che l’ha aperto', async () => {
    caricaSegnalazioni.mockResolvedValue([nuova('a', { stato: 'presa_in_carico' })]);
    render(<Segnalazioni />);
    for (const nome of [/Apri la foto 2 di 2/, /Chiudi segnalazione/]) {
      const pulsante = await screen.findByRole('button', { name: nome });
      pulsante.focus();
      fireEvent.click(pulsante);
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
      await waitFor(() => expect(document.activeElement).toBe(pulsante));
    }
  });

  test('senza foto dice che devono ancora arrivare', async () => {
    caricaSegnalazioni.mockResolvedValue([nuova('a', { foto: [] })]);
    render(<Segnalazioni />);
    expect(await screen.findByText('Foto non ancora arrivate')).toBeTruthy();
  });

  test('nessuna segnalazione → messaggio chiaro', async () => {
    render(<Segnalazioni />);
    expect(await screen.findByText('Nessun guasto da seguire')).toBeTruthy();
  });

  test('errore di caricamento → «Riprova» ricarica', async () => {
    caricaSegnalazioni.mockRejectedValueOnce(new Error('rete')).mockResolvedValue([nuova('a')]);
    render(<Segnalazioni />);
    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('Guasto a')).toBeTruthy();
  });
});
