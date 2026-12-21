// GDPR: cancellare un residente, scadenze di conservazione, file da eliminare.
// Utenti e righe sono creati qui e tolti alla fine: i dati di prova non cambiano.
import { afterAll, describe, expect, test } from 'vitest';
import { PALAZZINE } from '../scripts/dati-demo.mjs';
import { clienteAnon, clienteResidente, clienteServizio, clienteStaff } from './helpers';

const SARA = 'sara@studio-marelli.test';
const GIANCARLO = 'giancarlo@studio-marelli.test';
const servizio = clienteServizio();
const utenti: string[] = [];
const guasti: string[] = [];
const mesiFa = (n: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString();
};

afterAll(async () => {
  for (const id of utenti) await servizio.auth.admin.deleteUser(id);
  const { data } = await servizio.from('file_da_cancellare').select('percorso');
  const miei = (data ?? []).map((r) => r.percorso).filter((p) => guasti.some((g) => p.includes(g)));
  if (miei.length) {
    await servizio.storage.from('foto').remove(miei);
    await servizio.from('file_da_cancellare').delete().in('percorso', miei);
  }
  if (guasti.length) await servizio.from('segnalazioni').delete().in('id', guasti);
});

/** Un residente di prova con un guasto e una foto già arrivati. */
async function residenteConGuasto() {
  const codice = `GDPR${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const email = `${codice.toLowerCase()}@gdpr.test`;
  const password = crypto.randomUUID();
  const { data } = await servizio.auth.admin.createUser({ email, password, email_confirm: true });
  const user_id = data.user!.id;
  utenti.push(user_id);
  await servizio.from('profili').insert({ user_id, ruolo: 'residente', nome: 'Prova Gdpr', codice });
  await servizio.from('residenze').insert({ user_id, palazzina_id: PALAZZINE.milano.id });

  const client = clienteAnon();
  await client.auth.signInWithPassword({ email, password });
  const guasto = crypto.randomUUID();
  guasti.push(guasto);
  const foto = crypto.randomUUID();
  const percorso = `${PALAZZINE.milano.id}/${guasto}/${foto}.jpg`;
  const passi = [
    await client.from('segnalazioni').insert({ id: guasto, palazzina_id: PALAZZINE.milano.id, autore: user_id, descrizione: 'Sono Prova, interno 4' }),
    await client.storage.from('foto').upload(percorso, new Blob(['jpg'], { type: 'image/jpeg' })),
    await client.from('segnalazione_foto').insert({ id: foto, segnalazione_id: guasto, storage_path: percorso }),
  ];
  for (const p of passi) expect(p.error).toBeNull();
  return { user_id, client, guasto, percorso };
}

describe('cancella_residente', () => {
  test('un dipendente e un residente non possono', async () => {
    const r = await residenteConGuasto();
    for (const c of [await clienteStaff(SARA), await clienteResidente('ROSSI01'), clienteAnon()]) {
      expect((await c.rpc('cancella_residente', { p_user: r.user_id })).error).not.toBeNull();
    }
    expect((await servizio.from('profili').select('user_id').eq('user_id', r.user_id)).data).toHaveLength(1);
  });

  test('il titolare non può cancellare una persona dello studio', async () => {
    const { data } = await servizio.from('profili').select('user_id').eq('ruolo', 'dipendente').limit(1).single();
    const giancarlo = await clienteStaff(GIANCARLO);
    expect((await giancarlo.rpc('cancella_residente', { p_user: data!.user_id })).error).not.toBeNull();
  });

  test('toglie accesso, nome, testo e foto; del guasto restano palazzina, date e stato', async () => {
    const r = await residenteConGuasto();
    const giancarlo = await clienteStaff(GIANCARLO);
    expect((await giancarlo.rpc('cancella_residente', { p_user: r.user_id })).error).toBeNull();

    expect((await servizio.from('profili').select('user_id').eq('user_id', r.user_id)).data).toEqual([]);
    expect((await servizio.auth.admin.getUserById(r.user_id)).data.user).toBeNull();
    const { data: g } = await servizio.from('segnalazioni').select('*, segnalazione_foto(id)').eq('id', r.guasto).single();
    expect(g).toMatchObject({ autore: null, stato: 'aperta', palazzina_id: PALAZZINE.milano.id, segnalazione_foto: [] });
    expect(g.descrizione).not.toMatch(/Prova|interno/);

    // Il telefono ha ancora un token valido per un po': non deve più leggere niente.
    expect((await r.client.from('documenti').select('id')).data ?? []).toEqual([]);
    expect((await r.client.from('segnalazioni').select('id')).data ?? []).toEqual([]);

    // La foto va in lista; lo studio la elimina davvero e solo allora la riga sparisce.
    const sara = await clienteStaff(SARA);
    await sara.from('file_da_cancellare').delete().eq('percorso', r.percorso);
    expect((await servizio.from('file_da_cancellare').select('percorso').eq('percorso', r.percorso)).data).toHaveLength(1);
    await sara.storage.from('foto').remove([r.percorso]);
    await sara.from('file_da_cancellare').delete().eq('percorso', r.percorso);
    expect((await servizio.from('file_da_cancellare').select('percorso').eq('percorso', r.percorso)).data).toEqual([]);
    expect((await servizio.storage.from('foto').download(r.percorso)).data).toBeNull();
  });
});

describe('foto: chi può eliminare', () => {
  test('lo studio non elimina una foto che non è in lista, il residente nessuna', async () => {
    const r = await residenteConGuasto();
    await (await clienteStaff(SARA)).storage.from('foto').remove([r.percorso]);
    await r.client.storage.from('foto').remove([r.percorso]);
    expect((await servizio.storage.from('foto').download(r.percorso)).data).not.toBeNull();
    expect((await r.client.from('file_da_cancellare').select('percorso')).data ?? []).toEqual([]);
  });
});

describe('applica_scadenze', () => {
  test('nessuno la chiama dall’app', async () => {
    for (const c of [clienteAnon(), await clienteStaff(GIANCARLO)]) expect((await c.rpc('applica_scadenze')).error).not.toBeNull();
  });

  test('toglie i guasti chiusi da più di 24 mesi e le richieste di più di 12, e lascia il resto', async () => {
    const vecchio = await residenteConGuasto();
    const [recente, aperto] = [crypto.randomUUID(), crypto.randomUUID()];
    guasti.push(recente, aperto);
    const base = { palazzina_id: PALAZZINE.milano.id, autore: vecchio.user_id, descrizione: 'x', created_at: mesiFa(30) };
    await servizio.from('segnalazioni').insert([
      { ...base, id: recente, stato: 'chiusa', chiusa_at: mesiFa(23) },
      { ...base, id: aperto, stato: 'aperta', chiusa_at: null },
    ]);
    // Prima lo stato e poi la data: il trigger scrive chiusa_at quando lo stato cambia.
    await servizio.from('segnalazioni').update({ stato: 'chiusa' }).eq('id', vecchio.guasto);
    await servizio.from('segnalazioni').update({ chiusa_at: mesiFa(25) }).eq('id', vecchio.guasto);
    const studio = `Gdpr ${crypto.randomUUID()}`;
    const richiesta = { nome: 'P', studio, n_condomini: 1, telefono: '3331234567' };
    await servizio.from('richieste_prova').insert([{ ...richiesta, created_at: mesiFa(13) }, { ...richiesta, created_at: mesiFa(11) }]);

    expect((await servizio.rpc('applica_scadenze')).error).toBeNull();

    const { data: rimasti } = await servizio.from('segnalazioni').select('id').in('id', [vecchio.guasto, recente, aperto]);
    expect(rimasti!.map((x) => x.id).sort()).toEqual([recente, aperto].sort());
    expect((await servizio.from('file_da_cancellare').select('percorso').eq('percorso', vecchio.percorso)).data).toHaveLength(1);
    expect((await servizio.from('richieste_prova').select('id').eq('studio', studio)).data).toHaveLength(1);
    await servizio.from('richieste_prova').delete().eq('studio', studio);
  });
});
