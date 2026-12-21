// Segnalazioni finte sulle ultime 8 settimane, per vedere la «Panoramica» piena.
//   npm run guasti-demo            le aggiunge (rilanciarlo le rinnova, senza doppioni)
//   npm run guasti-demo -- --togli le cancella
// Tocca solo le righe con gli id qui sotto: le segnalazioni vere restano. Sono senza foto.
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { PALAZZINE, RESIDENTI } from './dati-demo.mjs';

const env = Object.fromEntries(
  readFileSync('.env.test', 'utf8').split('\n').filter((r) => r.includes('='))
    .map((r) => [r.slice(0, r.indexOf('=')), r.slice(r.indexOf('=') + 1)]),
);
if (!['127.0.0.1', 'localhost'].includes(new URL(env.SUPABASE_URL).hostname)) {
  throw new Error('Dati finti solo sul Supabase locale.');
}
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
function ok({ data, error }, cosa) {
  if (error) throw new Error(`${cosa}: ${error.message}`);
  return data;
}

const PER_SETTIMANA = [3, 5, 4, 7, 6, 9, 5, 4]; // dalla più vecchia a quella in corso
const GUASTI = [
  'Perdita d’acqua dal tubo vicino al box 12', 'Luce delle scale spenta al terzo piano', 'Portone che non si chiude',
  'Ascensore fermo tra il primo e il secondo piano', 'Citofono muto', 'Cancello del garage bloccato',
  'Infiltrazione sul soffitto dell’ultimo piano', 'Vetro rotto nell’androne', 'Caldaia in blocco', 'Grondaia staccata sul cortile',
];
const GIORNO = 86_400_000;
const totale = PER_SETTIMANA.reduce((a, b) => a + b, 0);
const id = (n) => `00000000-0000-4000-d000-${String(n).padStart(12, '0')}`;

ok(await db.from('segnalazioni').delete().in('id', Array.from({ length: totale }, (_, n) => id(n))), 'pulizia');
if (process.argv.includes('--togli')) {
  console.log('Segnalazioni finte cancellate.');
  process.exit();
}

const profili = ok(await db.from('profili').select('user_id, codice').eq('ruolo', 'residente'), 'residenti');
const adesso = new Date();
const daLunedi = (adesso.getDay() + 6) % 7;
const lunedi = (indietro) => new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() - daLunedi - indietro * 7).getTime();

let n = 0;
const righe = PER_SETTIMANA.flatMap((quante, settimana) => {
  const inizio = lunedi(PER_SETTIMANA.length - 1 - settimana);
  const fine = Math.min(inizio + 7 * GIORNO, adesso.getTime()); // mai nel futuro
  return Array.from({ length: quante }, (_, i) => {
    const residente = RESIDENTI[n % RESIDENTI.length];
    const creata = inizio + ((i + 0.5) / quante) * (fine - inizio);
    const dopo = (giorni) => new Date(Math.min(creata + giorni * GIORNO, adesso.getTime())).toISOString();
    // Le vecchie sono quasi tutte chiuse, le ultime due settimane sono ancora da seguire.
    const stato = settimana >= 6 ? (i % 2 ? 'presa_in_carico' : 'aperta') : n % 11 === 10 ? 'aperta' : 'chiusa';
    return {
      id: id(n),
      palazzina_id: PALAZZINE[residente.palazzine[n % residente.palazzine.length]].id,
      autore: profili.find((p) => p.codice === residente.codice).user_id,
      descrizione: GUASTI[n++ % GUASTI.length],
      stato,
      created_at: new Date(creata).toISOString(),
      presa_in_carico_at: stato === 'aperta' ? null : dopo(1),
      chiusa_at: stato === 'chiusa' ? dopo(5) : null,
    };
  });
});
ok(await db.from('segnalazioni').insert(righe), 'segnalazioni');
const conta = (s) => righe.filter((r) => r.stato === s).length;
console.log(`${righe.length} segnalazioni finte: ${conta('aperta')} aperte, ${conta('presa_in_carico')} in corso, ${conta('chiusa')} chiuse.`);
