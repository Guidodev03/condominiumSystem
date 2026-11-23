// V3: i documenti di una palazzina li vede solo chi ci abita.
// Questi test parlano con il Supabase locale vero, con utenti veri:
// se una policy RLS si rompe, uno di questi diventa rosso.
import { afterAll, describe, expect, test } from 'vitest';
import { DOCUMENTI, PALAZZINE, RESIDENTI, percorsoDocumento } from '../scripts/dati-demo.mjs';
import { clienteAnon, clienteResidente, clienteServizio, clienteStaff, idResidente } from './helpers';

const SARA = 'sara@studio-marelli.test';
const GIANCARLO = 'giancarlo@studio-marelli.test';
const docDi = (p: keyof typeof PALAZZINE) => DOCUMENTI.filter((d) => d.palazzina === p);

describe('documenti (R1, V3)', () => {
  test('residente vede solo documenti della sua palazzina', async () => {
    const rossi = await clienteResidente('ROSSI01');
    const { data, error } = await rossi.from('documenti').select('id, palazzina_id');
    expect(error).toBeNull();
    expect(data!.length).toBe(docDi('milano').length);
    expect(new Set(data!.map((d) => d.palazzina_id))).toEqual(new Set([PALAZZINE.milano.id]));
  });

  test("select per id di un documento di un'altra palazzina → vuoto", async () => {
    const rossi = await clienteResidente('ROSSI01');
    const docVenezia = docDi('venezia')[0];
    const { data, error } = await rossi.from('documenti').select('*').eq('id', docVenezia.id);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  test('createSignedUrl su percorso della propria palazzina → funziona', async () => {
    const rossi = await clienteResidente('ROSSI01');
    const d = docDi('milano')[0];
    const { data, error } = await rossi.storage.from('documenti').createSignedUrl(percorsoDocumento(PALAZZINE.milano.id, d.id), 60);
    expect(error).toBeNull();
    expect(data!.signedUrl).toContain('token=');
  });

  test('createSignedUrl su percorso di altra palazzina → errore', async () => {
    const rossi = await clienteResidente('ROSSI01');
    const d = docDi('venezia')[0];
    const { data, error } = await rossi.storage.from('documenti').createSignedUrl(percorsoDocumento(PALAZZINE.venezia.id, d.id), 60);
    expect(data).toBeNull();
    expect(error).not.toBeNull();
  });

  test('residente in due palazzine vede i documenti di entrambe', async () => {
    const verdi = await clienteResidente('VERDI01');
    const { data } = await verdi.from('documenti').select('palazzina_id');
    expect(new Set(data!.map((d) => d.palazzina_id))).toEqual(new Set([PALAZZINE.milano.id, PALAZZINE.gramsci.id]));
  });

  test('residente non può caricare documenti; dipendente sì', async () => {
    const rossi = await clienteResidente('ROSSI01');
    const nuovo = { palazzina_id: PALAZZINE.milano.id, tipo: 'verbale', titolo: 'falso', data_assemblea: '2026-05-01', storage_path: 'x.pdf' };
    const r = await rossi.from('documenti').insert(nuovo);
    expect(r.error).not.toBeNull();

    const sara = await clienteStaff(SARA);
    const s = await sara.from('documenti').insert(nuovo).select('id').single();
    expect(s.error).toBeNull();
    await clienteServizio().from('documenti').delete().eq('id', s.data!.id);
  });
});

describe('segnalazioni (R2, R4)', () => {
  const daRipulire: string[] = [];
  afterAll(async () => {
    if (daRipulire.length) await clienteServizio().from('segnalazioni').delete().in('id', daRipulire);
  });

  test('insert segnalazione sulla propria palazzina → funziona', async () => {
    const rossi = await clienteResidente('ROSSI01');
    const id = crypto.randomUUID();
    const { data: utente } = await rossi.auth.getUser();
    const { error } = await rossi.from('segnalazioni').insert({ id, palazzina_id: PALAZZINE.milano.id, autore: utente.user!.id, descrizione: 'Luce scale rotta' });
    expect(error).toBeNull();
    daRipulire.push(id);
  });

  test('insert segnalazione su altra palazzina → errore', async () => {
    const rossi = await clienteResidente('ROSSI01');
    const { data: utente } = await rossi.auth.getUser();
    const { error } = await rossi.from('segnalazioni').insert({ id: crypto.randomUUID(), palazzina_id: PALAZZINE.venezia.id, autore: utente.user!.id, descrizione: 'tentativo' });
    expect(error).not.toBeNull();
  });

  test("residente non vede le segnalazioni degli altri", async () => {
    const id = crypto.randomUUID();
    const servizio = clienteServizio();
    const autore = await idResidente('ESPOSITO01');
    await servizio.from('segnalazioni').insert({ id, palazzina_id: PALAZZINE.milano.id, autore, descrizione: 'Cancello bloccato' });
    daRipulire.push(id);

    const rossi = await clienteResidente('ROSSI01');
    const { data } = await rossi.from('segnalazioni').select('id').eq('id', id);
    expect(data).toEqual([]);
  });

  test('residente non può cambiare lo stato di una segnalazione', async () => {
    const rossi = await clienteResidente('ROSSI01');
    const id = crypto.randomUUID();
    const { data: utente } = await rossi.auth.getUser();
    await rossi.from('segnalazioni').insert({ id, palazzina_id: PALAZZINE.milano.id, autore: utente.user!.id, descrizione: 'Perdita in garage' });
    daRipulire.push(id);

    await rossi.from('segnalazioni').update({ stato: 'chiusa' }).eq('id', id);
    const { data } = await clienteServizio().from('segnalazioni').select('stato').eq('id', id).single();
    expect(data!.stato).toBe('aperta');
  });

  test('staff: cambio stato a presa_in_carico imposta presa_in_carico_at, poi chiusa imposta chiusa_at', async () => {
    const rossi = await clienteResidente('ROSSI01');
    const id = crypto.randomUUID();
    const { data: utente } = await rossi.auth.getUser();
    await rossi.from('segnalazioni').insert({ id, palazzina_id: PALAZZINE.milano.id, autore: utente.user!.id, descrizione: 'Ascensore fermo' });
    daRipulire.push(id);

    const sara = await clienteStaff(SARA);
    const a = await sara.from('segnalazioni').update({ stato: 'presa_in_carico' }).eq('id', id).select('presa_in_carico_at, chiusa_at').single();
    expect(a.error).toBeNull();
    expect(a.data!.presa_in_carico_at).not.toBeNull();
    expect(a.data!.chiusa_at).toBeNull();

    const b = await sara.from('segnalazioni').update({ stato: 'chiusa' }).eq('id', id).select('chiusa_at').single();
    expect(b.data!.chiusa_at).not.toBeNull();

    // Il residente vede la data sulla sua segnalazione.
    const { data } = await rossi.from('segnalazioni').select('stato, presa_in_carico_at').eq('id', id).single();
    expect(data!.stato).toBe('chiusa');
    expect(data!.presa_in_carico_at).not.toBeNull();
  });

  test('foto: residente carica nella propria palazzina, non in un’altra', async () => {
    const rossi = await clienteResidente('ROSSI01');
    const sid = crypto.randomUUID();
    const { data: utente } = await rossi.auth.getUser();
    await rossi.from('segnalazioni').insert({ id: sid, palazzina_id: PALAZZINE.milano.id, autore: utente.user!.id, descrizione: 'Infiltrazione' });
    daRipulire.push(sid);
    const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' });

    const ok = await rossi.storage.from('foto').upload(`${PALAZZINE.milano.id}/${sid}/${crypto.randomUUID()}.jpg`, jpeg);
    expect(ok.error).toBeNull();
    const ko = await rossi.storage.from('foto').upload(`${PALAZZINE.venezia.id}/${sid}/${crypto.randomUUID()}.jpg`, jpeg);
    expect(ko.error).not.toBeNull();

    await clienteServizio().storage.from('foto').remove([ok.data!.path]);
  });
});

describe('pagina pubblica e richieste di prova (R5, R6)', () => {
  test('anon legge pagina_pubblica', async () => {
    const { data, error } = await clienteAnon().from('pagina_pubblica').select('prezzo_fino_50, prezzo_51_150, prezzo_oltre_150').single();
    expect(error).toBeNull();
    expect(data!.prezzo_fino_50).toBeGreaterThan(0);
  });

  test('anon non legge richieste_prova', async () => {
    const servizio = clienteServizio();
    const { data: r } = await servizio.from('richieste_prova').insert({ nome: 'Test', studio: 'Studio Test', n_condomini: 10, telefono: '3331234567' }).select('id').single();
    const { data } = await clienteAnon().from('richieste_prova').select('*');
    expect(data).toEqual([]);
    await servizio.from('richieste_prova').delete().eq('id', r!.id);
  });

  test('pagina_pubblica: residente e dipendente non la modificano, il titolare sì', async () => {
    const servizio = clienteServizio();
    const { data: prima } = await servizio.from('pagina_pubblica').select('id, prezzo_fino_50').single();

    for (const c of [await clienteResidente('ROSSI01'), await clienteStaff(SARA)]) {
      await c.from('pagina_pubblica').update({ prezzo_fino_50: 1 }).eq('id', prima!.id);
      const { data } = await servizio.from('pagina_pubblica').select('prezzo_fino_50').single();
      expect(data!.prezzo_fino_50).toBe(prima!.prezzo_fino_50);
    }

    const marelli = await clienteStaff(GIANCARLO);
    const { error } = await marelli.from('pagina_pubblica').update({ prezzo_fino_50: prima!.prezzo_fino_50 + 1 }).eq('id', prima!.id);
    expect(error).toBeNull();
    const { data: dopo } = await servizio.from('pagina_pubblica').select('prezzo_fino_50').single();
    expect(dopo!.prezzo_fino_50).toBe(prima!.prezzo_fino_50 + 1);
    await servizio.from('pagina_pubblica').update({ prezzo_fino_50: prima!.prezzo_fino_50 }).eq('id', prima!.id);
  });
});

describe('rigenera_codice (lettera con QR)', () => {
  const ferrari = RESIDENTI.find((r) => r.codice === 'FERRARI01')!;
  afterAll(async () => {
    // Rimette il segreto dei dati demo, così CREDENZIALI.md resta valido.
    await clienteServizio().auth.admin.updateUserById(await idResidente('FERRARI01'), { password: ferrari.segreto });
  });

  test('un residente non può chiamarla', async () => {
    const rossi = await clienteResidente('ROSSI01');
    const { data: utente } = await rossi.auth.getUser();
    const { error } = await rossi.rpc('rigenera_codice', { p_user: utente.user!.id });
    expect(error).not.toBeNull();
  });

  test('il vecchio segreto non entra più, il nuovo sì', async () => {
    const id = await idResidente('FERRARI01');

    const sara = await clienteStaff(SARA);
    const { data: nuovo, error } = await sara.rpc('rigenera_codice', { p_user: id });
    expect(error).toBeNull();
    expect(typeof nuovo).toBe('string');
    expect((nuovo as string).length).toBeGreaterThanOrEqual(32);

    await expect(clienteResidente('FERRARI01')).rejects.toThrow(/login fallito/);
    await expect(clienteResidente('FERRARI01', nuovo as string)).resolves.toBeDefined();
  });
});
