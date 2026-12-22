// Gestione degli utenti dal pannello dello studio: nuovi residenti e cambio di palazzine.
// Gli utenti creati qui vengono tolti alla fine: i dati di prova non cambiano.
import { afterAll, describe, expect, test } from 'vitest';
import { DOCUMENTI, PALAZZINE, emailResidente } from '../scripts/dati-demo.mjs';
import { clienteAnon, clienteResidente, clienteServizio, clienteStaff } from './helpers';

const SARA = 'sara@studio-marelli.test';
const GIANCARLO = 'giancarlo@studio-marelli.test';
const servizio = clienteServizio();
const creati: string[] = [];
const emailInviate: string[] = [];

// Mailpit: la casella finta di Supabase locale (config.toml, [inbucket]). Qui arrivano le email di Auth.
const MAILPIT = 'http://127.0.0.1:54324/api/v1';

afterAll(async () => {
  for (const id of creati) await servizio.auth.admin.deleteUser(id);
  for (const email of emailInviate) {
    const { messages } = await (await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
    const IDs = messages.map((m: { ID: string }) => m.ID);
    if (IDs.length) await fetch(`${MAILPIT}/messages`, { method: 'DELETE', body: JSON.stringify({ IDs }) });
  }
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

describe('dipendenti', () => {
  const emailNuova = () => `prova-${cognomeNuovo().toLowerCase()}@studio-marelli.test`;

  async function creaDipendente(nome: string, email: string) {
    const giancarlo = await clienteStaff(GIANCARLO);
    const risposta = await giancarlo.rpc('crea_dipendente', { p_nome: nome, p_email: email });
    if (risposta.data) creati.push(risposta.data as string);
    return risposta;
  }

  /** L'ultima email arrivata a quell'indirizzo; Auth la manda subito, ma non nello stesso istante. */
  async function emailPer(indirizzo: string): Promise<{ Subject: string; Text: string }> {
    emailInviate.push(indirizzo);
    for (let i = 0; i < 30; i++) {
      const { messages } = await (await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${indirizzo}"`)}`)).json();
      if (messages.length) return (await fetch(`${MAILPIT}/message/${messages[0].ID}`)).json();
      await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error(`nessuna email per ${indirizzo}`);
  }

  test('il titolare aggiunge un dipendente: nell’elenco c’è, con l’invito in attesa', async () => {
    const email = emailNuova();
    const { data: id, error } = await creaDipendente('Prova Dipendente', email);
    expect(error).toBeNull();
    const giancarlo = await clienteStaff(GIANCARLO);
    const { data: elenco } = await giancarlo.rpc('elenco_staff');
    expect(elenco).toContainEqual({ user_id: id, nome: 'Prova Dipendente', ruolo: 'dipendente', email, ultimo_accesso: null });
  });

  test('gli arriva l’email per scegliere la password, e con quella entra', async () => {
    const email = emailNuova();
    await creaDipendente('Prova Invito', email);
    const invio = await clienteAnon().auth.resetPasswordForEmail(email, { redirectTo: 'http://localhost:5173/studio/password' });
    expect(invio.error).toBeNull();

    const arrivata = await emailPer(email);
    expect(arrivata.Subject).toBe('Imposta la tua password del Pianerottolo');
    const link = arrivata.Text.match(/http\S+\/auth\/v1\/verify\S+/)?.[0];
    expect(link).toMatch(/type=recovery/);
    expect(decodeURIComponent(link!)).toContain('redirect_to=http://localhost:5173/studio/password');

    // Quello che fa il browser aprendo il link: Auth risponde con un redirect che porta l'accesso dopo «#».
    const risposta = await fetch(link!, { redirect: 'manual' });
    const frammento = new URLSearchParams(new URL(risposta.headers.get('location')!).hash.slice(1));
    const dipendente = clienteAnon();
    await dipendente.auth.setSession({ access_token: frammento.get('access_token')!, refresh_token: frammento.get('refresh_token')! });
    expect((await dipendente.auth.updateUser({ password: 'Una-password-lunga-2026' })).error).toBeNull();

    const accesso = await clienteAnon().auth.signInWithPassword({ email, password: 'Una-password-lunga-2026' });
    expect(accesso.error).toBeNull();
  }, 15_000); // aspetta l'email in Mailpit

  test('un dipendente, un residente e chi non è entrato non possono aggiungerne', async () => {
    const email = emailNuova();
    for (const c of [await clienteStaff(SARA), await clienteResidente('ROSSI01'), clienteAnon()]) {
      const { error } = await c.rpc('crea_dipendente', { p_nome: 'Abusivo', p_email: email });
      expect(error?.code).toBe('42501');
    }
    expect((await servizio.from('profili').select('user_id').eq('nome', 'Abusivo')).data).toEqual([]);
  });

  test('email già usata, email sbagliata o nome vuoto: errore', async () => {
    expect((await creaDipendente('Doppione', SARA.toUpperCase())).error?.code).toBe('23505');
    expect((await creaDipendente('Senza chiocciola', 'non-una-email')).error?.code).toBe('22023');
    expect((await creaDipendente('  ', emailNuova())).error?.code).toBe('22023');
  });

  test('solo il titolare legge l’elenco con le email', async () => {
    for (const c of [await clienteStaff(SARA), await clienteResidente('ROSSI01')]) {
      expect((await c.rpc('elenco_staff')).error?.code).toBe('42501');
    }
  });

  test('il titolare toglie un dipendente: non entra più e sparisce dall’elenco', async () => {
    const email = emailNuova();
    const { data: id } = await creaDipendente('Prova Uscita', email);
    await servizio.auth.admin.updateUserById(id as string, { password: 'Una-password-lunga-2026' });
    expect((await clienteAnon().auth.signInWithPassword({ email, password: 'Una-password-lunga-2026' })).error).toBeNull();

    const giancarlo = await clienteStaff(GIANCARLO);
    expect((await giancarlo.rpc('rimuovi_dipendente', { p_user: id })).error).toBeNull();
    expect((await clienteAnon().auth.signInWithPassword({ email, password: 'Una-password-lunga-2026' })).error).not.toBeNull();
    const { data: elenco } = await giancarlo.rpc('elenco_staff');
    expect((elenco as { user_id: string }[]).map((r) => r.user_id)).not.toContain(id);
  });

  test('non si toglie il titolare, né un residente; e un dipendente non toglie nessuno', async () => {
    const giancarlo = await clienteStaff(GIANCARLO);
    const { data: io } = await giancarlo.auth.getUser();
    const rossi = (await servizio.from('profili').select('user_id').eq('codice', 'ROSSI01').single()).data!.user_id;
    expect((await giancarlo.rpc('rimuovi_dipendente', { p_user: io.user!.id })).error?.code).toBe('P0002');
    expect((await giancarlo.rpc('rimuovi_dipendente', { p_user: rossi })).error?.code).toBe('P0002');

    const { data: id } = await creaDipendente('Prova Collega', emailNuova());
    const sara = await clienteStaff(SARA);
    expect((await sara.rpc('rimuovi_dipendente', { p_user: id })).error?.code).toBe('42501');
    expect((await servizio.from('profili').select('user_id').eq('user_id', id)).data).toHaveLength(1);
  });
});

describe('palazzine nuove', () => {
  const servizio = clienteServizio();
  const NOME = 'Condominio Via Prova 1';
  afterAll(async () => void (await servizio.from('palazzine').delete().ilike('nome', 'Condominio Via Prova%')));

  test('lo studio aggiunge una palazzina e la trova subito nell’elenco', async () => {
    const sara = await clienteStaff(SARA);
    const { data, error } = await sara.from('palazzine').insert({ nome: NOME, indirizzo: 'Via Prova 1, Brescia' }).select('id, nome').single();
    expect(error).toBeNull();
    expect(data!.nome).toBe(NOME);
    const { data: elenco } = await sara.from('palazzine').select('id');
    expect(elenco!.map((p) => p.id)).toContain(data!.id);
  });

  test('un residente non può aggiungere palazzine', async () => {
    const rossi = await clienteResidente('ROSSI01');
    const { error } = await rossi.from('palazzine').insert({ nome: 'Condominio Via Prova 2', indirizzo: 'Via Prova 2' });
    expect(error?.code).toBe('42501');
  });

  test('due palazzine con lo stesso nome no, anche con maiuscole diverse', async () => {
    const sara = await clienteStaff(SARA);
    const { error } = await sara.from('palazzine').insert({ nome: ' condominio via milano 12 ', indirizzo: 'Via Milano 12' });
    expect(error?.code).toBe('23505');
  });

  test('nome e indirizzo non possono essere vuoti', async () => {
    const sara = await clienteStaff(SARA);
    for (const riga of [{ nome: '  ', indirizzo: 'Via Prova 3' }, { nome: 'Condominio Via Prova 3', indirizzo: ' ' }]) {
      const { error } = await sara.from('palazzine').insert(riga);
      expect(error?.code).toBe('23514');
    }
  });
});
