// @vitest-environment node
// (Il Blob di Node si può salvare in IndexedDB; quello di jsdom no.)
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { accoda, avviaSincronizzazione, CodaNonDisponibile, elencoCoda, SegnalazioneNonValida, sincronizza, svuotaCoda } from './coda';

const PALAZZINA = '11111111-1111-4111-8111-111111111111';
const AUTORE = '22222222-2222-4222-8222-222222222222';
const foto = (n: number) => Array.from({ length: n }, (_, i) => new Blob([`foto ${i}`], { type: 'image/jpeg' }));

/**
 * Supabase finto. `cadeDopo`: quante upload riescono prima che "cada la rete".
 * `giaPresenti`: percorsi che lo storage ha già (risponde 409 come quello vero).
 */
function clienteFinto({ cadeDopo = Infinity, giaPresenti = [] as string[] } = {}) {
  const chiamate = { upsert: [] as { tabella: string; riga: Record<string, unknown> }[], upload: [] as string[] };
  let uploadRiuscite = 0;
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: AUTORE } } }, error: null }) },
    from: (tabella: string) => ({
      upsert: async (riga: Record<string, unknown>) => {
        chiamate.upsert.push({ tabella, riga });
        return { error: null };
      },
    }),
    storage: {
      from: () => ({
        upload: async (path: string) => {
          chiamate.upload.push(path);
          if (giaPresenti.includes(path)) {
            return { data: null, error: { name: 'StorageApiError', status: 400, statusCode: '409', message: 'The resource already exists' } };
          }
          if (uploadRiuscite >= cadeDopo) return { data: null, error: { name: 'StorageUnknownError', message: 'Failed to fetch' } };
          uploadRiuscite++;
          return { data: { path }, error: null };
        },
      }),
    },
  };
  return { client: client as unknown as SupabaseClient, chiamate, riattivaRete: () => (cadeDopo = Infinity) };
}

beforeEach(async () => {
  await svuotaCoda();
});

describe('accoda', () => {
  test('salva la segnalazione con id generati sul telefono', async () => {
    const s = await accoda({ palazzina_id: PALAZZINA, descrizione: 'Perdita in garage', foto: foto(2) });
    expect(s.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(s.foto.map((f) => f.inviata)).toEqual([false, false]);
    expect((await elencoCoda()).map((x) => x.id)).toEqual([s.id]);
  });

  test.each([
    ['0 foto', 0, 'Perdita'],
    ['7 foto', 7, 'Perdita'],
    ['descrizione vuota', 1, '   '],
    ['descrizione di 281 caratteri', 1, 'a'.repeat(281)],
  ])('rifiuta %s', async (_, nFoto, descrizione) => {
    await expect(accoda({ palazzina_id: PALAZZINA, descrizione, foto: foto(nFoto) })).rejects.toBeInstanceOf(SegnalazioneNonValida);
    expect(await elencoCoda()).toEqual([]);
  });

  test('IndexedDB non disponibile → CodaNonDisponibile (la app non dirà «inviato»)', async () => {
    vi.stubGlobal('indexedDB', undefined);
    try {
      await expect(accoda({ palazzina_id: PALAZZINA, descrizione: 'Perdita', foto: foto(1) })).rejects.toBeInstanceOf(CodaNonDisponibile);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('sincronizza', () => {
  test('la rete cade dopo 2 foto su 4 → inviate 2, in attesa 2, niente perso', async () => {
    const s = await accoda({ palazzina_id: PALAZZINA, descrizione: 'Perdita', foto: foto(4) });
    const { client } = clienteFinto({ cadeDopo: 2 });

    expect(await sincronizza(client)).toEqual({ inviate: 2, inAttesa: 2 });
    const [inCoda] = await elencoCoda();
    expect(inCoda.id).toBe(s.id);
    expect(inCoda.foto.map((f) => f.inviata)).toEqual([true, true, false, false]);
  });

  test('seconda sincronizza → 4 foto inviate, 4 upload in tutto, una sola creazione della segnalazione', async () => {
    const s = await accoda({ palazzina_id: PALAZZINA, descrizione: 'Perdita', foto: foto(4) });
    const { client, chiamate, riattivaRete } = clienteFinto({ cadeDopo: 2 });

    await sincronizza(client);
    riattivaRete();
    expect(await sincronizza(client)).toEqual({ inviate: 2, inAttesa: 0 });

    // 3 upload alla prima (la terza fallisce) + 2 alla seconda: nessuna foto già inviata viene ricaricata.
    expect(new Set(chiamate.upload).size).toBe(4);
    expect(chiamate.upload.filter((p) => p.endsWith(`${s.foto[0].id}.jpg`))).toHaveLength(1);
    expect(chiamate.upsert.filter((c) => c.tabella === 'segnalazioni' && c.riga.id === s.id)).toHaveLength(1);
    expect(chiamate.upsert.filter((c) => c.tabella === 'segnalazione_foto')).toHaveLength(4);
  });

  test('percorso nello storage: {palazzina}/{segnalazione}/{foto}.jpg, autore = chi è entrato', async () => {
    const s = await accoda({ palazzina_id: PALAZZINA, descrizione: 'Perdita', foto: foto(1) });
    const { client, chiamate } = clienteFinto();
    await sincronizza(client);
    expect(chiamate.upload).toEqual([`${PALAZZINA}/${s.id}/${s.foto[0].id}.jpg`]);
    expect(chiamate.upsert[0]).toEqual({
      tabella: 'segnalazioni',
      riga: { id: s.id, palazzina_id: PALAZZINA, autore: AUTORE, descrizione: 'Perdita' },
    });
  });

  test('upload risponde «already exists» → contata come inviata', async () => {
    const s = await accoda({ palazzina_id: PALAZZINA, descrizione: 'Perdita', foto: foto(1) });
    const { client } = clienteFinto({ giaPresenti: [`${PALAZZINA}/${s.id}/${s.foto[0].id}.jpg`] });
    expect(await sincronizza(client)).toEqual({ inviate: 1, inAttesa: 0 });
  });

  test('la voce esce dalla coda solo quando tutto è confermato', async () => {
    await accoda({ palazzina_id: PALAZZINA, descrizione: 'Perdita', foto: foto(2) });
    const { client, riattivaRete } = clienteFinto({ cadeDopo: 1 });
    await sincronizza(client);
    expect(await elencoCoda()).toHaveLength(1);
    riattivaRete();
    await sincronizza(client);
    expect(await elencoCoda()).toEqual([]);
  });
});

describe('avviaSincronizzazione', () => {
  test('sincronizza subito all’avvio e si ferma con la funzione restituita', async () => {
    await accoda({ palazzina_id: PALAZZINA, descrizione: 'Perdita', foto: foto(1) });
    const { client, chiamate } = clienteFinto();
    vi.stubGlobal('window', new EventTarget()); // in Node non c'è window: basta qualcosa che emetta «online»
    const ferma = avviaSincronizzazione(client);
    await vi.waitFor(async () => expect(await elencoCoda()).toEqual([]));
    ferma();
    vi.unstubAllGlobals();
    expect(chiamate.upload).toHaveLength(1);
  });

  test('dopo «accoda» parte subito, senza aspettare i 15 secondi', async () => {
    const { client, chiamate } = clienteFinto();
    vi.stubGlobal('window', new EventTarget());
    const ferma = avviaSincronizzazione(client);
    try {
      await new Promise((r) => setTimeout(r, 20)); // primo giro (coda vuota) finito
      await accoda({ palazzina_id: PALAZZINA, descrizione: 'Perdita', foto: foto(1) });
      await vi.waitFor(async () => expect(await elencoCoda()).toEqual([]), { timeout: 2000 });
      expect(chiamate.upload).toHaveLength(1);
    } finally {
      ferma();
      vi.unstubAllGlobals();
    }
  });
});
