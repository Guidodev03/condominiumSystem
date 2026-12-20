import type { RichiestaProva } from './prova';

const ATTESA_MAX = 5000; // ms: il collega sta aspettando la pagina di conferma

/** Nessun dato personale: Telegram è un servizio esterno. Nome e telefono si leggono nello studio. */
export function testoTelegram(r: RichiestaProva): string {
  return [
    'Nuova richiesta di prova',
    r.n_condomini === 1 ? '1 condominio' : `${r.n_condomini} condomini`,
    'Nome e telefono sono nello studio, in «Richieste di prova».',
  ].join('\n');
}

/** Non lancia mai: la richiesta è già salvata, un avviso mancato non deve diventare un errore per il collega. */
export async function notificaTelegram(
  r: RichiestaProva,
  env: { token?: string; chatId?: string },
  fetchFn: typeof fetch = fetch,
): Promise<'inviata' | 'non-configurata' | 'errore'> {
  if (!env.token || !env.chatId) return 'non-configurata';
  try {
    const risposta = await fetchFn(`https://api.telegram.org/bot${env.token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: env.chatId, text: testoTelegram(r) }),
      signal: AbortSignal.timeout(ATTESA_MAX),
    });
    return risposta.ok ? 'inviata' : 'errore';
  } catch {
    return 'errore';
  }
}
