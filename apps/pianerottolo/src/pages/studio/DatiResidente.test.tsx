import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const scaricaFascicolo = vi.fn();
const contaDaSeguire = vi.fn();
const cancellaResidente = vi.fn();
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('../../lib/datiResidente', () => ({
  scaricaFascicolo: (...a: unknown[]) => scaricaFascicolo(...a),
  contaDaSeguire: (...a: unknown[]) => contaDaSeguire(...a),
  cancellaResidente: (...a: unknown[]) => cancellaResidente(...a),
}));

import DatiResidente from './DatiResidente';

const maria = { user_id: 'u1', nome: 'Maria Rossi', codice: 'ROSSI01', palazzine: ['Condominio Via Milano 12'], idPalazzine: ['milano'] };
const onFine = vi.fn();
const mostra = (titolare: boolean) =>
  render(<DatiResidente residente={maria} titolare={titolare} onFine={onFine} onCloseAutoFocus={() => {}} />);

beforeEach(() => {
  scaricaFascicolo.mockResolvedValue(undefined);
  contaDaSeguire.mockResolvedValue(0);
  cancellaResidente.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('DatiResidente', () => {
  test('il dipendente scarica i dati ma non cancella', async () => {
    mostra(false);
    fireEvent.click(screen.getByRole('button', { name: 'Scarica i dati' }));
    await vi.waitFor(() => expect(scaricaFascicolo).toHaveBeenCalledWith(maria));
    expect(screen.queryByRole('button', { name: 'Cancella residente' })).toBeNull();
  });

  test('se il file non è completo lo dice e non finge', async () => {
    scaricaFascicolo.mockRejectedValue(new Error('rete'));
    mostra(false);
    fireEvent.click(screen.getByRole('button', { name: 'Scarica i dati' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/non è stato creato/);
  });

  test('il titolare conferma prima di cancellare e vede i guasti ancora da seguire', async () => {
    contaDaSeguire.mockResolvedValue(2);
    mostra(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cancella residente' }));
    expect(cancellaResidente).not.toHaveBeenCalled();
    expect(await screen.findByText(/2 guasti ancora da seguire/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancella per sempre' }));
    await vi.waitFor(() => expect(onFine).toHaveBeenCalledWith(true));
    expect(cancellaResidente).toHaveBeenCalledWith('u1');
  });

  test('se la cancellazione fallisce il dialogo resta aperto', async () => {
    cancellaResidente.mockRejectedValue(new Error('rete'));
    mostra(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cancella residente' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancella per sempre' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Non so se la cancellazione/);
    expect(onFine).not.toHaveBeenCalled();
  });
});
