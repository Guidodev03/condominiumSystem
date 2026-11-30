# Registro IA

Diario di lavoro con l'IA (Claude Code, modello Claude Opus 5.5), per la sezione 7.6 della relazione.
Una voce per task: cosa ha fatto l'IA, cosa ha deciso l'utente (compreso ciò che ha scartato), errori individuati e cosa è stato verificato a mano.

## 2026-11-23 — Analisi, progettazione e piano

- **IA:** ha analizzato la scheda, ha proposto una PWA invece di un'app nativa, lo stack e lo schema di sicurezza, e ha scritto il documento di progettazione e il piano.
- **Utente:**
  - ha scelto Astro per la vetrina (per impararlo) invece di fare tutto con Vite come suggeriva l'IA;
  - ha scelto Supabase locale con Docker;
  - ha scelto l'accesso con QR per i residenti ed email + password per lo studio;
  - ha scelto Telegram per le notifiche;
  - ha scelto la metodologia Augmented Coding + AI Pair Programming, e di non scrivere codice.
- **Verificato a mano:** versioni nel registro npm (`npm view`) e compatibilità delle peer dependencies (vite-plugin-pwa 2.0 supporta Vite 8; @astrojs/node 11 richiede Astro ≥ 7.2).

## 2026-11-23 — Task 1: monorepo e Supabase locale

- **IA:** ha creato il monorepo con npm workspaces, le due app minime, `supabase init` e `scripts/env.mjs`.
- **Verificato:** `supabase status -o json` (CLI 3.3.0) restituisce **sia** `ANON_KEY`/`SERVICE_ROLE_KEY` (JWT) **sia** `PUBLISHABLE_KEY`/`SECRET_KEY`. `env.mjs` usa le prime e, se mancano, le seconde.
- **Decisioni dell'IA, da rivedere:**
  - `enable_signup = false` in `supabase/config.toml`: nessuno può registrarsi da solo e tutti gli account li crea lo studio (o il seed);
  - è stato tolto `dotenv`, che l'IA aveva aggiunto all'inizio, perché non serviva.
- **Problema:** Docker (OrbStack) era spento. `supabase start` fallisce se Docker non è avviato, quindi il README deve dirlo.
- **Scoperto:** quando `astro dev` (Astro 7) rileva che lo sta eseguendo un agente IA (variabili `AI_AGENT`, `CLAUDECODE`), parte **in background** e si ferma con `astro dev stop`. Dal terminale dell'utente parte normalmente, in primo piano. Verificato lanciandolo senza quelle variabili. Attenzione quando l'IA verifica i server.
- **Verificato:** `npm run setup` termina con codice 0; la PWA risponde su :5173 («Il Pianerottolo») e la vetrina su :4321; `npm test` non trova test ed esce con codice 0, come previsto in questo task.

## 2026-11-23 — Task 2: schema, RLS e test di isolamento (V3)

- **IA:** ha scritto prima 17 test di integrazione contro il Supabase locale (in rosso: 17/17 falliscono perché non ci sono tabelle né utenti). Poi ha scritto le 3 migrazioni (schema, RLS + storage, funzioni) e il seed. Risultato: 17/17 in verde, anche eseguendoli più volte di seguito.
- **Errore dell'IA individuato dai test:** in due test cercava l'utente per email in maiuscolo (`ROSSI01@…`), ma Supabase Auth salva le email **in minuscolo**. È stato corretto il test, che ora cerca per `codice` in `profili`. Il codice di produzione non è stato toccato.
- **Prova che i test servono (sabotaggio):** è stata cambiata a mano la policy di lettura di `documenti` in `using (true)`, cioè «tutti vedono tutto». Risultato: **3 test in rosso** (`residente vede solo documenti della sua palazzina`, `select per id … → vuoto`, `residente in due palazzine …`). Poi `npm run reset` e di nuovo 17/17.
- **Prova a mano con curl** (evidenza per la domanda V3 della scheda), come ROSSI01 (Via Milano):
  - `GET /rest/v1/documenti?id=eq.<doc di Viale Venezia>` → `[]`
  - `GET /storage/v1/object/authenticated/documenti/<palazzina Venezia>/<doc>.pdf` → `404 Object not found`. Lo storage non dice «vietato», dice «non esiste»: non rivela nemmeno che il file c'è.
  - Controllo: un documento di Via Milano → restituisce il titolo.
- **Decisioni dell'IA, da rivedere:**
  - tutti i dati demo in un unico file (`scripts/dati-demo.mjs`), condiviso dal seed e dai test; non c'è `seed.sql`;
  - email del personale nel dominio `.test` (riservato, non esiste), per non usare un dominio reale;
  - i prezzi iniziali (90/160/240 €) li ha proposti l'IA e **l'utente li ha confermati**.

## 2026-11-23 — Task 3: shell della PWA e accesso

- **IA:** test di `parseCodiceQR` ed `emailResidente` (rosso → verde, 10 test); manifest PWA, service worker (`vite-plugin-pwa`), rotte per ruolo, schermate Entra / Benvenuto / Login studio, CSS di accessibilità (testo da 20 px, pulsanti ≥ 56 px, focus giallo visibile).
- **Decisioni dell'IA, da rivedere:**
  - icona generata con uno script (tre gradini bianchi su verde);
  - telefono dello studio di esempio `030 1234567`;
  - se il QR non è valido, il messaggio non parla di «errore» ma di cosa fare («Chiama lo studio»);
  - il segreto viene cancellato dalla barra degli indirizzi appena l'accesso riesce.
- **Verificato:** `tsc` senza errori; `vite build` genera `sw.js` con 13 file in cache (477 KB); suite completa 27/27.
- **Verificato a mano dall'utente (2026-11-30)** nel suo browser: il percorso QR → sessione che resta aperta dopo il ricaricamento e il login dello studio funzionano. Commit `9d7b2ff`, fatto dall'utente.

## 2026-11-30 — Task 4: i documenti della mia palazzina (R1)

- **IA:** prima 4 test di `ultimaAssemblea` (rosso: il modulo non esisteva), poi l'implementazione (verde 4/4). Pagina `Documenti` con un pulsante «Apri» per documento; il nome della palazzina compare come titolo solo per chi ne ha più di una. I pulsanti della home ora usano `Link` di React Router (prima erano `<a>` e ricaricavano tutta l'app).
- **Decisioni dell'IA, da rivedere:**
  - il PDF si apre nella **stessa scheda** (`location.assign`) invece che in una nuova: su iPhone `window.open` dopo un'attesa di rete viene bloccato come popup;
  - sopra i documenti compare la data dell'assemblea («Assemblea del 15 aprile 2026»);
  - se una palazzina non ha documenti, compare «Non ci sono ancora documenti» invece di una pagina vuota.
- **Problema:** con Docker (OrbStack) spento i 17 test di isolamento fallivano tutti. Avviato OrbStack e `supabase start`: suite completa 31/31.
- **Verificato:** `tsc` senza errori; suite completa 31/31.
- **Da verificare a mano dall'utente:** ROSSI01 vede solo Milano; VERDI01 vede Milano e Gramsci; il PDF si apre nel telefono (DevTools, 390×844).
