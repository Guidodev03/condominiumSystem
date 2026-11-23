// Carica i dati di dimostrazione nel Supabase locale (dopo `supabase db reset`).
// Usa la service role: crea utenti Auth, profili, residenze, documenti e PDF.
// Scrive anche CREDENZIALI.md con i link di accesso dei residenti.
import { createClient } from '@supabase/supabase-js';
import { readFileSync, writeFileSync } from 'node:fs';
import { DOCUMENTI, PALAZZINE, RESIDENTI, STAFF, emailResidente, percorsoDocumento } from './dati-demo.mjs';

const env = Object.fromEntries(
  readFileSync('.env.test', 'utf8').split('\n').filter((r) => r.includes('='))
    .map((r) => [r.slice(0, r.indexOf('=')), r.slice(r.indexOf('=') + 1)]),
);
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function ok({ data, error }, cosa) {
  if (error) throw new Error(`${cosa}: ${error.message}`);
  return data;
}

async function creaUtente(email, password) {
  const r = await db.auth.admin.createUser({ email, password, email_confirm: true });
  return ok(r, `utente ${email}`).user.id;
}

/** Un PDF minimo ma valido, con una riga di testo: basta per la demo. */
function pdfMinimo(testo) {
  const t = testo.replace(/[()\\]/g, '').normalize('NFD').replace(/[^\x20-\x7e]/g, '');
  const stream = `BT /F1 14 Tf 50 780 Td (${t}) Tj ET`;
  const oggetti = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offset = [];
  oggetti.forEach((o, i) => { offset.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${oggetti.length + 1}\n0000000000 65535 f \n`;
  pdf += offset.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${oggetti.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Blob([pdf], { type: 'application/pdf' });
}

ok(await db.from('palazzine').insert(Object.values(PALAZZINE)), 'palazzine');

for (const s of STAFF) {
  const id = await creaUtente(s.email, s.password);
  ok(await db.from('profili').insert({ user_id: id, ruolo: s.ruolo, nome: s.nome }), `profilo ${s.email}`);
}

for (const r of RESIDENTI) {
  const id = await creaUtente(emailResidente(r.codice), r.segreto);
  ok(await db.from('profili').insert({ user_id: id, ruolo: 'residente', nome: r.nome, codice: r.codice }), `profilo ${r.codice}`);
  ok(await db.from('residenze').insert(r.palazzine.map((p) => ({ user_id: id, palazzina_id: PALAZZINE[p].id }))), `residenze ${r.codice}`);
}

for (const d of DOCUMENTI) {
  const palazzina_id = PALAZZINE[d.palazzina].id;
  const storage_path = percorsoDocumento(palazzina_id, d.id);
  ok(await db.storage.from('documenti').upload(storage_path, pdfMinimo(d.titolo), { upsert: true, contentType: 'application/pdf' }), `pdf ${d.id}`);
  ok(await db.from('documenti').insert({ id: d.id, palazzina_id, tipo: d.tipo, titolo: d.titolo, data_assemblea: d.data_assemblea, storage_path }), `documento ${d.id}`);
}

const PWA = 'http://localhost:5173';
writeFileSync('CREDENZIALI.md', `# Credenziali di prova

Dati di dimostrazione, generati da \`scripts/seed.mjs\`. Valgono solo sul Supabase locale.

## Residenti (accesso con il link della lettera / QR)

Aprire il link sul telefono (o nel browser con la vista mobile). Basta una volta: la sessione resta aperta.

| Residente | Codice | Palazzine | Link di accesso |
|---|---|---|---|
${RESIDENTI.map((r) => `| ${r.nome} | ${r.codice} | ${r.palazzine.map((p) => PALAZZINE[p].nome).join(', ')} | ${PWA}/entra#c=${r.codice}.${r.segreto} |`).join('\n')}

## Studio (accesso con email e password su ${PWA}/studio/login)

| Persona | Ruolo | Email | Password |
|---|---|---|---|
${STAFF.map((s) => `| ${s.nome} | ${s.ruolo} | ${s.email} | ${s.password} |`).join('\n')}

Solo il titolare (Giancarlo Marelli) può modificare la pagina pubblica.
`);

console.log(`seed: ${Object.keys(PALAZZINE).length} palazzine, ${RESIDENTI.length} residenti, ${STAFF.length} staff, ${DOCUMENTI.length} documenti → CREDENZIALI.md`);
