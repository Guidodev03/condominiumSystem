import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const cercaResidenti = vi.fn();
const rigeneraCodice = vi.fn();
const creaResidente = vi.fn();
const impostaPalazzine = vi.fn();
const caricaPalazzineMie = vi.fn();
const creaPalazzina = vi.fn();
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('sonner', () => ({ toast }));
vi.mock('../../lib/segnalazioni', () => ({
  caricaPalazzineMie: (...a: unknown[]) => caricaPalazzineMie(...a),
}));
vi.mock('../../lib/palazzine', () => ({
  creaPalazzina: (...a: unknown[]) => creaPalazzina(...a),
}));
vi.mock('../../lib/residenti', async (originale) => ({
  ...(await originale<typeof import('../../lib/residenti')>()),
  cercaResidenti: (...a: unknown[]) => cercaResidenti(...a),
  rigeneraCodice: (...a: unknown[]) => rigeneraCodice(...a),
  creaResidente: (...a: unknown[]) => creaResidente(...a),
  impostaPalazzine: (...a: unknown[]) => impostaPalazzine(...a),
}));

import Residenti from './Residenti';

const PALAZZINE = [
  { id: 'milano', nome: 'Condominio Via Milano 12' },
  { id: 'venezia', nome: 'Condominio Viale Venezia 45' },
  { id: 'gramsci', nome: 'Residenza Gramsci' },
];
const maria = { user_id: 'u1', nome: 'Maria Rossi', codice: 'ROSSI01', palazzine: ['Condominio Via Milano 12'], idPalazzine: ['milano'] };
const anna = {
  user_id: 'u2',
  nome: 'Anna Verdi',
  codice: 'VERDI01',
  palazzine: ['Condominio Via Milano 12', 'Residenza Gramsci'],
  idPalazzine: ['milano', 'gramsci'],
};

beforeEach(() => {
  window.print = vi.fn();
  caricaPalazzineMie.mockResolvedValue(PALAZZINE);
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

const casella = (nome: string) => dialogo().getByRole('checkbox', { name: nome }) as HTMLInputElement;
const apriNuovoResidente = async () => {
  await screen.findByText('Maria Rossi');
  fireEvent.click(screen.getByRole('button', { name: 'Nuovo residente' }));
  return dialogo();
};

describe('Residenti: nuovo residente', () => {
  test('senza nome e senza palazzine dice cosa manca, non crea e porta il focus sul nome', async () => {
    render(<Residenti />);
    const d = await apriNuovoResidente();
    fireEvent.click(d.getByRole('button', { name: 'Aggiungi residente' }));
    expect(d.getByText('Scrivi nome e cognome del residente.')).toBeTruthy();
    expect(d.getByText('Scegli almeno una palazzina.')).toBeTruthy();
    const nome = d.getByLabelText('Nome e cognome');
    expect(nome.getAttribute('aria-invalid')).toBe('true');
    await waitFor(() => expect(document.activeElement).toBe(nome));
    expect(creaResidente).not.toHaveBeenCalled();
  });

  test('nel nome i numeri non entrano, e lo dice', async () => {
    render(<Residenti />);
    const d = await apriNuovoResidente();
    const nome = d.getByLabelText('Nome e cognome') as HTMLInputElement;
    fireEvent.change(nome, { target: { value: 'Paola' } });
    fireEvent.change(nome, { target: { value: 'Paola2' } });
    expect(nome.value).toBe('Paola');
    expect(d.getByText('Qui vanno solo lettere.')).toBeTruthy();
  });

  test('la palazzina scelta nel filtro della pagina è già spuntata', async () => {
    render(<Residenti />);
    await screen.findByText('Maria Rossi');
    await screen.findByRole('option', { name: 'Condominio Viale Venezia 45' });
    fireEvent.change(screen.getByLabelText('Palazzina'), { target: { value: 'venezia' } });
    const d = await apriNuovoResidente();
    expect((d.getByRole('checkbox', { name: 'Condominio Viale Venezia 45' }) as HTMLInputElement).checked).toBe(true);
    expect((d.getByRole('checkbox', { name: 'Condominio Via Milano 12' }) as HTMLInputElement).checked).toBe(false);
  });

  test('aggiunge il residente, mostra la sua lettera e poi aggiorna l’elenco', async () => {
    creaResidente.mockResolvedValue({ user_id: 'u9', codice: 'NERI01', segreto: 'segreto-nuovo' });
    render(<Residenti />);
    const d = await apriNuovoResidente();
    fireEvent.change(d.getByLabelText('Nome e cognome'), { target: { value: '  Paola Neri ' } });
    fireEvent.click(casella('Condominio Via Milano 12'));
    fireEvent.click(d.getByRole('button', { name: 'Aggiungi residente' }));

    expect(await d.findByRole('button', { name: 'Stampa lettera' })).toBeTruthy();
    expect(creaResidente).toHaveBeenCalledWith('Paola Neri', ['milano']);
    expect(d.getByRole('heading', { name: /Paola Neri/ })).toBeTruthy();
    expect(d.getByRole('img', { name: 'Codice QR di Paola Neri' })).toBeTruthy();
    expect(screen.getByRole('dialog').textContent).toMatch(/Codice residente: NERI01/);

    cercaResidenti.mockClear();
    fireEvent.click(d.getByRole('button', { name: 'Stampa lettera' }));
    fireEvent.click(d.getByRole('button', { name: 'Chiudi' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(cercaResidenti).toHaveBeenCalled());
  });

  test('rete caduta: lo dice, tiene quello che si è scritto e si può riprovare', async () => {
    creaResidente.mockRejectedValueOnce(new Error('rete')).mockResolvedValue({ user_id: 'u9', codice: 'NERI01', segreto: 's' });
    render(<Residenti />);
    const d = await apriNuovoResidente();
    fireEvent.change(d.getByLabelText('Nome e cognome'), { target: { value: 'Paola Neri' } });
    fireEvent.click(casella('Condominio Via Milano 12'));
    fireEvent.click(d.getByRole('button', { name: 'Aggiungi residente' }));
    // Senza risposta non si sa se è stato creato: prima di riprovare conviene cercarlo.
    expect((await d.findByRole('alert')).textContent).toMatch(/cerca «Paola Neri» nell’elenco/);
    expect((d.getByLabelText('Nome e cognome') as HTMLInputElement).value).toBe('Paola Neri');
    expect(casella('Condominio Via Milano 12').checked).toBe(true);
    fireEvent.click(d.getByRole('button', { name: 'Riprova' }));
    expect(await d.findByRole('button', { name: 'Stampa lettera' })).toBeTruthy();
  });

  test('con tante palazzine compare la ricerca, e quelle già spuntate restano in vista', async () => {
    const molte = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, nome: i % 2 ? `Via Garibaldi ${i}` : `Via Roma ${i}` }));
    caricaPalazzineMie.mockResolvedValue(molte);
    render(<Residenti />);
    const d = await apriNuovoResidente();
    fireEvent.click(casella('Via Roma 0'));
    fireEvent.change(d.getByLabelText('Cerca una palazzina'), { target: { value: 'garibaldi' } });
    const visibili = d.getAllByRole('checkbox').map((c) => c.closest('label')!.textContent);
    expect(visibili).toEqual(['Via Roma 0', 'Via Garibaldi 1', 'Via Garibaldi 3', 'Via Garibaldi 5', 'Via Garibaldi 7', 'Via Garibaldi 9', 'Via Garibaldi 11']);
    expect(d.getByText('1 palazzina scelta')).toBeTruthy();
  });
});

describe('Residenti: palazzine di un residente', () => {
  const apri = async (nome: string) => {
    fireEvent.click(await screen.findByRole('button', { name: `Palazzine di ${nome}` }));
    return dialogo();
  };

  test('si apre con quelle attuali spuntate, salva l’elenco nuovo e aggiorna la riga', async () => {
    impostaPalazzine.mockResolvedValue(undefined);
    render(<Residenti />);
    const d = await apri('Anna Verdi');
    expect(casella('Condominio Via Milano 12').checked).toBe(true);
    expect(casella('Residenza Gramsci').checked).toBe(true);
    expect(casella('Condominio Viale Venezia 45').checked).toBe(false);
    fireEvent.click(casella('Condominio Via Milano 12'));
    fireEvent.click(casella('Condominio Viale Venezia 45'));
    cercaResidenti.mockClear();
    fireEvent.click(d.getByRole('button', { name: 'Salva' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Palazzine di Anna Verdi aggiornate'));
    expect(impostaPalazzine.mock.calls[0][0]).toBe('u2');
    expect([...impostaPalazzine.mock.calls[0][1]].sort()).toEqual(['gramsci', 'venezia']);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(cercaResidenti).toHaveBeenCalled());
  });

  test('togliendole tutte non salva e spiega perché', async () => {
    render(<Residenti />);
    const d = await apri('Maria Rossi');
    fireEvent.click(casella('Condominio Via Milano 12'));
    fireEvent.click(d.getByRole('button', { name: 'Salva' }));
    expect(d.getByText(/Scegli almeno una palazzina/)).toBeTruthy();
    expect(impostaPalazzine).not.toHaveBeenCalled();
  });

  test('rete caduta: lo dice e resta aperto con le scelte fatte', async () => {
    impostaPalazzine.mockRejectedValue(new Error('rete'));
    render(<Residenti />);
    const d = await apri('Maria Rossi');
    fireEvent.click(casella('Residenza Gramsci'));
    fireEvent.click(d.getByRole('button', { name: 'Salva' }));
    expect((await d.findByRole('alert')).textContent).toMatch(/non salvate.*riprova/i);
    expect(casella('Residenza Gramsci').checked).toBe(true);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});

describe('Residenti: nuova palazzina', () => {
  const apri = async () => {
    render(<Residenti />);
    await screen.findByText('Maria Rossi');
    fireEvent.click(screen.getByRole('button', { name: 'Nuova palazzina' }));
    return within(screen.getByRole('dialog', { name: 'Nuova palazzina' }));
  };
  const compila = (d: ReturnType<typeof within>, nome: string, indirizzo: string) => {
    fireEvent.change(d.getByLabelText('Nome'), { target: { value: nome } });
    fireEvent.change(d.getByLabelText('Indirizzo'), { target: { value: indirizzo } });
  };

  test('senza nome né indirizzo non salva e dice cosa manca', async () => {
    const d = await apri();
    fireEvent.click(d.getByRole('button', { name: 'Aggiungi palazzina' }));
    expect(d.getByText('Scrivi il nome della palazzina.')).toBeTruthy();
    expect(d.getByText('Scrivi l’indirizzo.')).toBeTruthy();
    expect(document.activeElement).toBe(d.getByLabelText('Nome'));
    expect(creaPalazzina).not.toHaveBeenCalled();
  });

  test('aggiunta, la palazzina è già scelta nel filtro: il prossimo residente nasce lì', async () => {
    const nuova = { id: 'roma', nome: 'Condominio Via Roma 5' };
    creaPalazzina.mockResolvedValue(nuova);
    const d = await apri();
    caricaPalazzineMie.mockResolvedValue([...PALAZZINE, nuova]);
    compila(d, ' Condominio Via Roma 5 ', ' Via Roma 5, Brescia ');
    fireEvent.click(d.getByRole('button', { name: 'Aggiungi palazzina' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(creaPalazzina).toHaveBeenCalledWith('Condominio Via Roma 5', 'Via Roma 5, Brescia');
    expect(toast.success).toHaveBeenCalledWith('Condominio Via Roma 5 aggiunta');
    await waitFor(() => expect((screen.getByLabelText('Palazzina') as HTMLSelectElement).value).toBe('roma'));
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo residente' }));
    expect((within(screen.getByRole('dialog')).getByLabelText('Condominio Via Roma 5') as HTMLInputElement).checked).toBe(true);
  });

  test('un nome già usato resta nel modulo con l’errore sotto il campo', async () => {
    creaPalazzina.mockResolvedValue('nome-usato');
    const d = await apri();
    compila(d, 'Condominio Via Milano 12', 'Via Milano 12');
    fireEvent.click(d.getByRole('button', { name: 'Aggiungi palazzina' }));
    expect(await d.findByText('C’è già una palazzina con questo nome.')).toBeTruthy();
    expect(d.getByLabelText('Nome').getAttribute('aria-invalid')).toBe('true');
  });

  test('senza rete lo dice e lascia riprovare', async () => {
    creaPalazzina.mockRejectedValue(new Error('rete'));
    const d = await apri();
    compila(d, 'Condominio Via Roma 5', 'Via Roma 5');
    fireEvent.click(d.getByRole('button', { name: 'Aggiungi palazzina' }));
    expect((await d.findByRole('alert')).textContent).toContain('Controlla la rete');
    expect(d.getByRole('button', { name: 'Riprova' })).toBeTruthy();
  });
});
