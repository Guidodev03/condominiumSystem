# Il Pianerottolo — Piano di implementazione

> **Per gli agenti esecutori:** SUB-SKILL OBBLIGATORIA: usare superpowers:subagent-driven-development (consigliata) o superpowers:executing-plans per implementare questo piano task per task. I passi usano la sintassi a checkbox (`- [ ]`) per tenere traccia dell'avanzamento.

**Goal:** costruire la PWA per residenti e studio, la vetrina pubblica con prova gratuita e avviso via Telegram, e un unico backend Supabase con isolamento per palazzina dimostrato dai test.

**Architecture:** monorepo con npm workspaces.
- `apps/pianerottolo`: Vite + React, PWA.
- `apps/vetrina`: Astro in modalità SSR con l'adapter di Node.
- `supabase/`: migrazioni con schema, RLS, storage e funzioni SQL.

Tutta la sicurezza è applicata da Postgres (RLS). La vetrina legge `pagina_pubblica` a ogni richiesta. Le segnalazioni di guasto passano da una coda in IndexedDB con UUID generati nel client.

**Tech Stack:** versioni verificate su npm il 2026-11-23:
- Node 24, npm 11, Docker 29;
- supabase CLI 3.3.0, @supabase/supabase-js 2.119.2;
- vite 8.3.8, react 19.3.1, @vitejs/plugin-react 6.3.0, vite-plugin-pwa 2.0.0;
- astro 7.4.13, @astrojs/node 11.1.14;
- vitest 5.1.1, jsdom 31.0.1, @testing-library/react 16.3.3, fake-indexeddb 6.2.8;
- idb 8.0.4, qrcode 1.5.4, concurrently 10.0.7;
- area dello studio (Task 6b, verificate il 2026-11-30): lucide-react 1.84.0, @fontsource-variable/inter 5.3.0, @radix-ui/react-dialog 1.3.1, sonner 2.0.8.

**Spec:** `docs/superpowers/specs/2026-11-23-pianerottolo-design.md`

## Global Constraints

- **Metodologia** (spec §8): l'utente non scrive codice. Alla fine di ogni task bisogna fermarsi, mostrare il diff, spiegarlo e attendere la sua approvazione prima del commit. Vietato cancellare, indebolire o saltare (`skip`) un test per arrivare al verde.
- **Registro IA**: aggiungere una voce in `docs/registro-ia.md` a ogni task con ciò che ha proposto l'IA, ciò che ha rifiutato l'utente, gli errori scoperti e che cosa è stato verificato a mano.
- **Versioni**: esattamente quelle della Tech Stack, fissate senza `^` nei `package.json`.
- **Lingua**: testi dell'interfaccia, messaggi di commit e documentazione tecnica in italiano.
- **Accessibilità per i residenti**: testo base ≥ 18 px, aree toccabili ≥ 48 px, contrasto AA, icone sempre accompagnate da testo e nessun menu hamburger.
- **Foto**: da 1 a 6 per segnalazione, lato maggiore 1600 px, JPEG con qualità 0,7. La descrizione ha al massimo 280 caratteri.
- **Signed URL dei documenti**: 60 secondi.
- **Fasce di prezzo**: `fino_50` (1–50), `51_150` (51–150), `oltre_150` (≥ 151).
- **Porte**: PWA 5173, vetrina 4321.
- **Background Sync**: non usarlo. I nuovi tentativi di invio dipendono dall'apertura dell'app, dall'evento `online` e da un intervallo di 15 secondi.
- **Email sintetica dei residenti**: `${codice}@residenti.pianerottolo.local`.
- **URL del QR**: `/entra#c=${codice}.${segreto}`.

## Review Focus

1. **Foto che il browser non riesce a decodificare** (HEIC o altro formato): non si perde. Si mette in coda l'originale senza compressione. Test nel Task 5.
2. **IndexedDB non disponibile** (navigazione privata o quota esaurita): il residente vede un errore chiaro e l'app **non** dice «inviato». Test nel Task 5 (`accoda` lancia `CodaNonDisponibile`).
3. **Telefono scritto in modi diversi nella vetrina** (`+39 333 1234567`, `333-1234567`, `0303456789`): si accetta. Testo senza senso o meno di 6 cifre: si rifiuta con un messaggio. Test nel Task 9.
4. **Numero di condomini ai limiti** (50/51, 150/151, 0, negativo, vuoto): fascia corretta o errore. Test nel Task 9.
5. **Residente con appartamenti in due palazzine**: vede i documenti di entrambe e, quando invia una segnalazione, sceglie la palazzina solo se ne ha più di una. Test nel Task 2 (isolamento) e nel Task 6.

---

### Task 1: Monorepo, Supabase locale e comandi del README

**Files:**
- Create: `package.json` (workspaces `apps/*`; script `setup`, `dev`, `test`, `env`)
- Create: `supabase/config.toml` (con `npx supabase init`)
- Create: `scripts/env.mjs`
- Create: `.gitignore`, `.nvmrc` (`24`), `README.md` (scheletro), `docs/registro-ia.md`
- Create: `apps/pianerottolo/` (con `npm create vite@latest`, template `react-ts`) e `apps/vetrina/` (con `npm create astro@latest`, template minimal, TypeScript strict)

**Interfaces:**
- Produces:
  - `scripts/env.mjs` legge `npx supabase status -o json` e scrive:
    - `apps/pianerottolo/.env.local` con `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`;
    - `apps/vetrina/.env` con `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, e conserva `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID` se esistono già;
    - `.env.test` nella radice con le stesse tre chiavi di Supabase.
  - Script della radice:
    - `npm run setup` = `npx supabase start && npx supabase db reset && node scripts/env.mjs && node scripts/seed.mjs`;
    - `npm run dev` = `concurrently` delle due app;
    - `npm test` = `vitest run` (configurazione nella radice con `projects`).

- [ ] **Step 1:** creare il `package.json` nella radice e le due app con le versioni esatte, e `npx supabase init`.
- [ ] **Step 2:** verificare i nomi reali dei campi in `npx supabase status -o json` con la CLI 3.3.0. Possono essere `ANON_KEY`/`SERVICE_ROLE_KEY` o `PUBLISHABLE_KEY`/`SECRET_KEY`. `env.mjs` legge quelli che esistono. Annotare il risultato in `docs/registro-ia.md`.
- [ ] **Step 3:** scrivere `scripts/env.mjs`. Finché `seed.mjs` non esiste, lo script `setup` lo omette.
- [ ] **Step 4:** verificare. Eseguire `npm install && npm run setup && npm run dev` e aprire `http://localhost:5173` e `http://localhost:4321`. Risultato atteso: le due pagine predefinite si caricano ed esistono i tre file `.env`.
- [ ] **Step 5:** fermarsi per la revisione dell'utente e poi fare commit: `chore: monorepo con PWA Vite, vetrina Astro e Supabase locale`.

### Task 2: Schema, RLS, storage e test di isolamento (V3)

**Files:**
- Create: `supabase/migrations/20261123000001_schema.sql`, con le tabelle di spec §7.2 e gli enum `ruolo`, `tipo_documento`, `stato_segnalazione`.
- Create: `supabase/migrations/20261123000002_rls.sql`, con le funzioni, le policy, i bucket e la policy di storage.
- Create: `supabase/migrations/20261123000003_funzioni.sql`, con il trigger delle date di stato e `rigenera_codice`.
- Create: `supabase/seed.sql`, con le palazzine, la riga di `pagina_pubblica` e le `residenze` (per codice).
- Create: `scripts/seed.mjs`, che crea gli utenti auth con segreti fissi, i `profili` e i PDF nello storage, e scrive `CREDENZIALI.md`.
- Create: `tests/isolamento.test.ts`, `tests/helpers.ts`.

**Interfaces:**
- Produces, in SQL:
  - `profili.codice text unique` (es. `ROSSI01`);
  - `es_staff() returns boolean` e `palazzine_mie() returns setof uuid`, entrambe `security definer stable`;
  - `rigenera_codice(p_user uuid) returns text`: solo staff. Genera 24 byte hex con `gen_random_bytes`, aggiorna `auth.users.encrypted_password = crypt(segreto, gen_salt('bf'))`, cancella le `auth.sessions` di quell'utente e restituisce il segreto;
  - trigger `before update on segnalazioni`: al passaggio a `presa_in_carico` imposta `presa_in_carico_at = now()`, al passaggio a `chiusa` imposta `chiusa_at = now()`;
  - bucket privati `documenti` (`{palazzina_id}/{doc_id}.pdf`) e `foto` (`{palazzina_id}/{segnalazione_id}/{foto_id}.jpg`).
- Produces, in TypeScript: `tests/helpers.ts` → `clienteResidente(codice: string): Promise<SupabaseClient>`, `clienteStaff(email: string): Promise<SupabaseClient>`, `clienteAnon(): SupabaseClient`, `SEGRETI` (i segreti fissi del seed).
- Dati del seed:
  - palazzine `Via Milano 12`, `Viale Venezia 45` e `Via Gramsci 3`;
  - residenti `ROSSI01` (Milano), `BIANCHI01` (Venezia), `VERDI01` (Milano + Gramsci) e uno in più per palazzina;
  - staff: `sara@studiomarelli.it` (dipendente) e `giancarlo@studiomarelli.it` (titolare).

- [ ] **Step 1: scrivere i test che falliscono** in `tests/isolamento.test.ts`:
  - `residente vede solo documenti della sua palazzina`: tutti i `palazzina_id` dell'elenco sono di Milano.
  - `select per id di un documento di un'altra palazzina → vuoto`.
  - `createSignedUrl su percorso di altra palazzina → errore`.
  - `insert segnalazione su altra palazzina → errore`.
  - `residente non può cambiare lo stato di una segnalazione`.
  - `residente in due palazzine vede i documenti di entrambe` (VERDI01).
  - `anon non legge richieste_prova; anon legge pagina_pubblica`.
  - `residente non può modificare pagina_pubblica; titolare sì; dipendente no`.
  - `staff: cambio stato a presa_in_carico imposta presa_in_carico_at`.
  - `rigenera_codice: il vecchio segreto non entra più, il nuovo sì; un residente non può chiamarla`.
- [ ] **Step 2:** eseguire `npm test -- isolamento`. Risultato atteso: FAIL (le tabelle non esistono).
- [ ] **Step 3:** scrivere le tre migrazioni, `seed.sql` e `seed.mjs`. Aggiungere `seed.mjs` allo script `setup`.
- [ ] **Step 4:** eseguire `npm run setup && npm test -- isolamento`. Risultato atteso: tutti in PASS. Inoltre, una prova a mano con `curl` e il JWT di ROSSI01 contro `/rest/v1/documenti?id=eq.<id di Venezia>` deve restituire `[]`. Salvare il comando e l'output in `docs/registro-ia.md`: è la prova per la domanda 2 della scheda.
- [ ] **Step 5:** revisione dell'utente, in particolare di ogni policy RLS spiegata in linguaggio semplice. Poi commit: `feat(db): schema, RLS per palazzina e test di isolamento`.

### Task 3: Shell della PWA e accesso (QR + staff)

**Files:**
- Create: `apps/pianerottolo/src/lib/supabase.ts`, `src/lib/accesso.ts`, `src/lib/accesso.test.ts`
- Create: `src/pages/Entra.tsx`, `src/pages/LoginStudio.tsx`, `src/App.tsx` (routing per ruolo), `src/stili.css` (token di accessibilità)
- Modify: `apps/pianerottolo/vite.config.ts` (`VitePWA` con manifest «Il Pianerottolo», `registerType: 'autoUpdate'` e precache della shell)

**Interfaces:**
- Produces:
  - `parseCodiceQR(hash: string): { codice: string; segreto: string } | null`
  - `emailResidente(codice: string): string`
  - `entraConQR(hash: string): Promise<'ok' | 'codice-non-valido' | 'errore-rete'>`
  - `useProfilo(): { profilo: Profilo | null; caricamento: boolean }` con `Profilo = { user_id: string; codice: string | null; nome: string; ruolo: 'residente' | 'dipendente' | 'titolare' }`
  - rotte `/entra`, `/studio/login`, `/` (residente) e `/studio` (staff).
- Dipendenze: `react-router` (verificare la versione su npm durante questo task e annotarla nel registro).

- [ ] **Step 1: test che falliscono** in `accesso.test.ts`:
  - `parseCodiceQR('#c=ROSSI01.abc123')` → `{codice:'ROSSI01', segreto:'abc123'}`;
  - restituisce `null` per `''`, `'#c='`, `'#c=ROSSI01'` e `'#x=1'`;
  - `emailResidente('ROSSI01')` → `'ROSSI01@residenti.pianerottolo.local'`.
- [ ] **Step 2:** eseguire `npm test -- accesso`. Risultato atteso: FAIL.
- [ ] **Step 3:** implementare. `Entra.tsx` chiama `entraConQR(location.hash)`, poi `history.replaceState` per togliere il segreto dall'URL e naviga a `/`. Messaggi in italiano: «Codice non valido: chiama lo studio al 030 …» e «Manca la rete: riprova tra poco».
- [ ] **Step 4:** `npm test -- accesso` deve dare PASS. A mano: aprire `/entra#c=ROSSI01.<segreto>` da `CREDENZIALI.md`, ricaricare e verificare che la sessione resti aperta. Con `sara@…` in `/studio/login` deve comparire l'area dello studio.
- [ ] **Step 5:** revisione e commit: `feat(pwa): accesso residenti con QR e login studio`.

### Task 4: R1, i documenti della mia palazzina

**Files:**
- Create: `apps/pianerottolo/src/lib/documenti.ts`, `src/lib/documenti.test.ts`, `src/pages/residente/Documenti.tsx`, `src/pages/residente/Home.tsx`

**Interfaces:**
- Produces:
  - `Documento = { id; palazzina_id; tipo: 'verbale'|'preventivo'; titolo; data_assemblea: string; storage_path }`
  - `ultimaAssemblea(docs: Documento[]): Map<string, Documento[]>`: per ogni `palazzina_id`, solo i documenti con la `data_assemblea` massima, con i verbali prima dei preventivi.
  - `apriDocumento(path: string): Promise<string>` (signed URL da 60 s).

- [ ] **Step 1: test che falliscono:**
  - con 2 assemblee nella stessa palazzina, restituisce solo la più recente;
  - con due palazzine, restituisce due voci;
  - il verbale viene prima del preventivo;
  - con un elenco vuoto restituisce una `Map` vuota.
- [ ] **Step 2:** FAIL. **Step 3:** implementare. `Home.tsx` mostra i due pulsanti grandi («I documenti della mia palazzina», «Segnala un guasto»). `Documenti.tsx` mostra il nome della palazzina come titolo se sono più di una, e un pulsante «Apri» per documento.
- [ ] **Step 4:** PASS. A mano: ROSSI01 vede solo Milano; VERDI01 vede Milano e Gramsci; il PDF si apre sul cellulare (DevTools, 390×844).
- [ ] **Step 5:** revisione e commit: `feat(pwa): documenti dell'ultima assemblea (R1)`.

### Task 5: compressione delle foto e coda di invio senza connessione (R2, V2)

**Files:**
- Create: `apps/pianerottolo/src/lib/foto.ts`, `src/lib/foto.test.ts`
- Create: `src/lib/coda.ts`, `src/lib/coda.test.ts` (con `fake-indexeddb/auto`)

**Interfaces:**
- Produces:
  - `comprimiFoto(file: Blob, maxLato = 1600, qualita = 0.7): Promise<Blob>`. Se la decodifica fallisce, restituisce il `file` originale senza lanciare errori.
  - `SegnalazioneInCoda = { id: string; palazzina_id: string; descrizione: string; foto: { id: string; blob: Blob; inviata: boolean }[]; creata: boolean }`
  - `accoda(s: { palazzina_id: string; descrizione: string; foto: Blob[] }): Promise<SegnalazioneInCoda>`. Genera gli UUID con `crypto.randomUUID()`. Lancia `CodaNonDisponibile` se IndexedDB fallisce.
  - `sincronizza(client: SupabaseClient): Promise<{ inviate: number; inAttesa: number }>`. Prima fa upsert di `segnalazioni` con `id`. Poi, per ogni foto non inviata: `storage.upload(path, blob, { upsert: false })`, trattando l'errore «already exists» come successo, e quindi upsert di `segnalazione_foto`. Segna `inviata` foto per foto. Cancella la voce da IndexedDB quando tutto è confermato.
  - `elencoCoda(): Promise<SegnalazioneInCoda[]>`
  - `avviaSincronizzazione(client): () => void`. Lancia la sincronizzazione all'avvio, con `online` e ogni 15 s finché c'è qualcosa in sospeso. Restituisce una funzione per fermarla.

- [ ] **Step 1: test che falliscono** (client Supabase finto il cui upload può fallire a partire dall'ennesima chiamata):
  - `rete cade dopo 2 foto su 4 → inviate 2, inAttesa 2, niente perso in coda`;
  - `seconda sincronizza → 4 foto inviate, upload chiamato 4 volte in totale, nessun duplicato di segnalazione` (conta le chiamate all'upsert con lo stesso id);
  - `upload risponde "already exists" → contata come inviata`;
  - `entrata rimossa dalla coda solo quando tutto confermato`;
  - `IndexedDB non disponibile → accoda lancia CodaNonDisponibile` (Review Focus 2);
  - `comprimiFoto con blob non decodificabile → restituisce l'originale` (Review Focus 1);
  - `accoda rifiuta 0 o 7 foto e descrizione > 280 caratteri`.
- [ ] **Step 2:** FAIL. **Step 3:** implementare con `idb` e `createImageBitmap` + `OffscreenCanvas`, usando `<canvas>` come alternativa.
- [ ] **Step 4:** `npm test -- coda foto` deve dare PASS.
- [ ] **Step 5:** revisione (la logica dei nuovi tentativi viene spiegata passo per passo all'utente) e commit: `feat(pwa): coda offline e compressione foto (R2)`.

### Task 6: UI «Segnala un guasto» e «Le mie segnalazioni»

**Files:**
- Create: `apps/pianerottolo/src/pages/residente/Segnala.tsx`, `src/pages/residente/MieSegnalazioni.tsx`, `src/pages/residente/Segnala.test.tsx`
- Modify: `src/App.tsx` (chiama `avviaSincronizzazione` una sola volta dopo il login)

**Interfaces:**
- Consumes: `accoda`, `elencoCoda`, `avviaSincronizzazione` (Task 5) e `palazzine_mie` tramite `residenze`.

- [ ] **Step 1: test che falliscono** (Testing Library + jsdom, con `coda` mockato):
  - `con una sola palazzina non mostra la scelta; con due sì` (Review Focus 5);
  - `pulsante «Invia» disabilitato senza foto o senza descrizione`;
  - `dopo invio mostra "Foto 0 di 4 inviate" e il messaggio di rete`;
  - `CodaNonDisponibile → messaggio "Non riesco a salvare sul telefono…" e nessun "inviato"`.
- [ ] **Step 2:** FAIL. **Step 3:** implementare.
  - Input: `<input type="file" accept="image/*" capture="environment" multiple>`.
  - Anteprime con un pulsante «Togli».
  - Contatore di caratteri.
  - Testi esatti: «Le foto partiranno da sole quando torna la rete. Puoi chiudere: riapri l'app quando sei di sopra.»; «✓ Inviata» / «⏳ In attesa di rete»; stati della segnalazione «Aperta», «Presa in carico il …», «Chiusa il …».
- [ ] **Step 4:** PASS. A mano in DevTools: attivare Offline, inviare 4 foto da più di 6 MB, verificare che compaia «in attesa», tornare Online e verificare che arrivino tutte e 4 nel bucket `foto`. Annotare nel registro i MB e i tempi misurati (servono per la sezione 7.7 della relazione).
- [ ] **Step 5:** revisione e commit: `feat(pwa): segnalazione guasto con stato per foto`.

### Task 6b: layout dello studio in stile dashboard

Stile di riferimento: Brevo (sidebar fissa, schede bianche, pulsanti arrotondati). Si copiano la struttura e il tono visivo, **non** il logo né le illustrazioni. La parte dei residenti non cambia: il suo CSS e le sue regole di accessibilità restano intatti.

**Files:**
- Create: `apps/pianerottolo/src/pages/studio/LayoutStudio.tsx`, `src/pages/studio/LayoutStudio.test.tsx`, `src/pages/studio/studio.css`
- Modify: `apps/pianerottolo/package.json` (le 4 dipendenze della Tech Stack, senza `^`), `src/App.tsx` (le rotte `/studio/*` sono racchiuse in `LayoutStudio`, caricato con `React.lazy` perché `studio.css` finisca in un chunk separato e i residenti non lo scarichino)

**Interfaces:**
- Produces:
  - `LayoutStudio({ profilo }: { profilo: Profilo }): JSX.Element`, con un `<Outlet />` di `react-router`.
  - Sidebar con le voci «Segnalazioni», «Documenti», «Residenti» e, solo se `profilo.ruolo === 'titolare'`, «Pagina pubblica». Ogni voce ha un'icona di `lucide-react` **e** il suo testo. In basso: nome dell'utente ed «Esci».
  - `<Toaster />` di `sonner` montato una sola volta nel layout; i Task 7 e 8 chiamano `toast(...)`.
  - Token in `studio.css` sotto `.studio { … }`: font Inter, testo base 16 px, schede con bordo di 1 px e `border-radius` di 16 px, voce attiva a pillola `--verde-chiaro`.
- Consumes: `useProfilo` (Task 3).

- [ ] **Step 1: test che falliscono** in `LayoutStudio.test.tsx`:
  - `dipendente non vede «Pagina pubblica»; titolare sì`;
  - `la voce della rotta corrente ha aria-current="page"`;
  - `ogni voce del menu ha un testo visibile, non solo l'icona`.
  - hamburger: `aria-expanded` e `aria-controls`; si apre e si chiude con il pulsante, scegliendo una voce, con Esc (il focus torna al pulsante) e toccando lo sfondo.
- [ ] **Step 2:** `npm test -- LayoutStudio`. Risultato atteso: FAIL.
- [ ] **Step 3:** installare le dipendenze con versione esatta e implementare. Su cellulare (< 768 px), la sidebar si nasconde dietro un pulsante hamburger «Menu» (icona + testo) che apre un drawer laterale; si chiude con Esc, toccando lo sfondo o scegliendo una voce. La regola «nessun menu hamburger» delle Global Constraints vale solo per i residenti.
- [ ] **Step 4:** PASS. A mano: entrare come Sara e come Giancarlo e confrontare i menu; navigare con la tastiera (Tab e focus visibile); aprire e chiudere il drawer a 390×844; verificare nella scheda Network che un residente su `/` **non** scarichi `studio.css` né Inter.
- [ ] **Step 5:** revisione e commit: `feat(pwa): layout area studio stile dashboard`.

### Task 7: area dello studio (R3, R4, codici dei residenti)

**Files:**
- Create: `apps/pianerottolo/src/pages/studio/Segnalazioni.tsx`, `src/pages/studio/CaricaDocumento.tsx`, `src/pages/studio/Residenti.tsx`, `src/lib/studio.ts`, `src/lib/studio.test.ts`

**Interfaces:**
- Produces:
  - `prossimoStato(s: 'aperta'|'presa_in_carico'|'chiusa'): 'presa_in_carico'|'chiusa'|null`
  - `percorsoDocumento(palazzina_id: string, doc_id: string): string` → `${palazzina_id}/${doc_id}.pdf`
  - `urlAccesso(origin: string, codice: string, segreto: string): string` → `${origin}/entra#c=${codice}.${segreto}`
- Consumes: la RPC `rigenera_codice` (Task 2).
- Consumes: `LayoutStudio` e `toast` (Task 6b); la finestra modale del QR usa `@radix-ui/react-dialog`.
- Dipendenza: `qrcode`.

- [ ] **Step 1: test che falliscono** per le tre funzioni: transizioni valide, `chiusa` → `null`, e formato esatto del percorso e dell'URL.
- [ ] **Step 2:** FAIL. **Step 3:** implementare le schermate:
  - **Segnalazioni:** elenco delle segnalazioni aperte e in corso, con foto (signed URL), palazzina, data e un pulsante con lo stato successivo.
  - **CaricaDocumento:** selettore della palazzina, tipo, titolo, data dell'assemblea e PDF. Carica il file e poi inserisce la riga.
  - **Residenti:** elenco con un pulsante «Rigenera codice» che mostra il QR e l'URL, stampabile con `window.print()` e CSS `@media print`.
- [ ] **Step 4:** PASS. A mano:
  - Sara porta una segnalazione a «presa in carico» e ROSSI01 vede la data.
  - Sara carica un PDF su Venezia e ROSSI01 non lo vede, ma BIANCHI01 sì.
  - Si rigenera il codice di ROSSI01: il vecchio QR dà «Codice non valido» e il nuovo entra.
- [ ] **Step 5:** revisione e commit: `feat(pwa): area studio — segnalazioni, documenti, codici residenti`.

### Task 8: editor della pagina pubblica (solo titolare)

**Files:**
- Create: `apps/pianerottolo/src/pages/studio/PaginaPubblica.tsx`, `src/lib/pagina.ts`, `src/lib/pagina.test.ts`

**Interfaces:**
- Produces:
  - `PaginaPubblica = { testo: string; prezzo_fino_50: number; prezzo_51_150: number; prezzo_oltre_150: number; updated_at: string }`
  - `validaPagina(p: Partial<PaginaPubblica>): string[]`: restituisce gli errori in italiano. I prezzi devono essere interi > 0; il testo non può essere vuoto e ha al massimo 1200 caratteri.

- [ ] **Step 1: test che falliscono:** un prezzo pari a 0, negativo, decimale o vuoto produce un errore; un testo vuoto produce un errore; una pagina valida restituisce `[]`.
- [ ] **Step 2:** FAIL. **Step 3:** implementare. Modulo a una sola colonna con campi `inputmode="numeric"` e il pulsante «Salva». Al salvataggio mostra «Salvato alle 22:04 — è già online». Il link del menu è già nascosto da `LayoutStudio` (Task 6b) a chi non è titolare, anche se la sicurezza reale è la RLS del Task 2. Il messaggio di salvataggio si mostra con `toast` (Task 6b).
- [ ] **Step 4:** PASS. A mano: Giancarlo cambia un prezzo, e nel Task 9 si verificherà che la vetrina lo mostri al ricaricamento.
- [ ] **Step 5:** revisione e commit: `feat(pwa): modifica pagina pubblica per il titolare`.

### Task 9: vetrina Astro (R5, R6)

**Files:**
- Modify: `apps/vetrina/astro.config.mjs` (`output: 'server'`, `adapter: node({ mode: 'standalone' })`, porta 4321)
- Create: `apps/vetrina/src/lib/prezzi.ts`, `src/lib/prova.ts`, `src/lib/telegram.ts`, insieme ai relativi `*.test.ts`
- Create: `src/pages/index.astro`, `src/pages/api/prova.ts`, `src/pages/grazie.astro`
- Create: `tests/vetrina.test.ts` (integrazione: POST reale contro `astro dev`, oppure chiamando direttamente l'handler esportato)

**Interfaces:**
- Produces:
  - `Fascia = 'fino_50' | '51_150' | 'oltre_150'`
  - `fasciaPer(n: number): Fascia | null`: `null` se `n < 1` o non è un intero.
  - `RichiestaProva = { nome: string; studio: string; n_condomini: number; telefono: string }`
  - `validaRichiesta(form: FormData): { ok: true; dati: RichiestaProva } | { ok: false; errori: Record<string, string> }`
  - `normalizzaTelefono(s: string): string | null`: lascia solo le cifre e un `+` iniziale; servono da 6 a 15 cifre.
  - `testoTelegram(r: RichiestaProva): string`: testo semplice, senza `parse_mode`.
  - `notificaTelegram(r: RichiestaProva, env: { token?: string; chatId?: string }, fetchFn = fetch): Promise<'inviata' | 'non-configurata' | 'errore'>`

- [ ] **Step 1: test che falliscono:**
  - `fasciaPer`: 1→`fino_50`, 50→`fino_50`, 51→`51_150`, 150→`51_150`, 151→`oltre_150`; 0, −3, 2.5 e NaN → `null` (Review Focus 4).
  - `normalizzaTelefono`: `'+39 333 1234567'`→`'+393331234567'`, `'333-1234567'`→`'3331234567'`, `'0303456789'` corretto; `'ciao'` e `'12345'` → `null` (Review Focus 3).
  - `validaRichiesta`: i campi vuoti danno errori con un messaggio in italiano per campo.
  - `testoTelegram`: contiene il nome, lo studio, «N condomini» e il telefono.
  - `notificaTelegram`: senza token → `'non-configurata'` e `fetch` non viene chiamata; una `fetch` che risponde 500 → `'errore'`; un 200 → `'inviata'` con POST a `https://api.telegram.org/bot<token>/sendMessage`.
  - Integrazione: un POST valido a `/api/prova` lascia una riga in `richieste_prova` (con `errore_notifica = 'non configurata'` quando non c'è il token) e reindirizza a `/grazie`; un POST non valido mostra di nuovo il modulo con gli errori.
- [ ] **Step 2:** FAIL. **Step 3:** implementare.
  - `index.astro` legge `pagina_pubblica` con la chiave anon a ogni richiesta (`export const prerender = false`). Contiene il testo di Marelli, tre pulsanti di fascia e un unico prezzo grande, con uno `<script>` inline senza framework. Senza JS si vede l'elenco dei tre prezzi.
  - Sotto c'è il modulo con `method="post" action="/api/prova"`.
  - L'endpoint usa la service role solo sul server.
- [ ] **Step 4:** PASS. A mano:
  - Giancarlo salva un prezzo nella PWA (Task 8), si ricarica la vetrina e si vede il nuovo prezzo. Misurare i secondi e annotarli (sono la risposta alla domanda 1 della scheda).
  - Con un bot Telegram di prova, il messaggio arriva sul cellulare.
  - Lighthouse mobile su `/`: prestazioni e accessibilità ≥ 95. Annotare i valori.
- [ ] **Step 5:** revisione e commit: `feat(vetrina): prezzo per fascia e richiesta prova con Telegram`.

### Task 10: README, credenziali e verifica su una macchina pulita

**Files:**
- Modify: `README.md`: requisiti (Node 24, Docker), `npm install`, `npm run setup`, `npm run dev`, URL, `npm test`, come attivare Telegram (BotFather e chat id, facoltativo) e come provare la modalità senza connessione.
- Create: `CREDENZIALI.md` (generato dal seed e incluso nei commit: sono solo dati dimostrativi)
- Modify: `docs/registro-ia.md` (riepilogo finale)

- [ ] **Step 1:** clonare il repository in una cartella nuova dello scratchpad, dopo `npx supabase stop --no-backup`, e seguire il README **alla lettera**. Risultato atteso: le due app funzionano e `npm test` passa per intero. Ogni scostamento trovato si corregge nel README.
- [ ] **Step 2:** percorso completo in un viewport di 390×844 seguendo i tre scenari della sezione 6 della scheda: domenica alle 22:00 con il prezzo, il garage con 4 foto e la fiera con un collega.
- [ ] **Step 3:** revisione e commit: `docs: README verificato su macchina pulita e credenziali di prova`.
