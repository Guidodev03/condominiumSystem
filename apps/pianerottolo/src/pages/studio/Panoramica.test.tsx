import { afterEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const caricaPanoramica = vi.fn();
vi.mock('../../lib/supabase', () => ({ supabase: {} }));
vi.mock('../../lib/panoramica', async (originale) => ({
  ...(await originale<typeof import('../../lib/panoramica')>()),
  caricaPanoramica: () => caricaPanoramica(),
}));

import Panoramica from './Panoramica';

const dati = {
  aperte: 3,
  inCorso: 2,
  chiuse: 1,
  richieste: 4,
  settimane: [
    { etichetta: '7 dic', quante: 0 },
    { etichetta: '14 dic', quante: 5 },
  ],
  inAttesa: [{ id: 's1', descrizione: 'Perdita in garage', palazzina: 'Condominio Via Milano 12', created_at: new Date().toISOString() }],
};

const mostra = () => render(<MemoryRouter><Panoramica /></MemoryRouter>);

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Panoramica', () => {
  test('le cifre hanno un nome e portano alla loro schermata', async () => {
    caricaPanoramica.mockResolvedValue(dati);
    mostra();
    const scheda = (await screen.findByRole('link', { name: 'Da prendere in carico' })).closest('li')!;
    expect(within(scheda).getByText('3')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Richieste di prova' }).getAttribute('href')).toBe('/studio/richieste');
  });

  test('il grafico si legge anche senza vederlo', async () => {
    caricaPanoramica.mockResolvedValue(dati);
    mostra();
    const barre = within(await screen.findByRole('list', { name: 'Guasti segnalati per settimana' })).getAllByRole('listitem');
    expect(barre.map((b) => b.textContent)).toEqual(['Settimana del 7 dic: 0', 'Settimana del 14 dic: 5']);
  });

  test('mostra i guasti in attesa con la palazzina', async () => {
    caricaPanoramica.mockResolvedValue(dati);
    mostra();
    const riga = (await screen.findByText('Perdita in garage')).closest('li')!;
    expect(riga.textContent).toMatch(/Via Milano 12/);
    expect(riga.textContent).toMatch(/Arrivata oggi/);
  });

  test('senza dati lo dice, invece di mostrare un grafico vuoto', async () => {
    caricaPanoramica.mockResolvedValue({ ...dati, aperte: 0, inAttesa: [], settimane: [{ etichetta: '14 dic', quante: 0 }] });
    mostra();
    expect(await screen.findByText('Nessun guasto segnalato in queste settimane.')).toBeTruthy();
    expect(screen.getByText('Nessun guasto in attesa.')).toBeTruthy();
  });

  test('errore di rete: «Riprova» ricarica', async () => {
    caricaPanoramica.mockRejectedValueOnce(new Error('rete')).mockResolvedValue(dati);
    mostra();
    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('Perdita in garage')).toBeTruthy();
  });
});
