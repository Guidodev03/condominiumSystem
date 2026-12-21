import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Documento } from '../../lib/documenti';

const caricaDocumentiDi = vi.fn();
const pubblicaDocumento = vi.fn();
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('sonner', () => ({ toast }));
vi.mock('../../lib/segnalazioni', () => ({
  caricaPalazzineMie: async () => [
    { id: 'milano', nome: 'Condominio Via Milano 12' },
    { id: 'venezia', nome: 'Condominio Viale Venezia 45' },
  ],
}));
vi.mock('../../lib/pubblicaDocumento', async (originale) => ({
  ...(await originale<typeof import('../../lib/pubblicaDocumento')>()),
  caricaDocumentiDi: (...a: unknown[]) => caricaDocumentiDi(...a),
  pubblicaDocumento: (...a: unknown[]) => pubblicaDocumento(...a),
}));

import DocumentiStudio from './DocumentiStudio';

const esistente: Documento = {
  id: 'd-vecchio',
  palazzina_id: 'venezia',
  tipo: 'verbale',
  titolo: 'Verbale aprile',
  data_assemblea: '2026-04-15',
  storage_path: 'venezia/d-vecchio.pdf',
};

beforeEach(() => {
  caricaDocumentiDi.mockResolvedValue([esistente]);
  pubblicaDocumento.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const pdf = (nome = 'nuovo.pdf', testo = '%PDF-1.4') => new File([testo], nome, { type: 'application/pdf' });
const campo = (nome: RegExp) => screen.getByLabelText(nome) as HTMLInputElement;
const pubblica = () => fireEvent.click(screen.getByRole('button', { name: 'Pubblica documento' }));
const anteprima = () => within(screen.getByRole('region', { name: /Cosa vedono i residenti/ }));

// Sta nel modulo, sopra «Pubblica»: sul telefono l'anteprima viene dopo il pulsante.
const avviso = () => within(document.querySelector('form')!).queryByRole('status');

async function compila({ data = '2026-06-20', titolo = 'Preventivo tetto' } = {}) {
  render(<DocumentiStudio />);
  await screen.findByRole('option', { name: /Venezia/ });
  fireEvent.change(campo(/Palazzina/), { target: { value: 'venezia' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Preventivo' }));
  fireEvent.change(campo(/Titolo/), { target: { value: titolo } });
  fireEvent.change(campo(/Data dell’assemblea/), { target: { value: data } });
  fireEvent.change(campo(/File PDF/), { target: { files: [pdf()] } });
  await screen.findByText('nuovo.pdf');
  await waitFor(() => expect(anteprima().queryByText('Un momento…')).toBeNull());
}

describe('Documenti dello studio', () => {
  test('modulo vuoto: spiega cosa manca, va al primo campo e non pubblica', async () => {
    render(<DocumentiStudio />);
    await screen.findByRole('option', { name: /Venezia/ });
    pubblica();
    expect(await screen.findByText('Scegli la palazzina.')).toBeTruthy();
    expect(screen.getByText('Scegli il file PDF.')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(campo(/Palazzina/)));
    expect(campo(/Palazzina/).getAttribute('aria-invalid')).toBe('true');
    expect(pubblicaDocumento).not.toHaveBeenCalled();
  });

  test('pubblica, poi tiene palazzina e data e svuota titolo e file per il documento successivo', async () => {
    await compila();
    pubblica();
    await waitFor(() => expect(toast.success).toHaveBeenCalledOnce());
    expect(pubblicaDocumento).toHaveBeenCalledWith(
      expect.any(String),
      { palazzina_id: 'venezia', tipo: 'preventivo', titolo: 'Preventivo tetto', data_assemblea: '2026-06-20' },
      expect.any(File),
    );
    expect(campo(/Palazzina/).value).toBe('venezia');
    expect(campo(/Data dell’assemblea/).value).toBe('2026-06-20');
    expect(campo(/Titolo/).value).toBe('');
    expect(screen.queryByText('nuovo.pdf')).toBeNull();
    // Pronti per il prossimo: focus sul titolo e nessun documento fantasma nell'anteprima.
    await waitFor(() => expect(document.activeElement).toBe(campo(/Titolo/)));
    expect(anteprima().queryByText('Da pubblicare')).toBeNull();
  });

  test('se fallisce tiene tutto e il nuovo tentativo usa lo stesso id (niente doppioni)', async () => {
    pubblicaDocumento.mockRejectedValueOnce(new Error('rete'));
    await compila();
    pubblica();
    await screen.findByText(/Documento non pubblicato/);
    expect(campo(/Titolo/).value).toBe('Preventivo tetto');
    pubblica();
    await waitFor(() => expect(toast.success).toHaveBeenCalledOnce());
    expect(pubblicaDocumento.mock.calls[1][0]).toBe(pubblicaDocumento.mock.calls[0][0]);
  });

  test('se dopo un errore si cambia file, l’id è nuovo (altrimenti resterebbe il file vecchio)', async () => {
    pubblicaDocumento.mockRejectedValueOnce(new Error('rete'));
    await compila();
    pubblica();
    await screen.findByText(/Documento non pubblicato/);
    fireEvent.change(campo(/File PDF/), { target: { files: [pdf('corretto.pdf')] } });
    await screen.findByText('corretto.pdf');
    pubblica();
    await waitFor(() => expect(toast.success).toHaveBeenCalledOnce());
    expect(pubblicaDocumento.mock.calls[1][0]).not.toBe(pubblicaDocumento.mock.calls[0][0]);
  });

  test('un file che non è un PDF viene rifiutato subito', async () => {
    await compila();
    fireEvent.change(campo(/File PDF/), { target: { files: [pdf('finto.pdf', 'PK word')] } });
    expect(await screen.findByText(/non è un PDF/)).toBeTruthy();
    expect(screen.queryByText('finto.pdf')).toBeNull();
  });

  test('il PDF si può trascinare', async () => {
    render(<DocumentiStudio />);
    await screen.findByRole('option', { name: /Venezia/ });
    fireEvent.drop(screen.getByTestId('zona-pdf'), { dataTransfer: { files: [pdf('trascinato.pdf')] } });
    expect(await screen.findByText('trascinato.pdf')).toBeTruthy();
  });
});

describe('Cosa vedono i residenti', () => {
  test('stessa assemblea: il nuovo si aggiunge a quello che c’è', async () => {
    await compila({ data: '2026-04-15' });
    expect(anteprima().getByText('Verbale aprile')).toBeTruthy();
    expect(anteprima().getByText('Preventivo tetto')).toBeTruthy();
    expect(avviso()).toBeNull();
  });

  test('assemblea più recente: avvisa che i documenti di prima spariscono', async () => {
    await compila({ data: '2026-06-20' });
    expect(avviso()?.textContent).toMatch(/15 aprile 2026.*non si vedranno più/);
    expect(anteprima().queryByText('Verbale aprile')).toBeNull();
  });

  test('assemblea più vecchia: avvisa che il nuovo documento non si vedrà', async () => {
    await compila({ data: '2025-01-10' });
    expect(avviso()?.textContent).toMatch(/non lo vedranno/);
    expect(anteprima().queryByText('Preventivo tetto')).toBeNull();
  });
});
