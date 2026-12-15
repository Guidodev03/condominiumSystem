import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const cercaResidenti = vi.fn();
const rigeneraCodice = vi.fn();
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('sonner', () => ({ toast }));
vi.mock('../../lib/segnalazioni', () => ({
  caricaPalazzineMie: async () => [{ id: 'milano', nome: 'Condominio Via Milano 12' }],
}));
vi.mock('../../lib/residenti', async (originale) => ({
  ...(await originale<typeof import('../../lib/residenti')>()),
  cercaResidenti: (...a: unknown[]) => cercaResidenti(...a),
  rigeneraCodice: (...a: unknown[]) => rigeneraCodice(...a),
}));

import Residenti from './Residenti';

const maria = { user_id: 'u1', nome: 'Maria Rossi', codice: 'ROSSI01', palazzine: ['Condominio Via Milano 12'] };
const anna = { user_id: 'u2', nome: 'Anna Verdi', codice: 'VERDI01', palazzine: ['Condominio Via Milano 12', 'Residenza Gramsci'] };

beforeEach(() => {
  window.print = vi.fn();
  cercaResidenti.mockResolvedValue({ residenti: [maria, anna], altri: false });
  rigeneraCodice.mockResolvedValue('segreto-nuovo');
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const apriConferma = async () => {
  const pulsante = await screen.findByRole('button', { name: 'Nuovo codice per Maria Rossi' });
  pulsante.focus();
  fireEvent.click(pulsante);
  return pulsante;
};
const dialogo = () => within(screen.getByRole('dialog'));
const creaLettera = async () => {
  const pulsante = await apriConferma();
  fireEvent.click(dialogo().getByRole('button', { name: 'Crea nuovo codice' }));
  await dialogo().findByRole('button', { name: 'Stampa lettera' });
  return pulsante;
};

describe('Residenti: elenco', () => {
  test('mostra nome, codice e tutte le palazzine', async () => {
    render(<Residenti />);
    const riga = (await screen.findByText('Anna Verdi')).closest('li')!;
    expect(riga.textContent).toMatch(/VERDI01/);
    expect(riga.textContent).toMatch(/Condominio Via Milano 12 e Residenza Gramsci/);
  });

  test('la ricerca aspetta che si finisca di scrivere', async () => {
    render(<Residenti />);
    await screen.findByText('Maria Rossi');
    cercaResidenti.mockClear();
    for (const testo of ['r', 'ro', 'ros']) fireEvent.change(screen.getByLabelText(/Cerca/), { target: { value: testo } });
    await waitFor(() => expect(cercaResidenti).toHaveBeenCalled());
    expect(cercaResidenti.mock.calls).toEqual([['ros', '']]);
  });

  test('nessun risultato: lo dice con le parole cercate', async () => {
    render(<Residenti />);
    await screen.findByText('Maria Rossi');
    cercaResidenti.mockResolvedValue({ residenti: [], altri: false });
    fireEvent.change(screen.getByLabelText(/Cerca/), { target: { value: 'zzz' } });
    expect(await screen.findByText(/Nessun residente trovato per «zzz»/)).toBeTruthy();
  });

  test('troppi risultati: invita a restringere la ricerca', async () => {
    cercaResidenti.mockResolvedValue({ residenti: [maria], altri: true });
    render(<Residenti />);
    expect(await screen.findByText(/Cerca un nome o scegli una palazzina/)).toBeTruthy();
  });
});

describe('Residenti: nuovo codice', () => {
  test('prima spiega la conseguenza; «Annulla» non cambia niente e rimette il focus', async () => {
    render(<Residenti />);
    const pulsante = await apriConferma();
    expect(screen.getByRole('dialog').textContent).toMatch(/smette di funzionare/);
    fireEvent.click(dialogo().getByRole('button', { name: 'Annulla' }));
    expect(rigeneraCodice).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(pulsante));
  });

  test('crea la lettera con QR e la stampa', async () => {
    render(<Residenti />);
    await creaLettera();
    expect(rigeneraCodice).toHaveBeenCalledWith('u1');
    const qr = await dialogo().findByRole('img', { name: 'Codice QR di Maria Rossi' });
    expect(qr.getAttribute('src')).toMatch(/^data:image\/svg/);
    fireEvent.click(dialogo().getByRole('button', { name: 'Stampa lettera' }));
    expect(window.print).toHaveBeenCalledOnce();
  });

  test('chiudere senza aver stampato: prima avvisa, la seconda volta chiude', async () => {
    render(<Residenti />);
    await creaLettera();
    fireEvent.click(dialogo().getByRole('button', { name: 'Chiudi' }));
    expect(dialogo().getByRole('alert').textContent).toMatch(/non hai ancora stampato/i);
    fireEvent.click(dialogo().getByRole('button', { name: 'Chiudi senza stampare' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('dopo la stampa si chiude subito e la lettera non resta nella pagina', async () => {
    render(<Residenti />);
    await creaLettera();
    fireEvent.click(dialogo().getByRole('button', { name: 'Stampa lettera' }));
    fireEvent.click(dialogo().getByRole('button', { name: 'Chiudi' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.querySelector('.lettera-stampa')).toBeNull();
  });

  test('errore: il codice potrebbe essere già cambiato, quindi non dice «non è successo niente»', async () => {
    rigeneraCodice.mockRejectedValueOnce(new Error('rete'));
    render(<Residenti />);
    await apriConferma();
    fireEvent.click(dialogo().getByRole('button', { name: 'Crea nuovo codice' }));
    expect((await dialogo().findByRole('alert')).textContent).toMatch(/potrebbe non funzionare più/);
    fireEvent.click(dialogo().getByRole('button', { name: 'Riprova' }));
    expect(await dialogo().findByRole('button', { name: 'Stampa lettera' })).toBeTruthy();
  });
});
