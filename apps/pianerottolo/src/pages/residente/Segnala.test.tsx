import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { SegnalazioneInCoda } from '../../lib/coda';

const accoda = vi.fn();
const elencoCoda = vi.fn();
const caricaPalazzineMie = vi.fn();

vi.mock('../../lib/coda', async (originale) => ({
  ...(await originale<typeof import('../../lib/coda')>()),
  accoda: (...a: unknown[]) => accoda(...a),
  elencoCoda: () => elencoCoda(),
}));
vi.mock('../../lib/foto', () => ({ comprimiFoto: async (b: Blob) => b }));
vi.mock('../../lib/segnalazioni', async (originale) => ({
  ...(await originale<typeof import('../../lib/segnalazioni')>()),
  caricaPalazzineMie: () => caricaPalazzineMie(),
}));

import Segnala from './Segnala';
import { CodaNonDisponibile } from '../../lib/coda';

const MILANO = { id: 'p-milano', nome: 'Condominio Via Milano 12' };
const GRAMSCI = { id: 'p-gramsci', nome: 'Residenza Gramsci' };

beforeEach(() => {
  // jsdom non crea anteprime di immagini
  URL.createObjectURL = vi.fn(() => 'blob:anteprima');
  URL.revokeObjectURL = vi.fn();
  elencoCoda.mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const mostra = () =>
  render(
    <MemoryRouter>
      <Segnala />
    </MemoryRouter>,
  );

const aggiungiFoto = (n: number) =>
  fireEvent.change(screen.getByLabelText(/Scatta o scegli le foto/), {
    target: { files: Array.from({ length: n }, (_, i) => new File([`f${i}`], `foto${i}.jpg`, { type: 'image/jpeg' })) },
  });
const scrivi = (testo: string) => fireEvent.change(screen.getByLabelText(/Cosa è successo/), { target: { value: testo } });
const invia = () => screen.getByRole('button', { name: 'Invia' });

describe('Segnala un guasto', () => {
  test('con una sola palazzina non mostra la scelta', async () => {
    caricaPalazzineMie.mockResolvedValue([MILANO]);
    mostra();
    await screen.findByLabelText(/Cosa è successo/);
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });

  test('con due palazzine chiede quale, e senza scelta non si invia', async () => {
    caricaPalazzineMie.mockResolvedValue([MILANO, GRAMSCI]);
    mostra();
    expect(await screen.findByRole('radiogroup', { name: /In quale palazzina/ })).toBeTruthy();
    aggiungiFoto(1);
    scrivi('Perdita');
    expect(invia()).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByLabelText(GRAMSCI.nome));
    expect(invia()).toHaveProperty('disabled', false);
  });

  test('«Invia» disabilitato senza foto o senza descrizione', async () => {
    caricaPalazzineMie.mockResolvedValue([MILANO]);
    mostra();
    await screen.findByLabelText(/Cosa è successo/);
    expect(invia()).toHaveProperty('disabled', true);
    scrivi('Perdita in garage');
    expect(invia()).toHaveProperty('disabled', true);
    aggiungiFoto(1);
    expect(invia()).toHaveProperty('disabled', false);
    scrivi('   ');
    expect(invia()).toHaveProperty('disabled', true);
  });

  test('«Togli» toglie una foto', async () => {
    caricaPalazzineMie.mockResolvedValue([MILANO]);
    mostra();
    await screen.findByLabelText(/Cosa è successo/);
    aggiungiFoto(2);
    expect(screen.getAllByRole('button', { name: /Togli/ })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: /Togli/ })[0]);
    expect(screen.getAllByRole('button', { name: /Togli/ })).toHaveLength(1);
  });

  test('dopo l’invio mostra «Foto 0 di 4 inviate» e il messaggio sulla rete', async () => {
    caricaPalazzineMie.mockResolvedValue([MILANO]);
    const voce: SegnalazioneInCoda = {
      id: 's1',
      palazzina_id: MILANO.id,
      descrizione: 'Perdita',
      creata: false,
      foto: [1, 2, 3, 4].map((n) => ({ id: `f${n}`, blob: new Blob(), inviata: false })),
    };
    accoda.mockResolvedValue(voce);
    elencoCoda.mockResolvedValue([voce]);
    mostra();
    await screen.findByLabelText(/Cosa è successo/);
    aggiungiFoto(4);
    scrivi('Perdita');
    fireEvent.click(invia());

    expect(await screen.findByText('Foto 0 di 4 inviate')).toBeTruthy();
    expect(
      screen.getByText("Le foto partiranno da sole quando torna la rete. Puoi chiudere: riapri l'app quando sei di sopra."),
    ).toBeTruthy();
    expect(accoda).toHaveBeenCalledWith({ palazzina_id: MILANO.id, descrizione: 'Perdita', foto: expect.any(Array) });
  });

  test('CodaNonDisponibile → «Non riesco a salvare sul telefono…» e nessun «inviato»', async () => {
    caricaPalazzineMie.mockResolvedValue([MILANO]);
    accoda.mockRejectedValue(new CodaNonDisponibile());
    mostra();
    await screen.findByLabelText(/Cosa è successo/);
    aggiungiFoto(1);
    scrivi('Perdita');
    fireEvent.click(invia());

    expect((await screen.findByRole('alert')).textContent).toMatch(/Non riesco a salvare sul telefono/);
    expect(screen.queryByText(/inviat/i)).toBeNull();
  });
});
