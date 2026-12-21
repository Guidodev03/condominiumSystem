// Gestione degli utenti dal pannello dello studio: nuovi residenti e cambio di palazzine.
// Gli utenti creati qui vengono tolti alla fine: i dati di prova non cambiano.
import { afterAll, describe, expect, test } from 'vitest';
import { DOCUMENTI, PALAZZINE, emailResidente } from '../scripts/dati-demo.mjs';
import { clienteAnon, clienteResidente, clienteServizio, clienteStaff } from './helpers';

const SARA = 'sara@studio-marelli.test';
const servizio = clienteServizio();
const creati: string[] = [];

afterAll(async () => {
  for (const id of creati) await servizio.auth.admin.deleteUser(id);
});

/** Un cognome che non esiste ancora, così il numero atteso è sempre 01. Solo lettere A–Z. */
const cognomeNuovo = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => String.fromCharCode(65 + (b % 26))).join('');

type NuovoResidente = { user_id: string; codice: string; segreto: string };

async function creaResidente(nome: string, palazzine: string[]) {
  const sara = await clienteStaff(SARA);
  const risposta = await sara.rpc('crea_residente', { p_nome: nome, p_palazzine: palazzine }).single<NuovoResidente>();
  if (risposta.data) creati.push(risposta.data.user_id);
  return risposta;
}

describe('crea_residente', () => {
  test('lo staff crea un residente che entra con la lettera e vede solo la sua palazzina', async () => {
    const cognome = cognomeNuovo();
    const { data, error } = await creaResidente(`Prova Città${cognome}`, [PALAZZINE.milano.id]);
    expect(error).toBeNull();
    // Accenti tolti, solo lettere maiuscole, primo numero libero.
    expect(data!.codice).toBe(`CITTA${cognome}01`);
    expect(data!.segreto).toMatch(/^[0-9a-f]{48}$/);

    const residente = clienteAnon();
    const accesso = await residente.auth.signInWithPassword({ email: emailResidente(data!.codice), password: data!.segreto });
    expect(accesso.error).toBeNull();
    const { data: profilo } = await residente.from('profili').select('nome, ruolo, codice').single();
    expect(profilo).toEqual({ nome: `Prova Città${cognome}`, ruolo: 'residente', codice: `CITTA${cognome}01` });
    const { data: documenti } = await residente.from('documenti').select('palazzina_id');
    expect(documenti!.length).toBe(DOCUMENTI.filter((d) => d.palazzina === 'milano').length);
    expect(new Set(documenti!.map((d) => d.palazzina_id))).toEqual(new Set([PALAZZINE.milano.id]));
  });

  test('lo stesso cognome riceve il numero successivo', async () => {
    const cognome = cognomeNuovo();
    const primo = await creaResidente(`Anna ${cognome}`, [PALAZZINE.milano.id]);
    const secondo = await creaResidente(`Bruno ${cognome}`, [PALAZZINE.venezia.id]);
    expect(primo.data!.codice).toBe(`${cognome}01`);
    expect(secondo.data!.codice).toBe(`${cognome}02`);
  });

  test('un residente e chi non è entrato non possono', async () => {
    const cognome = cognomeNuovo();
    for (const c of [await clienteResidente('ROSSI01'), clienteAnon()]) {
      const { error } = await c.rpc('crea_residente', { p_nome: `Abusivo ${cognome}`, p_palazzine: [PALAZZINE.milano.id] });
      expect(error?.code).toBe('42501');
    }
    expect((await servizio.from('profili').select('user_id').eq('nome', `Abusivo ${cognome}`)).data).toEqual([]);
  });

  test('senza nome o senza palazzine non crea niente', async () => {
    const cognome = cognomeNuovo();
    const senzaNome = await creaResidente('   ', [PALAZZINE.milano.id]);
    const senzaPalazzine = await creaResidente(`Vuoto ${cognome}`, []);
    expect(senzaNome.error).not.toBeNull();
    expect(senzaPalazzine.error).not.toBeNull();
    expect((await servizio.from('profili').select('user_id').eq('nome', `Vuoto ${cognome}`)).data).toEqual([]);
  });
});

describe('imposta_palazzine', () => {
  const palazzineDi = async (user_id: string) =>
    new Set(((await servizio.from('residenze').select('palazzina_id').eq('user_id', user_id)).data ?? []).map((r) => r.palazzina_id));

  test('lo staff cambia le palazzine e il residente vede i documenti di quelle nuove', async () => {
    const { data: r } = await creaResidente(`Trasloco ${cognomeNuovo()}`, [PALAZZINE.milano.id]);
    const sara = await clienteStaff(SARA);
    const { error } = await sara.rpc('imposta_palazzine', { p_user: r!.user_id, p_palazzine: [PALAZZINE.venezia.id, PALAZZINE.gramsci.id] });
    expect(error).toBeNull();
    expect(await palazzineDi(r!.user_id)).toEqual(new Set([PALAZZINE.venezia.id, PALAZZINE.gramsci.id]));

    const residente = clienteAnon();
    await residente.auth.signInWithPassword({ email: emailResidente(r!.codice), password: r!.segreto });
    const { data: documenti } = await residente.from('documenti').select('palazzina_id');
    expect(new Set(documenti!.map((d) => d.palazzina_id))).toEqual(new Set([PALAZZINE.venezia.id, PALAZZINE.gramsci.id]));
  });

  test('senza palazzine o con una che non esiste: errore, e restano quelle di prima', async () => {
    const { data: r } = await creaResidente(`Fermo ${cognomeNuovo()}`, [PALAZZINE.milano.id]);
    const sara = await clienteStaff(SARA);
    for (const palazzine of [[], [crypto.randomUUID()], [PALAZZINE.venezia.id, crypto.randomUUID()]]) {
      const { error } = await sara.rpc('imposta_palazzine', { p_user: r!.user_id, p_palazzine: palazzine });
      expect(error?.code).toBe('22023');
    }
    expect(await palazzineDi(r!.user_id)).toEqual(new Set([PALAZZINE.milano.id]));
  });

  test('una persona dello studio non riceve palazzine', async () => {
    const { data: staff } = await servizio.from('profili').select('user_id').eq('ruolo', 'dipendente').limit(1).single();
    const sara = await clienteStaff(SARA);
    const { error } = await sara.rpc('imposta_palazzine', { p_user: staff!.user_id, p_palazzine: [PALAZZINE.milano.id] });
    expect(error?.code).toBe('P0002');
    expect(await palazzineDi(staff!.user_id)).toEqual(new Set());
  });

  test('un residente e chi non è entrato non possono', async () => {
    const { data: r } = await creaResidente(`Bersaglio ${cognomeNuovo()}`, [PALAZZINE.milano.id]);
    for (const c of [await clienteResidente('ROSSI01'), clienteAnon()]) {
      const { error } = await c.rpc('imposta_palazzine', { p_user: r!.user_id, p_palazzine: [PALAZZINE.gramsci.id] });
      expect(error?.code).toBe('42501');
    }
    expect(await palazzineDi(r!.user_id)).toEqual(new Set([PALAZZINE.milano.id]));
  });
});
