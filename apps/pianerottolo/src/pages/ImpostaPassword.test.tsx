import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { Profilo } from '../lib/accesso';

const auth = vi.hoisted(() => ({ updateUser: vi.fn(), getSession: vi.fn() }));
vi.mock('../lib/supabase', () => ({ supabase: { auth } }));

import ImpostaPassword from './ImpostaPassword';

const nuovo: Profilo = { user_id: 'u7', codice: null, nome: 'Carla Neri', ruolo: 'dipendente' };
const residente: Profilo = { user_id: 'u1', codice: 'ROSSI01', nome: 'Maria Rossi', ruolo: 'residente' };

beforeEach(() => {
  auth.getSession.mockResolvedValue({ data: { session: { user: { email: 'carla@studio-marelli.test' } } } });
  auth.updateUser.mockResolvedValue({ data: {}, error: null });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function mostra(profilo: Profilo | null, hash = '') {
  render(
    <MemoryRouter initialEntries={['/studio/password']}>
      <Routes>
        <Route path="/studio/password" element={<ImpostaPassword profilo={profilo} hash={hash} />} />
        <Route path="/studio" element={<p>Pagina dello studio</p>} />
        <Route path="/" element={<p>Pagina iniziale</p>} />
      </Routes>
    </MemoryRouter>,
  );
}
const campo = (nome: string) => screen.getByLabelText(nome) as HTMLInputElement;
const scrivi = (nuova: string, ripetuta: string) => {
  fireEvent.change(campo('Nuova password'), { target: { value: nuova } });
  fireEvent.change(campo('Ripeti la password'), { target: { value: ripetuta } });
  fireEvent.click(screen.getByRole('button', { name: 'Salva la password' }));
};

describe('Imposta la password', () => {
  test('link scaduto o già usato: lo dice e spiega a chi chiedere', () => {
    mostra(null, '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
    expect(screen.getByRole('heading', { name: 'Il link non vale più' })).toBeTruthy();
    expect(screen.getByText(/è scaduto o è già stato usato/)).toBeTruthy();
    expect(screen.getByText(/chiedi al titolare/i)).toBeTruthy();
    expect(screen.queryByLabelText('Nuova password')).toBeNull();
  });

  test('aperta senza il link dell’email: dice di usare quello', () => {
    mostra(null);
    expect(screen.getByText(/Apri il pulsante dell’email/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Vai all’accesso dello studio' }).getAttribute('href')).toBe('/studio/login');
  });

  test('un residente non resta qui', () => {
    mostra(residente);
    expect(screen.getByText('Pagina iniziale')).toBeTruthy();
  });

  test('dice con quale email si entra', async () => {
    mostra(nuovo);
    expect(await screen.findByText(/carla@studio-marelli\.test/)).toBeTruthy();
    expect(campo('Nuova password').getAttribute('autocomplete')).toBe('new-password');
  });

  test('troppo corta, poi diverse: errore sotto il campo giusto, focus lì, niente salvataggio', async () => {
    mostra(nuovo);
    scrivi('corta', 'corta');
    expect(screen.getByText('La password deve avere almeno 10 caratteri.')).toBeTruthy();
    expect(campo('Nuova password').getAttribute('aria-invalid')).toBe('true');
    await waitFor(() => expect(document.activeElement).toBe(campo('Nuova password')));

    scrivi('lunga-abbastanza', 'lunga-abbastanzA');
    expect(screen.getByText('Le due password non sono uguali.')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(campo('Ripeti la password')));
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  test('«Mostra le password» le rende leggibili', () => {
    mostra(nuovo);
    fireEvent.click(screen.getByLabelText('Mostra le password'));
    expect(campo('Nuova password').type).toBe('text');
    expect(campo('Ripeti la password').type).toBe('text');
  });

  test('salva e porta nello studio', async () => {
    mostra(nuovo);
    scrivi('Una-password-lunga', 'Una-password-lunga');
    expect(await screen.findByText('Pagina dello studio')).toBeTruthy();
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'Una-password-lunga' });
  });

  test('uguale a quella di prima: lo dice', async () => {
    auth.updateUser.mockResolvedValue({ data: {}, error: { code: 'same_password', status: 422 } });
    mostra(nuovo);
    scrivi('Una-password-lunga', 'Una-password-lunga');
    expect((await screen.findByRole('alert')).textContent).toMatch(/uguale a quella di prima/);
  });

  test('rete caduta: lo dice e non perde quello che si è scritto', async () => {
    auth.updateUser.mockResolvedValue({ data: {}, error: { status: 0 } });
    mostra(nuovo);
    scrivi('Una-password-lunga', 'Una-password-lunga');
    expect((await screen.findByRole('alert')).textContent).toMatch(/non salvata.*rete/i);
    expect(campo('Nuova password').value).toBe('Una-password-lunga');
  });
});
