# Il Pianerottolo — Documento di design

Data: 2026-11-23 · Progetto finale, Modulo 9 (Scheda 03)

## 1. Intenzione e perché

Lo Studio Marelli & Bonetti (180 condomini, circa 4.200 residenti) vuole due cose insieme:

1. **Lo strumento vero** usato dai residenti e dai 7 dipendenti dello studio: documenti dell'assemblea della propria palazzina, segnalazioni di guasto con foto e gestione di queste segnalazioni da parte dello studio.
2. **Una vetrina** per vendere il metodo ad altri amministratori. Un collega deve capire subito quanto gli costerebbe e poter chiedere la prova gratuita, e la richiesta deve arrivare a Marelli all'istante, che sia domenica sera o che sia in piedi allo stand della fiera.

Le due parti hanno **ritmi opposti**. La vetrina cambia ogni settimana e la modifica Marelli in persona. L'app dei residenti cambia una volta a trimestre e non deve muoversi durante le assemblee. Tutta l'architettura nasce da questa separazione.

È inoltre il progetto finale del corso, con circa 30 ore di lavoro. Si consegnano un repository Git con commit leggibili, un README che verrà provato alla lettera su una macchina pulita, la relazione tecnica e le credenziali di prova.

## 2. Obiettivi

- **R1**: il residente vede solo i verbali e i preventivi dell'ultima assemblea della **sua** palazzina.
- **R2**: il residente invia una segnalazione di guasto in meno di un minuto, con una descrizione breve e da 1 a 6 foto, anche se la rete cade.
- **R3**: un dipendente carica un verbale o un preventivo nella palazzina corrispondente.
- **R4**: lo studio vede le segnalazioni aperte e ne cambia lo stato in «presa in carico» o «chiusa», con la data.
- **R5**: un'unica pagina pubblica con qualche riga di Marelli e il prezzo di ciascuna delle tre fasce. Il collega arriva alla **sua** cifra senza leggere una tabella né fare conti.
- **R6**: modulo di prova (nome, studio, numero di condomini, telefono) che avvisa Marelli all'istante sul telefono.
- **Marelli modifica** i prezzi e i testi della vetrina dal cellulare, senza deploy e senza sviluppatore.

## 3. Fuori ambito

Tutto ciò che è nella sezione 4 della scheda, in particolare: bacheca degli avvisi, storico delle assemblee, quote, posizione del guasto, altre pagine pubbliche, pagamenti, contabilità, votazioni, SEO, multilingua.

Dati dimostrativi: **3 palazzine di esempio** con i residenti necessari per mostrarle.

**Un solo studio (single-tenant).** Il supporto per più studi abbonati non viene costruito; nella sezione 7.5 della relazione è dichiarato come primo limite.

## 4. Anti-obiettivi (fallimenti anche se «funziona»)

- Un documento di una palazzina visibile, anche una sola volta, a qualcuno di un'altra palazzina. Vale anche se lo chiede per id o tramite URL diretto.
- Una foto che si perde **senza che il residente se ne accorga**.
- Che Marelli abbia bisogno di qualcuno per cambiare un prezzo.
- Che una modifica alla vetrina tocchi o riavvii l'app dei residenti.
- Una schermata che una persona di 71 anni non capisce senza aiuto: testi piccoli, icone senza testo, menu nascosti.
- Che il README chieda al professore qualcosa che non vi è scritto.

## 5. Vincoli

I vincoli V1–V8 della scheda. Quelli che pesano di più sul design:

- **V1:** cellulare, persone anziane, nessun aiuto.
- **V2:** foto da 6–12 MB e rete che va e viene.
- **V3:** isolamento legale tra le palazzine.
- **V4:** due ritmi di cambiamento.
- **V7:** costo proporzionale al numero di studi.
- **V8:** nessuno che mantenga server.

Vincolo del corso: il progetto deve avviarsi su una macchina pulita seguendo solo il README. Docker è accettato come requisito.

## 6. Approcci considerati

| Decisione | Scelto | Scartato e perché |
|---|---|---|
| Forma dell'app dei residenti | **PWA** | App nativa: va installata da uno store (V1, V6), ogni correzione passa da una revisione (V8) e comporta due codebase in 30 ore. Ciò che si perde: su iOS non c'è invio in background con l'app chiusa. |
| Backend | **Supabase, in locale con Docker** per la consegna e gestito in produzione | Server proprio (VPS): qualcuno dovrebbe mantenerlo (V8). Supabase in cloud per la consegna: al professore servirebbero chiavi che non sono nel repository. |
| Framework della PWA | **Vite + React** | Next.js: il suo punto di forza (SSR per la SEO) è fuori ambito e complica la PWA. |
| Vetrina | **Astro in modalità SSR** (`@astrojs/node`) | Astro statico con fetch dal browser: il prezzo arriva in ritardo e Astro aggiunge poco. Astro statico con rebuild via webhook: 1–2 min di attesa e un rebuild che può fallire la domenica sera senza che nessuno lo veda. |
| Accesso dei residenti | **QR / link personale per lettera** | SMS OTP: il salto dall'SMS all'app e il suo costo. Email e password: contraddice V1. |
| Accesso dello studio | **Email + password** | Sono 7 persone che lavorano dal computer. |
| Avviso a Marelli | **Bot Telegram** + salvataggio nel database | Email: allo stand non si guarda. Web Push: su iOS solo con la PWA installata, ed è fragile. |

## 7. Il design

### 7.1 Struttura del repository

```
/
├── apps/
│   ├── vetrina/          Astro SSR: pagina pubblica + endpoint /api/prova
│   └── pianerottolo/     Vite + React PWA: residenti + area dello studio
├── supabase/
│   ├── config.toml
│   ├── migrations/       tabelle, RLS, policy di storage (V3 versionato)
│   └── seed.sql          dati SQL dimostrativi
├── scripts/seed.mjs      utenti auth + PDF di esempio nello storage
├── tests/                test di isolamento (Vitest contro Supabase locale)
├── docs/
└── README.md
```

npm workspaces. Script nella radice:
- `npm run setup`: installa, esegue `supabase start`, applica le migrazioni ed esegue il seed.
- `npm run dev`: avvia le due app in parallelo.
- `npm test`: esegue i test.

### 7.2 Modello dei dati

- `palazzine(id, nome, indirizzo)`
- `profili(user_id → auth.users, ruolo: 'residente'|'dipendente'|'titolare', nome)`
- `residenze(user_id, palazzina_id)`: **questa è la tabella dove è scritto chi abita dove** (domanda 2 della scheda). È N:M perché qualcuno può avere due appartamenti.
- `documenti(id, palazzina_id, tipo: 'verbale'|'preventivo', titolo, data_assemblea, storage_path, caricato_da, created_at)`. R1 mostra i documenti con la `data_assemblea` più recente di quella palazzina.
- `segnalazioni(id uuid generato nel client, palazzina_id, autore, descrizione ≤ 280 caratteri, stato: 'aperta'|'presa_in_carico'|'chiusa', created_at, presa_in_carico_at, chiusa_at)`
- `segnalazione_foto(id uuid generato nel client, segnalazione_id, storage_path, created_at)`
- `pagina_pubblica`: una sola riga con `testo`, `prezzo_fino_50`, `prezzo_51_150`, `prezzo_oltre_150`, `updated_at`, `updated_by`.
- `richieste_prova(id, nome, studio, n_condomini, telefono, created_at, notificata_at, errore_notifica)`

### 7.3 Sicurezza e isolamento (V3)

- **Chi verifica:** Postgres, a ogni query, tramite RLS. Vale per la PWA e per qualsiasi chiamata diretta all'API. L'interfaccia non filtra nulla che il database non filtri già.
- **Funzioni ausiliarie** `es_staff()` e `palazzine_mie()`, entrambe `security definer`. Policy su `documenti`, solo SELECT: `palazzina_id in (select palazzine_mie()) or es_staff()`. Solo lo staff può scrivere.
- **Storage:** bucket privato `documenti` con percorsi `{palazzina_id}/{doc_id}.pdf`. La policy di storage confronta il primo segmento del percorso con `palazzine_mie()`. La PWA apre i PDF con signed URL da 60 secondi.
- **Foto:** bucket privato `foto` con percorsi `{palazzina_id}/{segnalazione_id}/{foto_id}.jpg`. Il residente può solo fare INSERT nelle proprie palazzine. Lettura: lo staff e l'autore stesso.
- **`segnalazioni`:** il residente può solo fare INSERT con `palazzina_id` in `palazzine_mie()` e `autore = auth.uid()`, e vede solo le proprie. Solo lo staff cambia lo stato.
- **`pagina_pubblica`:** SELECT pubblico (anon). UPDATE solo per `titolare`.
- **`richieste_prova`:** nessuna policy per anon. Scrive solo l'endpoint di Astro con la service role, che vive sul server.
- **Prova** (domanda 2 della scheda), con test Vitest contro il Supabase locale e due client autenticati (residente A della palazzina 1 e residente B della palazzina 2). Il residente A:
  - elenca `documenti` e ottiene solo quelli della palazzina 1;
  - fa SELECT per id di un documento della palazzina 2 e ottiene un risultato vuoto;
  - chiede `download` o `createSignedUrl` di un percorso della palazzina 2 e ottiene un errore;
  - fa INSERT di una segnalazione con `palazzina_id = 2` e ottiene un errore;
  - legge `richieste_prova` come anon e ottiene un risultato vuoto.

### 7.4 Accesso dei residenti con QR

- Ogni residente è un utente di Supabase Auth con un'email sintetica (`r-<id>@residenti.pianerottolo.local`) e come password un **segreto casuale lungo** (≥ 32 caratteri).
- Il QR della lettera porta a `https://<app>/entra#c=<id>.<segreto>`. Si usa il frammento `#` perché il segreto non finisca nei log del server. La PWA esegue `signInWithPassword` e poi ripulisce l'URL.
- La sessione è persistente (refresh token), quindi **il residente scansiona una sola volta**.
- **Revocare** significa che lo studio genera un nuovo segreto, il che invalida il precedente, e stampa una nuova lettera. Dall'area dello studio, pulsante «Rigenera codice» con la lettera in PDF/QR: vedi §7.10.
- Il personale dello studio entra con email e password normali.

### 7.5 Segnalazioni di guasto senza connessione (R2, V2)

1. Il residente scrive la descrizione e sceglie da 1 a 6 foto (`<input type="file" accept="image/*" capture multiple>`).
2. **Compressione sul cellulare**: lato maggiore di 1600 px, JPEG con qualità di circa 0,7, cioè circa 300–500 KB per foto.
3. **Prima si salva tutto in IndexedDB**: la segnalazione e i blob, con UUID generati nel client. La segnalazione esiste già sul telefono prima di qualsiasi chiamata di rete.
4. **Ciclo di sincronizzazione**:
   1. upsert della segnalazione;
   2. per ogni foto: upload nello storage (se il file esiste già, si considera fatto) e poi upsert della riga in `segnalazione_foto`.
   
   Tutto è idempotente, quindi i nuovi tentativi non creano duplicati.
5. **Quando si riprova**: all'apertura dell'app, con l'evento `online` e ogni 15 secondi finché resta qualcosa in sospeso. Niente Background Sync, perché su iOS non esiste.
6. **Ciò che vede il residente**: uno stato chiaro per ogni foto (✓ inviata / ⏳ in attesa di rete) e un messaggio in italiano semplice: «Le foto partiranno da sole quando torna la rete. Puoi chiudere: riapri l'app quando sei di sopra.»
7. **Allo studio arrivano le 4 foto**, magari più tardi. Ciò che non è stato inviato resta sul telefono e non viene cancellato finché il server non conferma la ricezione.

### 7.6 PWA: schermate e accessibilità (V1)

- `vite-plugin-pwa`: manifest + service worker che mette in cache la shell dell'app, così si apre anche senza rete.
- **Residente**: una schermata iniziale con due pulsanti grandi, «I documenti della mia palazzina» e «Segnala un guasto», e l'elenco delle sue segnalazioni con il loro stato.
- **Studio**: segnalazioni aperte con stato e date, caricamento dei documenti (palazzina, tipo, titolo, data dell'assemblea, PDF) e, solo per il `titolare`, la sezione «Pagina pubblica» con un modulo pensato per il cellulare (tre prezzi e il testo).
- **Regole di accessibilità**: testo base ≥ 18–20 px, pulsanti ≥ 48 px, contrasto AA, sempre testo accanto alle icone, nessun menu hamburger per i residenti, frasi in italiano semplice.

### 7.7 Vetrina con Astro (R5, R6, V4, V6)

- Astro in modalità `output: 'server'` con l'adapter di Node (`standalone`).
- A ogni richiesta, la pagina `/` legge `pagina_pubblica` con la chiave anon, quindi la cifra che vede il collega è sempre l'ultima salvata.
- **Selettore di fascia**: tre pulsanti grandi («Fino a 50», «Da 51 a 150», «Oltre 150»). Premendone uno si mostra **un solo prezzo**, grande, con un po' di JS inline senza framework. Senza JS, i tre prezzi compaiono comunque in un elenco leggibile.
- **Modulo di prova** nella stessa pagina, che invia un POST a `/api/prova` e funziona anche senza JavaScript. L'endpoint fa questo:
  1. valida i dati (telefono, numero di condomini > 0);
  2. salva la richiesta con la service role;
  3. chiama `sendMessage` di Telegram con nome, studio, numero di condomini e il telefono cliccabile;
  4. salva `notificata_at` o `errore_notifica`;
  5. risponde con una pagina di conferma: «Marelli ti richiama oggi».
- **Senza token di Telegram configurato**: la richiesta viene salvata comunque, il log dice «notifica Telegram non configurata» e la richiesta compare nel pannello dello studio. Il professore può provare tutto senza creare un bot.
- **Pensata per il cellulare del collega allo stand**: pagina leggera, praticamente senza JS e senza immagini pesanti.

### 7.8 Dati dimostrativi e credenziali

- 3 palazzine con 2–3 residenti ciascuna (uno di loro in due palazzine, per provare la relazione N:M), 2 dipendenti e il titolare.
- 2–3 PDF di esempio per palazzina e alcune segnalazioni in stati diversi.
- Segreti **fissi** nel seed, così che il README e `CREDENZIALI.md` possano elencare gli URL di accesso e le password dello studio.
- `scripts/seed.mjs` crea gli utenti di Auth e carica i PDF, perché lo Storage non si può riempire da `seed.sql`.

### 7.9 Calendario rispetto a V5 e V6 (per la relazione)

- **Pronto per il 12 marzo**: la vetrina, il modulo di prova e Telegram provati dal cellulare, un QR stampato allo stand e la demo della PWA con le 3 palazzine.
- **L'app dei residenti in produzione**: o si congela prima di metà febbraio, o si lancia a giugno. Mai nelle 12 settimane di assemblee.

### 7.10 Decisioni prese da me (correggibili)

- Monorepo con npm workspaces e la CLI di Supabase come devDependency (`npx supabase`).
- Compressione delle foto a 1600 px / JPEG 0,7.
- Signed URL da 60 secondi.
- Test di sicurezza con Vitest (invece di pgTAP), per usare un solo strumento.
- La lettera con il QR **non** viene generata come PDF: l'area dello studio mostra il QR e l'URL, e si stampa dal browser.
- Versioni: le ultime stabili di Astro, Vite, React, vite-plugin-pwa e Supabase CLI, da verificare al momento di scrivere il piano.

## 8. Metodologia di lavoro: Augmented Coding + AI Pair Programming

- **Piccoli passi con TDD**: test rosso → codice minimo → verde → refactor → commit. Ogni commit è un'unità comprensibile da sola, così la scheda riceve una storia leggibile.
- **Ruoli del pair programming**: lo studente è *navigator* e **non scrive codice**. Decide, rivede ogni diff e sceglie tra alternative nelle parti con decisioni di business (policy RLS, logica dei nuovi tentativi, selettore di fascia), con le opzioni spiegate in linguaggio semplice. L'IA è *driver*: scrive tutto il codice, spiega che cosa ha fatto e non fa commit senza l'approvazione dello studente.
- **Segnali d'allarme dell'IA**, sorvegliati attivamente:
  - test cancellati, indeboliti o con `skip` per ottenere il verde;
  - funzionalità non richieste;
  - dipendenze aggiunte senza motivo;
  - versioni o API inventate.
  
  Versioni e API si verificano sempre sulla documentazione ufficiale.
- **Registro IA** (`docs/registro-ia.md`), aggiornato a ogni sessione. Annota:
  - che cosa ha fatto l'IA;
  - che cosa è stato rifiutato e perché;
  - dove ha sbagliato e come è stato scoperto;
  - che cosa è stato verificato a mano.
  
  È la materia prima della sezione 7.6 della relazione.

## 9. Che cosa si lascia al builder

- Stile visivo concreto (palette, tipografia) entro le regole di §7.6.
- Come passare le chiavi locali di Supabase alle app (per esempio, leggendole da `supabase status -o env` durante il `setup`), purché il README resti di un paio di comandi.
- Libreria per IndexedDB (idb, Dexie o API nativa) e libreria di compressione (canvas nativo o `browser-image-compression`).
- Contenuto dei testi di esempio della vetrina, in italiano e con la voce di Marelli.
