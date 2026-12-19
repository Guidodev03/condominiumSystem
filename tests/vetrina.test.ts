// R5 e R6: la vetrina vera, compilata, davanti al Supabase locale vero.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { clienteServizio } from './helpers';

const STUDIO = `Studio Test ${Date.now()}`;
const servizio = clienteServizio();
const PORTA = 4399;
const base = `http://localhost:${PORTA}`;
const cartella = fileURLToPath(new URL('../apps/vetrina', import.meta.url));
const USCITA = 'node_modules/.vetrina-test'; // non tocca la `dist` di chi sta lavorando
let server: ChildProcess;

beforeAll(async () => {
  // Con VITEST attivo Astro si spegne: serve un processo a parte, senza quella variabile.
  const { VITEST, NODE_ENV, ...ambiente } = process.env;
  execFileSync('npx', ['astro', 'build', '--outDir', USCITA], { cwd: cartella, env: ambiente, stdio: 'pipe' });
  server = spawn('node', ['--env-file=.env', `${USCITA}/server/entry.mjs`], {
    cwd: cartella,
    // Chi ha configurato il suo bot non deve ricevere messaggi dai test.
    env: { ...ambiente, HOST: 'localhost', PORT: String(PORTA), TELEGRAM_BOT_TOKEN: '', TELEGRAM_CHAT_ID: '' },
    stdio: 'ignore',
  });
  await vi.waitFor(() => fetch(base), { timeout: 20_000, interval: 100 });
}, 60_000);

afterAll(async () => {
  server?.kill();
  await servizio.from('richieste_prova').delete().eq('studio', STUDIO);
});

const invia = (campi: Record<string, string>, origin = base) =>
  fetch(`${base}/api/prova`, { method: 'POST', body: new URLSearchParams(campi), headers: { origin }, redirect: 'manual' });
const giusto = { nome: 'Paola Neri', studio: STUDIO, n_condomini: '72', telefono: '333-1234567' };
const righe = async () => (await servizio.from('richieste_prova').select('*').eq('studio', STUDIO)).data!;

describe('pagina pubblica', () => {
  test('mostra il testo e i tre prezzi salvati, già nell’HTML', async () => {
    const { data } = await servizio.from('pagina_pubblica').select('*').single();
    const html = await (await fetch(base)).text();
    for (const p of [data.prezzo_fino_50, data.prezzo_51_150, data.prezzo_oltre_150]) expect(html).toContain(`${p.toLocaleString('it-IT')} €`);
  });

  test('le chiavi segrete non arrivano al browser', async () => {
    const html = await (await fetch(base)).text();
    expect(html).not.toMatch(/service_role|eyJhbGci|sb_secret/);
  });
});

describe('richiesta di prova', () => {
  test('dati sbagliati: torna il modulo con gli errori e quello che era scritto, e non salva', async () => {
    const r = await invia({ ...giusto, telefono: 'ciao', n_condomini: '0' });
    expect(r.status).toBe(422);
    const html = await r.text();
    expect(html).toContain('value="Paola Neri"');
    expect(html).toContain('id="errore-telefono"');
    expect(html).toContain('id="errore-n_condomini"');
    expect(html).not.toContain('id="errore-nome"');
    expect(await righe()).toEqual([]);
  });

  test('dati giusti: riga salvata e pagina di conferma', async () => {
    const r = await invia(giusto);
    expect(r.status).toBe(303);
    expect(r.headers.get('location')).toBe('/grazie');
    expect(await righe()).toMatchObject([
      { nome: 'Paola Neri', n_condomini: 72, telefono: '3331234567', notificata_at: null, errore_notifica: 'non configurata' },
    ]);
    expect(await (await fetch(`${base}/grazie`)).text()).toContain('Marelli ti richiama al più presto');
  });

  test('un modulo inviato da un altro sito viene rifiutato', async () => {
    expect((await invia(giusto, 'https://altro.example')).status).toBe(403);
  });

  test('chi apre /api/prova a mano torna alla pagina', async () => {
    const r = await fetch(`${base}/api/prova`, { redirect: 'manual' });
    expect(r.headers.get('location')).toBe('/');
  });
});
