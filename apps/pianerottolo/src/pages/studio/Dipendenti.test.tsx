import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const caricaStaff = vi.fn();
const invitaDipendente = vi.fn();
const reinviaInvito = vi.fn();
const rimuoviDipendente = vi.fn();
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('sonner', () => ({ toast }));
vi.mock('../../lib/dipendenti', () => ({
  caricaStaff: (...a: unknown[]) => caricaStaff(...a),
  invitaDipendente: (...a: unknown[]) => invitaDipendente(...a),
  reinviaInvito: (...a: unknown[]) => reinviaInvito(...a),
  rimuoviDipendente: (...a: unknown[]) => rimuoviDipendente(...a),
}));

import Dipendenti from './Dipendenti';

const giancarlo = { user_id: 'u1', nome: 'Giancarlo Marelli', ruolo: 'titolare', email: 'giancarlo@studio.it', ultimo_accesso: '2026-12-21T09:00:00Z' };
const sara = { user_id: 'u2', nome: 'Sara Bianchi', ruolo: 'dipendente', email: 'sara@studio.it', ultimo_accesso: '2026-12-20T09:00:00Z' };
const carla = { user_id: 'u3', nome: 'Carla Neri', ruolo: 'dipendente', email: 'carla@studio.it', ultimo_accesso: null };

beforeEach(() => caricaStaff.mockResolvedValue([giancarlo, sara, carla]));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const riga = async (nome: string) => within((await screen.findByText(nome)).closest('li')!);

function apriAggiungi() {
  fireEvent.click(screen.getByRole('button', { name: 'Aggiungi dipendente' }));
  return within(screen.getByRole('dialog', { name: 'Aggiungi dipendente' }));
}

function compila(d: ReturnType<typeof apriAggiungi>, nome: string, email: string) {
  fireEvent.change(d.getByLabelText('Nome e cognome'), { target: { value: nome } });
  fireEvent.change(d.getByLabelText('Email'), { target: { value: email } });
}

describe('Dipendenti: le persone dello studio', () => {
  test('mostra chi lavora nello studio e a che punto è il suo invito', async () => {
    render(<Dipendenti />);
    expect(screen.getByRole('status').textContent).toBe('Un momento…');
    expect((await riga('Sara Bianchi')).getByText('Attivo')).toBeTruthy();
    expect((await riga('Carla Neri')).getByText('Invito in attesa')).toBeTruthy();
    expect((await riga('Carla Neri')).getByText('carla@studio.it')).toBeTruthy();
  });

  test('sulla riga del titolare non ci sono azioni', async () => {
    render(<Dipendenti />);
    const titolare = await riga('Giancarlo Marelli');
    expect(titolare.getByText('Titolare')).toBeTruthy();
    expect(titolare.queryByRole('button')).toBeNull();
  });

  test('«Reinvia invito» c’è solo per chi non è ancora entrato', async () => {
    render(<Dipendenti />);
    expect((await riga('Sara Bianchi')).queryByRole('button', { name: /Reinvia/ })).toBeNull();
    expect((await riga('Carla Neri')).getByRole('button', { name: 'Reinvia invito a Carla Neri' })).toBeTruthy();
  });

  test('con il solo titolare spiega cosa fare', async () => {
    caricaStaff.mockResolvedValue([giancarlo]);
    render(<Dipendenti />);
    expect(await screen.findByText(/Per ora nello studio ci sei solo tu/)).toBeTruthy();
  });

  test('se l’elenco non arriva lo dice e «Riprova» lo richiede', async () => {
    caricaStaff.mockRejectedValueOnce(new Error('rete'));
    render(<Dipendenti />);
    const avviso = await screen.findByRole('alert');
    expect(avviso.textContent).toContain('Non riesco a caricare');
    fireEvent.click(within(avviso).getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('Sara Bianchi')).toBeTruthy();
  });
});

describe('Aggiungi dipendente', () => {
  test('senza nome né email non manda niente e dice cosa manca', async () => {
    render(<Dipendenti />);
    await screen.findByText('Sara Bianchi');
    const d = apriAggiungi();
    fireEvent.click(d.getByRole('button', { name: 'Manda l’invito' }));
    expect(d.getByText('Scrivi nome e cognome.')).toBeTruthy();
    expect(d.getByText('Scrivi l’email a cui mandare l’invito.')).toBeTruthy();
    expect(document.activeElement).toBe(d.getByLabelText('Nome e cognome'));
    expect(invitaDipendente).not.toHaveBeenCalled();
  });

  test('un’email senza dominio viene fermata prima di partire', async () => {
    render(<Dipendenti />);
    await screen.findByText('Sara Bianchi');
    const d = apriAggiungi();
    compila(d, 'Luca Ferri', 'luca@studio');
    fireEvent.click(d.getByRole('button', { name: 'Manda l’invito' }));
    expect(d.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true');
    expect(d.getByText(/Controlla l’email/)).toBeTruthy();
    expect(invitaDipendente).not.toHaveBeenCalled();
  });

  test('nel nome non entrano cifre', async () => {
    render(<Dipendenti />);
    await screen.findByText('Sara Bianchi');
    const d = apriAggiungi();
    fireEvent.change(d.getByLabelText('Nome e cognome'), { target: { value: 'Luca3' } });
    expect((d.getByLabelText('Nome e cognome') as HTMLInputElement).value).toBe('');
  });

  test('manda l’invito, chiude il dialogo e aggiorna l’elenco', async () => {
    invitaDipendente.mockResolvedValue('invitato');
    render(<Dipendenti />);
    await screen.findByText('Sara Bianchi');
    const d = apriAggiungi();
    compila(d, '  Luca Ferri ', ' luca@studio.it ');
    fireEvent.click(d.getByRole('button', { name: 'Manda l’invito' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(invitaDipendente).toHaveBeenCalledWith('Luca Ferri', 'luca@studio.it');
    expect(toast.success).toHaveBeenCalledWith('Invito mandato a luca@studio.it');
    expect(caricaStaff).toHaveBeenCalledTimes(2);
  });

  test('un’email già usata resta nel modulo con l’errore sotto il campo', async () => {
    invitaDipendente.mockResolvedValue('email-usata');
    render(<Dipendenti />);
    await screen.findByText('Sara Bianchi');
    const d = apriAggiungi();
    compila(d, 'Sara Bianchi', 'sara@studio.it');
    fireEvent.click(d.getByRole('button', { name: 'Manda l’invito' }));
    expect(await d.findByText('Questa email è già nel Pianerottolo.')).toBeTruthy();
    expect(document.activeElement).toBe(d.getByLabelText('Email'));
  });

  test('se l’email non parte dice che la persona c’è e permette di rimandarla', async () => {
    invitaDipendente.mockResolvedValue('senza-email');
    reinviaInvito.mockResolvedValue(undefined);
    render(<Dipendenti />);
    await screen.findByText('Sara Bianchi');
    const d = apriAggiungi();
    compila(d, 'Luca Ferri', 'luca@studio.it');
    fireEvent.click(d.getByRole('button', { name: 'Manda l’invito' }));
    expect((await d.findByRole('alert')).textContent).toContain('l’email di invito non è partita');
    fireEvent.click(d.getByRole('button', { name: 'Riprova a mandare l’email' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(reinviaInvito).toHaveBeenCalledWith('luca@studio.it');
    expect(toast.success).toHaveBeenCalledWith('Invito mandato a luca@studio.it');
  });

  test('senza rete lo dice e lascia riprovare', async () => {
    invitaDipendente.mockRejectedValue(new Error('rete'));
    render(<Dipendenti />);
    await screen.findByText('Sara Bianchi');
    const d = apriAggiungi();
    compila(d, 'Luca Ferri', 'luca@studio.it');
    fireEvent.click(d.getByRole('button', { name: 'Manda l’invito' }));
    expect((await d.findByRole('alert')).textContent).toContain('Controlla la rete');
    expect(d.getByRole('button', { name: 'Riprova' })).toBeTruthy();
  });
});

describe('Reinvia e rimuovi', () => {
  test('«Reinvia invito» rimanda l’email e lo conferma', async () => {
    reinviaInvito.mockResolvedValue(undefined);
    render(<Dipendenti />);
    fireEvent.click((await riga('Carla Neri')).getByRole('button', { name: 'Reinvia invito a Carla Neri' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Invito mandato di nuovo a carla@studio.it'));
    expect(reinviaInvito).toHaveBeenCalledWith('carla@studio.it');
  });

  test('se il reinvio non parte lo dice', async () => {
    reinviaInvito.mockRejectedValue(new Error('troppe email'));
    render(<Dipendenti />);
    fireEvent.click((await riga('Carla Neri')).getByRole('button', { name: 'Reinvia invito a Carla Neri' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });

  test('«Rimuovi» chiede conferma, toglie la persona e aggiorna l’elenco', async () => {
    rimuoviDipendente.mockResolvedValue(undefined);
    render(<Dipendenti />);
    fireEvent.click((await riga('Sara Bianchi')).getByRole('button', { name: 'Rimuovi Sara Bianchi' }));
    const d = within(screen.getByRole('dialog', { name: 'Togliere Sara Bianchi dallo studio?' }));
    expect(rimuoviDipendente).not.toHaveBeenCalled();
    caricaStaff.mockResolvedValue([giancarlo, carla]);
    fireEvent.click(d.getByRole('button', { name: 'Togli dallo studio' }));
    await waitFor(() => expect(screen.queryByText('Sara Bianchi')).toBeNull());
    expect(rimuoviDipendente).toHaveBeenCalledWith('u2');
    expect(toast.success).toHaveBeenCalledWith('Sara Bianchi non fa più parte dello studio');
  });

  test('se la rimozione non riesce resta nel dialogo con l’errore', async () => {
    rimuoviDipendente.mockRejectedValue(new Error('rete'));
    render(<Dipendenti />);
    fireEvent.click((await riga('Sara Bianchi')).getByRole('button', { name: 'Rimuovi Sara Bianchi' }));
    const d = within(screen.getByRole('dialog'));
    fireEvent.click(d.getByRole('button', { name: 'Togli dallo studio' }));
    expect((await d.findByRole('alert')).textContent).toContain('Controlla la rete');
  });
});
