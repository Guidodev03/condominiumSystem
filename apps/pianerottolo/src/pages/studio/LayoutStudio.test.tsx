import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { Profilo } from '../../lib/accesso';

// Il client Supabase vero vuole le variabili d'ambiente: qui serve solo «Esci».
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { signOut: vi.fn() } } }));

const contaAperte = vi.fn();
vi.mock('../../lib/studio', async (originale) => ({
  ...(await originale<typeof import('../../lib/studio')>()),
  contaAperte: () => contaAperte(),
}));

import { SEGNALAZIONI_CAMBIATE } from '../../lib/studio';
import LayoutStudio from './LayoutStudio';

beforeEach(() => void contaAperte.mockResolvedValue(0)); // void: una funzione restituita qui verrebbe eseguita come pulizia
afterEach(cleanup);

const sara: Profilo = { user_id: 'u1', codice: null, nome: 'Sara', ruolo: 'dipendente' };
const giancarlo: Profilo = { user_id: 'u2', codice: null, nome: 'Giancarlo', ruolo: 'titolare' };

function mostra(profilo: Profilo, percorso = '/studio') {
  render(
    <MemoryRouter initialEntries={[percorso]}>
      <Routes>
        <Route path="/studio" element={<LayoutStudio profilo={profilo} />}>
          <Route path="*" element={<p>contenuto</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  return within(screen.getByRole('navigation', { name: 'Menu dello studio' }));
}

describe('LayoutStudio: il menu laterale dell’area studio', () => {
  test('dipendente non vede «Pagina pubblica»', () => {
    const menu = mostra(sara);
    expect(menu.queryByRole('link', { name: 'Pagina pubblica' })).toBeNull();
  });

  test('titolare vede «Pagina pubblica»', () => {
    const menu = mostra(giancarlo);
    expect(menu.getByRole('link', { name: 'Pagina pubblica' }).getAttribute('href')).toBe('/studio/pagina-pubblica');
  });

  test('titolare trova «Dipendenti» nella sezione «Studio»; dipendente no', () => {
    const menu = mostra(giancarlo);
    const studio = within(menu.getByRole('list', { name: 'Studio' }));
    expect(studio.getByRole('link', { name: 'Dipendenti' }).getAttribute('href')).toBe('/studio/dipendenti');
    cleanup();
    expect(mostra(sara).queryByRole('link', { name: 'Dipendenti' })).toBeNull();
  });

  test('la voce della rotta corrente ha aria-current="page"', () => {
    const menu = mostra(sara, '/studio/residenti');
    expect(menu.getByRole('link', { name: 'Residenti' }).getAttribute('aria-current')).toBe('page');
    expect(menu.getByRole('link', { name: 'Segnalazioni' }).getAttribute('aria-current')).toBeNull();
  });

  test('ogni voce del menu ha un testo visibile, non solo l’icona', () => {
    const menu = mostra(giancarlo);
    const voci = menu.getAllByRole('link');
    expect(voci.map((v) => v.textContent?.trim())).toEqual([
      'Panoramica',
      'Segnalazioni',
      'Documenti',
      'Residenti',
      'Richieste di prova',
      'Pagina pubblica',
      'Dipendenti',
    ]);
    for (const voce of voci) {
      expect(voce.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    }
  });
});

describe('LayoutStudio: il contatore dei guasti da prendere in carico', () => {
  test('sta accanto a «Segnalazioni», ha un nome e si aggiorna quando uno stato cambia', async () => {
    contaAperte.mockResolvedValue(3);
    const menu = mostra(sara);
    expect(await menu.findByRole('link', { name: 'Segnalazioni 3 da prendere in carico' })).toBeTruthy();
    contaAperte.mockResolvedValue(2);
    act(() => void window.dispatchEvent(new Event(SEGNALAZIONI_CAMBIATE)));
    expect(await menu.findByRole('link', { name: 'Segnalazioni 2 da prendere in carico' })).toBeTruthy();
  });

  test('se il conteggio non arriva il menu funziona lo stesso', async () => {
    contaAperte.mockRejectedValue(new Error('rete'));
    const menu = mostra(sara);
    await act(async () => {});
    expect(menu.getByRole('link', { name: 'Segnalazioni' })).toBeTruthy();
  });
});

// Sul telefono il menu è nascosto dietro il pulsante «Menu» (hamburger). Il CSS decide
// quando si vede; qui si prova lo stato che il CSS e il lettore di schermo leggono.
describe('LayoutStudio: menu hamburger sul telefono', () => {
  test('il pulsante «Menu» parte chiuso e controlla il menu', () => {
    mostra(sara);
    const pulsante = screen.getByRole('button', { name: 'Menu' });
    expect(pulsante.getAttribute('aria-expanded')).toBe('false');
    const menu = screen.getByRole('navigation', { name: 'Menu dello studio' });
    expect(pulsante.getAttribute('aria-controls')).toBe(menu.id);
  });

  test('un tocco lo apre, un altro lo chiude', () => {
    mostra(sara);
    const pulsante = screen.getByRole('button', { name: 'Menu' });
    fireEvent.click(pulsante);
    expect(pulsante.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(pulsante);
    expect(pulsante.getAttribute('aria-expanded')).toBe('false');
  });

  test('scegliere una voce chiude il menu', () => {
    const menu = mostra(sara);
    const pulsante = screen.getByRole('button', { name: 'Menu' });
    fireEvent.click(pulsante);
    fireEvent.click(menu.getByRole('link', { name: 'Residenti' }));
    expect(pulsante.getAttribute('aria-expanded')).toBe('false');
  });

  test('Esc chiude il menu e riporta il focus sul pulsante', () => {
    mostra(sara);
    const pulsante = screen.getByRole('button', { name: 'Menu' });
    fireEvent.click(pulsante);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(pulsante.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(pulsante);
  });

  test('toccare lo sfondo scuro chiude il menu', () => {
    mostra(sara);
    const pulsante = screen.getByRole('button', { name: 'Menu' });
    fireEvent.click(pulsante);
    fireEvent.click(document.querySelector('.studio-velo')!);
    expect(pulsante.getAttribute('aria-expanded')).toBe('false');
  });
});
