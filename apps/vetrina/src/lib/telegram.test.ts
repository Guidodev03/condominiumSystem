import { describe, expect, test, vi } from 'vitest';
import { notificaTelegram, testoTelegram } from './telegram';

const r = { nome: 'Paola Neri', studio: 'Studio Neri', n_condomini: 72, telefono: '+393331234567' };
const env = { token: '123:abc', chatId: '42' };

describe('testoTelegram', () => {
  test('avvisa e dice dove trovare i dati, ma a Telegram non arriva niente di personale', () => {
    const t = testoTelegram(r);
    expect(t).toContain('72 condomini');
    expect(t).toContain('«Richieste di prova»');
    for (const pezzo of ['Paola', 'Neri', '3331234567']) expect(t).not.toContain(pezzo);
  });
  test('un solo condominio', () => expect(testoTelegram({ ...r, n_condomini: 1 })).toContain('1 condominio'));
});

describe('notificaTelegram', () => {
  test('senza token o chat non chiama nessuno', async () => {
    const f = vi.fn();
    expect(await notificaTelegram(r, {}, f)).toBe('non-configurata');
    expect(await notificaTelegram(r, { token: '', chatId: '42' }, f)).toBe('non-configurata');
    expect(f).not.toHaveBeenCalled();
  });
  test('200 → inviata, con testo semplice', async () => {
    const f = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    expect(await notificaTelegram(r, env, f)).toBe('inviata');
    const [url, opzioni] = f.mock.calls[0];
    expect(url).toBe('https://api.telegram.org/bot123:abc/sendMessage');
    expect(opzioni.method).toBe('POST');
    expect(JSON.parse(opzioni.body)).toEqual({ chat_id: '42', text: testoTelegram(r) });
  });
  test('500 o rete assente → errore, senza eccezioni', async () => {
    expect(await notificaTelegram(r, env, vi.fn().mockResolvedValue(new Response('', { status: 500 })))).toBe('errore');
    expect(await notificaTelegram(r, env, vi.fn().mockRejectedValue(new TypeError('rete')))).toBe('errore');
  });
});
