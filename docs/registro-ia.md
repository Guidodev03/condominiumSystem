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
  - ~~il PDF si apre nella stessa scheda~~ → **scartato dall'utente**, vedi il visore PDF qui sotto;
  - sopra i documenti compare la data dell'assemblea («Assemblea del 15 aprile 2026»);
  - se una palazzina non ha documenti, compare «Non ci sono ancora documenti» invece di una pagina vuota.
- **Problema:** con Docker (OrbStack) spento i 17 test di isolamento fallivano tutti. Avviato OrbStack e `supabase start`: suite completa 31/31.
- **Verificato:** `tsc` senza errori; suite completa 31/31.
- **Da verificare a mano dall'utente:** ROSSI01 vede solo Milano; VERDI01 vede Milano e Gramsci.

### Visore PDF in un pannello laterale (proposta dell'utente)

- **Utente:** ha chiesto che il PDF si apra in un pannello a destra dentro l'app, su telefono e su computer, invece di uscire dall'app.
- **IA:** ha spiegato che il visore del browser dentro un iframe non funziona sul telefono (Android non lo mostra, iPhone mostra solo la prima pagina) e ha proposto pdf.js, che disegna il PDF da solo. **L'utente ha scelto la build «legacy»**, pensando ai residenti anziani con telefoni vecchi.
- **Verificato nella documentazione** (FAQ di pdf.js): la build legacy supporta Chrome 125+, Safari 18+, Edge (Chromium) e Firefox ESR; per la build moderna non sono indicate versioni minime. Percorsi del pacchetto `pdfjs-dist@6.5.438` verificati scaricandolo: `legacy/build/pdf.mjs` e `legacy/build/pdf.worker.min.mjs`. Nella v6 `getDocument` vuole un oggetto (`{ url }`), non più una stringa: l'ha segnalato `tsc`.
- **TDD:** 5 test del pannello (dialogo con il titolo, focus su «Chiudi», «Chiudi», tasto Esc, piano B «Apri nel telefono» se pdf.js fallisce). In rosso prima del componente. **Errore trovato dai test:** il pulsante si chiamava «✕ Chiudi» per il lettore di schermo; ora l'icona ha `aria-hidden`.
- **Decisioni dell'IA, da rivedere:**
  - pannello al 60 % su computer, a tutto schermo su telefono, animazione disattivata con `prefers-reduced-motion`;
  - pdf.js (~1,8 MB) **non** entra nella cache iniziale della PWA: si scarica alla prima apertura di un documento e poi resta in cache (`CacheFirst`). La cache iniziale scende da 15 voci (970 KB) a 13 (484 KB);
  - il piano B chiede un nuovo link firmato, perché quello del pannello potrebbe essere già scaduto (60 s).
- **Problema:** mentre l'IA installava pdf.js l'utente è passato a `main`; npm ha creato lì un `package.json` quasi vuoto e ha svuotato `node_modules`. File cancellati con il permesso dell'utente, dipendenze reinstallate su `sviluppo`. Nell'occasione l'utente ha riordinato `main` con un commit per task.
- **Verificato:** `tsc` senza errori; suite completa 36/36; nel browser (Chrome, ROSSI01) il verbale si vede nel pannello a 1280 px e a tutto schermo a larghezza telefono, Esc lo chiude, nessun errore in console.

### Task 6b: layout dell'area studio in stile dashboard

- **Utente:** ha chiesto che l'area studio (il «CRM» dello studio) somigli a Brevo, e un consiglio sulle librerie.
- **IA:** ha proposto poche librerie e CSS proprio invece di un kit completo: `lucide-react` 1.84.0 (icone), `@fontsource-variable/inter` 5.3.0 (font dentro il bundle, funziona offline), `@radix-ui/react-dialog` 1.3.1 (modale accessibile per il QR della task 7), `sonner` 2.0.8 (avvisi «Salvato…»). **Scartate dall'IA:** Tailwind (doppio sistema con i token di `stili.css`), `@tanstack/react-table`, `react-day-picker` (il calendario di Brevo non è nella specifica). Versioni verificate su npm il 2026-11-30 e installate con `--save-exact`. L'utente ha approvato e ha chiesto di aggiungere la task 6b al piano.
- **Si copia da Brevo** la struttura (menu laterale, voce attiva a «pillola», schede bianche con bordo leggero, pulsanti arrotondati), **non** il logo né le illustrazioni.
- **TDD:** 4 test in `LayoutStudio.test.tsx` (dipendente senza «Pagina pubblica», titolare con, `aria-current="page"` sulla voce attiva, testo visibile e icona `aria-hidden` su ogni voce). In rosso prima del componente (modulo inesistente).
- **Decisioni dell'IA, da rivedere:**
  - lo studio usa testo base 16 px (i residenti restano a 20 px); i 48 px minimi dei pulsanti valgono anche qui;
  - `studio.css` usa px/em e non rem, perché rem dipende dai 20 px della radice pensati per i residenti;
  - ~~sul telefono il menu diventa una barra di schede in basso~~ → **scartato dall'utente**: vuole un menu hamburger (vedi sotto);
  - `LayoutStudio` è caricato con `React.lazy`: nel build è un chunk a parte (`LayoutStudio-*.js` 39 KB, `.css` 5 KB);
  - `/studio/*` ora è una rotta annidata: le pagine delle task 7 e 8 entrano nell'`<Outlet />`. Per ora c'è una pagina provvisoria «Buongiorno, …».
- **Problema trovato dall'IA:** il service worker metteva comunque in cache iniziale il chunk dello studio (da 13 voci/484 KB a 15/528 KB), quindi anche il telefono di un residente lo scaricava in background.
- **Decisione dell'utente (opzione A):** il chunk dello studio esce dalla cache iniziale (`globIgnores`), come pdf.js. `LayoutStudio-*.js/.css` e i font Inter vanno in una cache `studio` (`CacheFirst`) al primo ingresso nell'area studio. Scartata l'opzione B (lasciarlo, sono solo 44 KB).
- **Nota per la task 7:** se le pagine dello studio verranno caricate con `React.lazy`, avranno chunk propri da aggiungere a questa regola.
- **Verificato:** `tsc` senza errori; suite completa 40/40; build riuscito; cache iniziale di nuovo 13 voci (484 KB) e in `sw.js` `LayoutStudio` compare solo nella regola di runtime, non nella lista di precache.
- **Correzione dell'utente: menu hamburger sul telefono.** Sotto i 768 px il menu laterale si nasconde dietro un pulsante «Menu» (icona ☰ + testo) che apre un pannello laterale (drawer) con uno sfondo scuro (velo). L'IA ha ricordato che il vincolo «niente hamburger» del piano vale solo per i residenti; per lo studio va bene.
  - **Scelta dell'IA:** schema «disclosure» (pulsante con `aria-expanded` + `aria-controls`) invece del modale di Radix: così c'è un solo `<nav>` nella pagina, lo stesso su computer e telefono. Pannello chiuso con `visibility: hidden`, così i link nascosti non ricevono il Tab. Animazione disattivata con `prefers-reduced-motion`.
  - **TDD:** 5 test nuovi (stato iniziale chiuso, apri/chiudi, chiusura scegliendo una voce, Esc con il focus che torna sul pulsante, tocco sullo sfondo). In rosso prima della modifica (5 falliti, 4 passati).
  - **Verificato:** `tsc` senza errori; suite completa 45/45; build riuscito, cache iniziale sempre 13 voci (484 KB).

- **Verificato a mano dall'utente** (2026-11-30): menu hamburger a 390×844 con Sara, apertura e chiusura del drawer: tutto a posto.

## 2026-11-30 — Task 5: compressione foto e coda offline (R2, V2)

- **IA:** prima 16 test (`foto.test.ts`, `coda.test.ts`), in rosso perché i moduli non esistevano; poi `foto.ts` e `coda.ts` con `idb`. Verde 16/16, suite completa 61/61, `tsc` senza errori.
- **Verificato a mano contro il Supabase locale, prima di scrivere il codice** (script con ROSSI01):
  - un `upsert` normale di una segnalazione già esistente **fallisce** con `42501` (RLS): il residente non ha il permesso UPDATE. Il piano diceva «upsert»; serve `ignoreDuplicates: true` (= `ON CONFLICT DO NOTHING`), che al secondo tentativo risponde senza errore;
  - una seconda upload sullo stesso percorso risponde `status 400`, `statusCode '409'`, «The resource already exists»: è questo che il codice riconosce come «già inviata».
  - Lo script ha lasciato nel database locale una segnalazione di prova («prova duplicati»): sparisce con `npm run reset`.
- **Prova che i test servono (sabotaggio):** tolto il salvataggio in IndexedDB dopo ogni foto inviata → **2 test in rosso** (le foto già inviate venivano ricaricate). Ripristinato → di nuovo verde.
- **Decisioni dell'IA, da rivedere:**
  - la compressione non la fa `accoda`: la farà la schermata della Task 6 prima di accodare (così `accoda` resta semplice e si testa senza immagini);
  - l'autore della segnalazione è chi è entrato nel momento dell'invio (letto dalla sessione), non salvato in coda;
  - al primo errore la sincronizzazione si ferma e riprova al giro dopo (all'avvio, all'evento `online`, ogni 15 s), senza tentativi a raffica;
  - un solo giro di sincronizzazione alla volta, per non caricare due volte la stessa foto;
  - una foto non decodificabile (HEIC) va in coda così com'è, con il suo tipo reale, anche se il percorso finisce in `.jpg`.
- **Da verificare nella Task 6** (serve la schermata): 4 foto vere da più di 6 MB in modalità Offline e misura di MB e tempi.

## 2026-12-01 — Task 6: «Segnala un guasto» e «Le mie segnalazioni»

- **IA:** prima i test, in rosso perché i moduli non esistevano: 6 della schermata `Segnala` (Testing Library, con la coda finta), 3 di `etichettaStato` e 1 nuovo della coda. Poi `Segnala.tsx`, `MieSegnalazioni.tsx` e `segnalazioni.ts`. Suite completa 71/71, `tsc` senza errori.
- **Modifica alla coda della Task 5 (con test prima):** dopo «Invia» la sincronizzazione parte **subito**, senza aspettare il giro dei 15 s. `accoda` avvisa il giro di sincronizzazione già attivo, così non ci sono mai due giri insieme.
- **Decisioni dell'IA, da rivedere:**
  - con due palazzine non ne viene scelta nessuna in anticipo: il residente deve toccarne una (per non mandare il guasto alla palazzina sbagliata);
  - nella home un terzo pulsante, più piccolo, «📋 Le mie segnalazioni»;
  - `avviaSincronizzazione` parte nella home del residente (che esiste solo dopo il login), non in `App.tsx` come diceva il piano: lo staff non ha una coda;
  - se si scelgono più di 6 foto, si tengono le prime 6 e compare un avviso;
  - «Le mie segnalazioni» senza rete mostra comunque quelle ancora sul telefono, foto per foto.
- **Verificato nel browser (Chrome, ROSSI01, online):** 4 foto 4000×3000 da **11,5 MB** l'una (46 MB in tutto, generate con rumore, il caso peggiore per il JPEG) → nello storage 4 file da **~430 KB** (1,7 MB in tutto, −96 %). Segnalazione salvata sul telefono in **0,3 s**, «Foto 4 di 4 inviate» dopo **1,8 s** (rete locale). La segnalazione compare in «Le mie segnalazioni» come «Aperta».
- **Verificato a mano dall'utente** (2026-12-15; l'IA non può attivare la modalità Offline di DevTools): Offline → invio di 4 foto vere → «⏳ In attesa di rete» → Online → le 4 foto arrivano nel bucket `foto`. Funziona.

## 2026-12-14 — Task 7 (1/3): schermata «Segnalazioni» dello studio (R4)

- **Utente:** ha chiesto di cominciare da questa schermata e di dare **più peso al frontend** in tutto il progetto.
- **IA:** prima i test, in rosso perché i moduli non esistevano (6 di `studio.ts`, 9 della schermata); poi `studio.ts`, `Segnalazioni.tsx` e `segnalazioni.css`. Suite completa 87/87, `tsc` senza errori.
- **Scelte di frontend, da rivedere:**
  - la **foto è l'elemento principale** di ogni riga (mosaico fino a 4 foto, clic per vederle in grande e scorrerle con le frecce): dice chi chiamare prima ancora di leggere il testo;
  - due gruppi, «Da prendere in carico» e «In corso», con in cima chi aspetta da più tempo;
  - righe separate da un filo invece di schede tutte uguali; su telefono la foto va sopra e il pulsante occupa tutta la larghezza;
  - stati previsti: caricamento (righe finte con le misure vere), lista vuota, errore con «Riprova», foto non ancora arrivate, foto che il browser non sa mostrare (HEIC);
  - chiudere chiede conferma, perché dalla app non si può riaprire;
  - `/studio` porta direttamente alle segnalazioni.
- **Accessibilità:** quando una riga cambia gruppo il focus la segue; chiudendo un dialogo il focus torna al pulsante che l'ha aperto.
- **Due colleghi insieme:** lo stato cambia solo se è ancora quello visto sullo schermo; altrimenti compare un avviso e la lista si ricarica. La lista si aggiorna ogni minuto e quando si torna sulla finestra.
- **Errori dell'IA trovati provando nel browser, non dai primi test:**
  - chiudendo la foto il focus si perdeva: aggiunto un test (rosso → verde);
  - il nuovo codice dello studio finiva nella cache iniziale della PWA, quindi anche sul telefono dei residenti: ora sta nello stesso file del layout, che era già escluso (da 585 a 500 KB);
  - su tablet il pulsante era staccato dal testo; le foto chiare si confondevano con lo sfondo.
- **Verificato nel browser** (Chrome, Sara) a 1470, 820 e 390 px: presa in carico, foto, conferma e chiusura; le date le ha scritte il database. Usata solo la segnalazione di prova della Task 6, ora chiusa.

## 2026-12-14 — Task 7 (2/3): schermata «Documenti» dello studio (R3)

- **IA:** prima i test, in rosso perché i moduli non esistevano (10 di `pubblicaDocumento.ts`, 9 della schermata); poi `DocumentiStudio.tsx` e `documenti.css`. Suite completa 107/107, build senza errori.
- **Scelte di frontend, da rivedere:**
  - accanto al modulo c'è **«Cosa vedono i residenti»**: la loro pagina in piccolo, con il documento in preparazione già al suo posto. Usa la stessa funzione della pagina del residente (`ultimaAssemblea`), quindi non può dire una cosa diversa;
  - i residenti vedono solo l'ultima assemblea, perciò la data conta molto: sopra «Pubblica» compare un avviso se il documento non si vedrà (assemblea vecchia) o se farà sparire quelli di adesso (assemblea nuova). Una data futura è un errore;
  - il pulsante è sempre attivo: se manca qualcosa, spiega cosa sotto ogni campo e porta il focus sul primo. Un pulsante spento non dice perché;
  - il PDF si sceglie o si trascina; si controlla il contenuto del file, non il nome;
  - dopo la pubblicazione restano palazzina e data, perché di solito si caricano insieme verbale e preventivi;
  - se la rete cade non si perde quello che si è scritto.
- **Ordine di salvataggio:** prima il file, poi la riga, così i residenti non vedono mai un documento che non si apre. Riprovando si usa lo stesso id: niente doppioni.
- **Errori dell'IA trovati nel browser e corretti con un test (rosso → verde):**
  - dopo la pubblicazione il focus si perdeva e nell'anteprima restava un «Nuovo documento» che non esisteva;
  - sul telefono l'avviso sulla data finiva sotto il pulsante, quindi si leggeva troppo tardi;
  - il visore PDF della Task 4 in sviluppo disegnava le pagine due volte (StrictMode esegue gli effetti due volte).
- **Verificato nel browser** (Chrome, Sara) a 1470, 820 e 390 px: pubblicato un PDF di prova per Viale Venezia e aperto nel visore. **Isolamento**, entrando con le due utenze: BIANCHI01 (Venezia) lo trova, ROSSI01 (Milano) no.
- Nel database locale resta «Prova Task 7: preventivo caldaia»: sparisce con `npm run reset`.

## 2026-12-14 — Task 7 (3/3): schermata «Residenti» e lettera con QR

- **IA:** prima i test, in rosso perché i moduli non esistevano (5 di `residenti.ts`, 9 della schermata); poi `Residenti.tsx` e `residenti.css`. Suite completa 120/120, build senza errori. Nuova libreria: `qrcode` 1.5.4.
- **Scelte di frontend, da rivedere:**
  - elenco fitto con ricerca per nome o codice e filtro per palazzina. La ricerca la fa il database e mostra al massimo 50 residenti;
  - prima di creare un codice nuovo si spiega la conseguenza: la lettera vecchia smette di funzionare e il telefono del residente esce dall'app;
  - la **lettera** si vede in anteprima accanto ai pulsanti, con le stesse proporzioni della stampa: un foglio A4, tre passi numerati, testo grande, «voi»;
  - il codice segreto si vede una volta sola; chi prova a chiudere senza stampare riceve un avviso;
  - il link non è stampato sulla lettera (troppo lungo da copiare a mano), ma si può copiare con «Copia il link»;
  - il telefono dello studio sulla lettera (030 1234567) è inventato.
- **Accessibilità:** a lettera pronta il focus va sul titolo; alla chiusura torna al pulsante del residente.
- **CSS in comune:** campi e dialoghi delle tre schermate dello studio ora usano le stesse classi in `studio.css`.
- **Errore dell'IA trovato rileggendo il CSS:** nella schermata «Documenti» i campi sbagliati non avevano il bordo rosso, perché un'altra regola era più specifica. Corretto con `:where()` e controllato nel browser.
- **Verificato in Chrome** (senza finestra, con uno script) a 1470 e 390 px: il QR, letto dal browser, contiene il link giusto; il codice vecchio non entra più, quello nuovo sì; il PDF di stampa è di una sola pagina con la sola lettera. Alla fine è stato ripristinato il codice demo di FERRARI01.
- **Da verificare a mano dall'utente:** la stampa su carta. In locale il QR porta a `localhost`, quindi un telefono vero non può aprirlo.

## 2026-12-15 — Task 8: «Pagina pubblica», il titolare cambia testo e prezzi

- **IA:** prima i test, in rosso perché i moduli non esistevano (15 di `pagina.ts`, 9 della schermata); poi `PaginaPubblica.tsx` e `pagina.css`. Suite completa 144/144, build senza errori.
- **Scelte di frontend, da rivedere:**
  - accanto al modulo c'è **«Come la vede un collega»**: la pagina pubblica in piccolo, con i tre pulsanti delle fasce e un solo prezzo grande. Quando si scrive in un prezzo, l'anteprima passa da sola a quella fascia. La vetrina della Task 9 dovrà essere uguale;
  - i prezzi sono **«al mese»**: la specifica non lo diceva, l'ha deciso l'IA;
  - campi prezzo con tastiera numerica sul telefono e il simbolo € dentro il campo; si accettano solo euro interi (anche «160 €» incollato va bene);
  - una riga vuota nel testo comincia un nuovo paragrafo; un contatore dice quanti caratteri restano (massimo 1200) e il testo troppo lungo non viene tagliato in silenzio;
  - avviso che **non blocca** se una fascia più grande costa meno di quella prima (per esempio 16 scritto al posto di 160);
  - sotto il titolo «Ultimo salvataggio: oggi alle 11:30»; vicino a «Salva» «Modifiche non ancora salvate»; chiudendo la scheda con modifiche il browser chiede conferma;
  - dopo il salvataggio: «Salvato alle 22:04 — è già online», con l'ora scritta dal database (fuso di Roma).
- **Due salvataggi insieme** (per esempio telefono e computer del titolare): vince l'ultimo. È una sola persona, non serve di più.
- **Sicurezza:** il menu nasconde la voce a chi non è titolare e l'indirizzo scritto a mano lo riporta alle segnalazioni, ma il blocco vero resta la RLS della Task 2.
- **Pulizia:** tolta la pagina provvisoria `studio/Home.tsx`; un indirizzo sconosciuto dentro `/studio` porta alle segnalazioni.
- **Verificato in Chrome** (senza finestra, con uno script) a 1470 e 390 px, entrando come Giancarlo: avviso sulle fasce, errori sotto i campi con focus sul primo, salvataggio di 175 € per «Da 51 a 150»; **un visitatore anonimo legge subito il prezzo nuovo** (1,3 s dal clic, rete locale). Entrando come Sara la voce non c'è e l'indirizzo riporta alle segnalazioni; un `update` fatto con la sua sessione non cambia nessuna riga (RLS). Alla fine testo e prezzi originali sono stati rimessi.
- **Verificato nella Task 9:** la vetrina mostra il prezzo nuovo appena si ricarica.

## 2026-12-19 — Task 9: la vetrina (R5, R6)

- **IA:** prima i test, in rosso; poi le funzioni (`prezzi.ts`, `prova.ts`, `telegram.ts`), la pagina, `/api/prova` e `/grazie`. 6 test di integrazione compilano la vetrina, la avviano e le mandano richieste vere, con il Supabase locale.
- **Scelte di frontend, da rivedere:**
  - la pagina è un pianerottolo: parete verde e una **pulsantiera da citofono**. Si preme il proprio campanello e risponde un solo prezzo. Il resto della pagina resta semplice;
  - all'inizio nessuna fascia è premuta (diverso dall'anteprima dello studio, che parte da «Fino a 50»): chi ha 200 condomini non deve vedere per primo un prezzo che non è il suo;
  - scrivendo il numero di condomini nel modulo si preme da sola la fascia giusta;
  - senza JavaScript compaiono i tre prezzi in lista e il modulo funziona lo stesso;
  - dopo un errore il modulo torna con quello che era scritto, un messaggio sotto ogni campo e il focus sul primo;
  - carattere Archivo, servito dalla vetrina stessa e non da Google. Nuova libreria: `@fontsource-variable/archivo` 5.3.1.
- **Aggiunta non prevista dal piano:** la schermata dello studio **«Richieste di prova»**. La progettazione (§7.7) la chiedeva, ma nel piano mancava: senza Telegram le richieste si salvavano e nessuno le vedeva. Il test che elenca le voci del menu è stato aggiornato per la voce nuova.
- **Ordine:** prima si salva la richiesta, poi si avvisa su Telegram (al massimo 5 secondi di attesa). Se Telegram non risponde, il collega vede comunque la conferma e la richiesta resta nello studio.
- **Sicurezza:** la chiave `service_role` è dichiarata con `astro:env` come segreta e solo server; un test controlla che non sia nella pagina. Un modulo inviato da un altro sito riceve 403.
- **Errori dell'IA trovati provando:**
  - i test davano 404 su ogni pagina: Astro non funziona con la variabile `VITEST`. Ora il server dei test è un processo a parte;
  - a 390 px il prezzo finiva sotto il bordo dello schermo, e il passaggio del mouse nascondeva il colore del campanello premuto. Corretti guardando le schermate.
- **Misure:** Lighthouse telefono sulla versione compilata: **100** in prestazioni e **100** in accessibilità; 45 KB in tutto, contenuto principale in 0,6 s. Giancarlo porta un prezzo da 160 a 175 € e la vetrina ricaricata lo mostra in **0,1 s** dal clic su «Salva» (rete locale): risposta alla domanda 1 della scheda.
- **Limiti noti:** nessuna protezione contro chi manda molte richieste false.
- **Utente:** ha cambiato la conferma da «Marelli ti richiama oggi» (testo della progettazione) a **«Marelli ti richiama al più presto»**: la domenica sera «oggi» prometteva troppo.
- **Da verificare a mano dall'utente:** il messaggio Telegram su un telefono vero (serve creare un bot, vedi README). L'invio è stato provato solo con un server finto nei test.

## 2026-12-19 — Task 10: README e copia pulita

- **IA:** README completo. Il progetto è stato copiato in una cartella vuota, senza `node_modules` né file `.env`, con un database nuovo, e il README è stato seguito dall'inizio: `npm install`, `npm run setup`, `npm run dev` e `npm test` funzionano al primo tentativo. `CREDENZIALI.md` rigenerato è identico a quello nel repository.
- **Limite della prova:** stesso computer, con le immagini Docker già scaricate. Non è una macchina davvero nuova.
- **I tre scenari della scheda**, in Chrome a 390×844 con uno script:
  - domenica sera: Giancarlo cambia il prezzo dal telefono e la vetrina lo mostra;
  - garage: 4 foto (2,9 MB l'una) inviate senza rete → «Foto 0 di 4 inviate»; tornata la rete, 4 su 4 in **1,5 s** e Sara le vede;
  - fiera: il collega preme la sua fascia, chiede la prova e la richiesta compare nello studio.
- **Suite completa: 196/196.**

## 2026-12-20 — Nuovo stile e schermata «Panoramica»

- **Utente:** ha scelto come riferimento il template CampaignHub (v0) e ha approvato la proposta dell'IA, compresi il passaggio dal verde al blu e una schermata nuova, la «Panoramica».
- **IA:** ha adattato il CSS esistente. Non ha installato Tailwind e shadcn, usati dal template: avrebbero obbligato a riscrivere tutte le schermate per ottenere lo stesso aspetto.
- **Scelte di frontend, da rivedere:**
  - **studio:** sfondo grigio-azzurro, schede bianche, pulsanti rettangolari, menu diviso in «Palazzine» e «Colleghi», utente in alto a destra. Accanto a «Segnalazioni» c'è il numero dei guasti da prendere in carico;
  - **residenti:** stessi colori e schede, icone disegnate al posto delle emoji. Testo a 20 px e pulsanti grandi non cambiano;
  - **vetrina:** cambia solo la tavolozza, la pulsantiera del citofono resta;
  - niente ricerca globale, messaggi e notifiche del template: non avrebbero avuto nulla dietro.
- **«Panoramica»:** è la prima schermata dello studio (prima era «Segnalazioni»). Quattro cifre, i guasti segnalati nelle ultime 8 settimane e i tre che aspettano da più tempo, tutto con dati veri.
  - Il grafico è HTML e CSS, senza librerie. Ha un colore solo perché la serie è una sola: nel template i colori diversi non significano nulla. Per il lettore di schermo è un elenco di frasi.
  - Le cifre le conta il database, così il limite di 1000 righe di Supabase non le falsa.
- **Test:** 10 nuovi, scritti prima del codice. Il test che elenca le voci del menu è stato aggiornato per la voce nuova.
- **Errori dell'IA trovati dai test:** il lettore di schermo avrebbe detto «Segnalazioni3», senza spazio; un `beforeEach` restituiva una funzione e Vitest la eseguiva come pulizia.
- **Verificato in Chrome** con uno script, a 1440 e 390 px: le schermate principali di studio, residenti e vetrina, senza scorrimento orizzontale. Le segnalazioni finte usate per la prova sono state cancellate. Lighthouse non è stato rimisurato.
- **Dati finti per il grafico** (chiesti dall'utente): `npm run guasti-demo` aggiunge segnalazioni sulle ultime 8 settimane, rilanciarlo non crea doppioni e `-- --togli` le cancella. Funziona solo sul Supabase locale.

## 2026-12-20 — Privacy e GDPR

- **Utente:** ha chiesto le policy e tutto quello che riguarda il GDPR; ha approvato la proposta e scelto di **rendere anonimi** i guasti di un residente cancellato, invece di eliminarli.
- **IA:** due informative (residenti e colleghi), scadenze automatiche, copia e cancellazione dei dati di un residente, `docs/gdpr.md`.
- **Scelte di frontend, da rivedere:**
  - l'informativa dei residenti usa frasi brevi e testo a 20 px, e si apre anche senza essere entrati;
  - nessun banner dei cookie: non ce ne sono di tracciamento;
  - in «Residenti» un solo pulsante in più, «Dati»; la cancellazione chiede conferma e avvisa se ci sono guasti ancora da seguire;
  - una foto che il telefono non sa ridisegnare viene tolta con un messaggio e il residente decide se inviare le altre.
- **Comportamenti cambiati, con i loro test:** l'avviso Telegram non contiene più nome e telefono (prima si poteva chiamare dal messaggio); una foto non leggibile non parte più in originale, perché può contenere la posizione GPS.
- **Deroga alla progettazione:** prevedeva una sola pagina pubblica; l'informativa è la seconda.
- **Limiti noti:** i file delle foto spariscono quando qualcuno apre lo studio; i dati di un collega si cancellano dal pannello Supabase; i testi sono una bozza, non un parere legale.
- **Test:** 13 in più, scritti prima del codice, 6 dei quali sul database vero.

## 2026-12-20 — Documentazione in italiano e dipendenze

- **Utente:** ha chiesto di tradurre i `.md` in spagnolo e di tenere tutto il repository in italiano, perché il professore è italiano.
- **IA:** ha tradotto il documento di progettazione e il piano, gli unici due `.md` versionati ancora in spagnolo, e ha rinominato il test di isolamento in `tests/isolamento.test.ts`.
- **Non è solo una traduzione:** nel piano la regola sulla lingua diceva «commit e documentazione tecnica in spagnolo»; ora dice italiano. Anche i messaggi di commit previsti per le Task 1 e 2 sono tradotti, quindi non coincidono con quelli veri nella cronologia.
- **Rimasti in spagnolo:** i primi quattro commit e quello di `cross-spawn`. Cambiarli vorrebbe dire riscrivere la cronologia già pubblicata.
- **Push rifiutato al primo tentativo:** su GitHub c'era già la PR #1 (`cross-spawn` 7.1.2, per vulnerabilità), che in locale mancava. L'IA ha spostato il proprio commit sopra con un rebase, senza conflitti.
- **Vulnerabilità ancora aperte:** `npm audit` ne segnala 9 moderate, nessuna alta o critica, in dipendenze indirette di Astro e `vite-plugin-pwa`. L'IA sconsiglia `npm audit fix --force`: riporterebbe Astro alla 5 e `vite-plugin-pwa` alla 1.1.
- **Verificato:** i due documenti tradotti hanno lo stesso numero di righe, titoli, elenchi e caselle degli originali. Dopo `npm install`, suite completa: **219/219**.
- **Da verificare a mano dall'utente:** la rilettura delle due traduzioni.

## 2026-12-20 — L'app si apre e segnala anche già senza rete (R2, V2)

- **Errore dell'IA, trovato rileggendo la scheda:** la coda delle foto funzionava solo se la rete cadeva con il modulo già aperto. Aprendo l'app in garage, senza rete, il residente vedeva la pagina di benvenuto come se non fosse mai entrato; «Segnala un guasto» diceva «Manca la rete». Le prove della Task 6 partivano sempre dal modulo già aperto, quindi non se ne era accorto nessuno.
- **IA:** prima i test: 18 nuovi, 10 in rosso. Gli altri 8 erano già verdi e controllano che la modifica non apra buchi. Poi `memoria.ts`: il telefono ricorda profilo e palazzine del residente, li mostra subito e li aggiorna quando c'è rete.
- **Decisioni dell'IA, da rivedere:**
  - le palazzine si salvano già aprendo la home, così «Segnala» funziona in garage anche la prima volta;
  - si salvano solo i residenti, non lo studio;
  - se entra un'altra persona, o il codice viene rigenerato, i dati salvati spariscono;
  - aggiornate l'informativa e `docs/gdpr.md`: sul telefono restano nome, codice e palazzine.
- **Sicurezza:** i dati salvati servono solo a disegnare le schermate. Cosa si può leggere o scrivere lo decide sempre la RLS.
- **Trovato leggendo il codice di Supabase:** dopo un'ora l'accesso va rinnovato e, senza rete, il tentativo può durare fino a 30 secondi. Per questo l'app non aspetta la risposta prima di mostrare la home.
- **Verificato in Chrome** (senza finestra, con uno script, 390×844) sulla versione compilata, con l'accesso scaduto, la rete spenta e il server dell'app fermo: home in **0,1 s**, 4 foto salvate, app riaperta con le 4 foto «In attesa di rete»; tornata la rete, 1 segnalazione e 4 foto arrivate in **0,5 s** (immagini leggere, rete locale). I dati della prova sono stati cancellati.
- **Limiti noti:** serve aver aperto l'app almeno una volta con la rete; i documenti senza rete non si leggono.
- **Suite completa: 237/237.**
- **Da verificare a mano dall'utente:** la stessa prova su un telefono vero.

## 2026-12-21 — Relazione tecnica

- **Utente:** ha chiesto che cosa mancava per consegnare oggi. L'IA ha trovato la scheda nella cartella Download: la relazione (domande della sezione 6 e sezione 7) non era ancora stata scritta.
- **IA:** ha scritto `docs/relazione.md`, con le domande della scheda nello stesso ordine e le risposte prese dalla progettazione, da questo registro e dal codice. Poi ha generato `docs/relazione.pdf` (A4, 14 pagine) con Chrome senza finestra. Il PDF della scheda non ha campi compilabili e i riquadri sono piccoli: la scheda stessa permette di ripetere la struttura su un foglio a parte.
- **Utente:** ha approvato le due proposte dell'IA per le risposte personali: in 7.6 la decisione contro l'IA («al più presto» invece di «oggi») e in 7.9 la cosa da rifare (prove senza rete che partivano dal modulo già aperto).
- **Decisioni dell'IA, da rivedere:**
  - in 7.6, come errore dell'IA, l'*upsert* del piano, per non ripetere la storia di 7.9;
  - in 6.4, «giugno è più realistico» per il lancio ai residenti;
  - otto scelte tecniche in 7.4, compreso il visore PDF scelto dall'utente.
- **Verificato:** le cifre della relazione vengono da questo registro, le versioni dai `package.json` e i testi delle schermate dal codice. Rileggendo il codice sono state corrette due frasi: le foto mancanti nello studio e il numero di comandi per l'avvio.
- **Trovato rileggendo il codice e dichiarato in 7.5:** residenti e palazzine nuovi si creano solo dal pannello di Supabase; la schermata «Segnalazioni» dello studio carica tutto senza dividere in pagine, e oltre 1000 righe Supabase taglia.
- **Suite completa: 237/237**, build delle due app senza errori.
- **Da verificare a mano dall'utente:** la rilettura di tutta la relazione, soprattutto 7.6 e 7.9, scritte in prima persona.

## 2026-12-21 — Gestione utenti (passo 1) e campi dei moduli

- **Utente:** ha chiesto di gestire gli utenti dal pannello dello studio. Ha scelto: residenti e dipendenti; i residenti li crea tutto lo studio; funzioni SQL invece di una Edge Function; ai dipendenti arriva un'email di invito.
- **Errore dell'IA, corretto prima di toccare niente:** cercando quali servizi di Supabase si potevano spegnere, aveva detto che lo Storage non si usava. Cercava nella cartella `src/` invece che in `apps/`. Lo Storage serve (foto e documenti); nessun servizio è stato spento.
- **Passo 1 (`crea_residente`):** prima 4 test di integrazione in rosso, poi la migrazione `20261221000001_utenti.sql`. L'utente di Auth, il profilo e le palazzine nascono nella stessa transazione: se due persone dello studio creano un «Rossi» nello stesso istante, la seconda riprova con `ROSSI02` e non resta un utente a metà.
- **Passo 2 (`imposta_palazzine`):** prima 4 test in rosso, poi una migrazione nuova (`20261221000002_palazzine_residente.sql`), perché la prima era già nel commit. Lo studio manda l'elenco completo delle palazzine e il database lo sostituisce tutto insieme. Rifiuta un elenco vuoto, una palazzina che non esiste e le persone dello studio. Le segnalazioni già inviate restano del residente.
- **Utente:** ha chiesto che nei moduli non si possa scrivere altro da quello che si chiede, e che il telefono accetti solo numeri.
- **IA:** ha controllato tutti i campi delle due app. Andavano già bene: login (email), documenti (data, titolo con limite, solo PDF), segnalazione (solo immagini, 280 caratteri), ricerca residenti (il testo viene ripulito prima della query). Da sistemare:
  - **Vetrina, richiesta di prova:** nel nome solo lettere; nei condomini solo cifre (massimo 5); nel telefono solo cifre e il `+` davanti. Prima si poteva scrivere di tutto e l'errore arrivava solo dopo l'invio.
  - **Studio, pagina pubblica:** nei prezzi solo cifre (massimo 5).
- **Decisioni dell'IA, da rivedere:**
  - un carattere sbagliato non entra e sotto il campo compare perché («Qui vanno solo cifre…»), annunciato al lettore di schermo; la frase resta finché si è nel campo, per non lampeggiare;
  - incollando «240,50» il campo resta com'era: togliere solo la virgola avrebbe dato 24050 €;
  - nel telefono i separatori incollati (`333-123.45.67`) si tolgono da soli, perché non cambiano il numero;
  - anche il server della vetrina rifiuta un nome con cifre o simboli, per chi manda la richiesta senza la pagina (provato con `curl`: risposta 422 con i tre errori).
- **Verificato in Chrome:** vetrina (tasti, incolla, uscita dal campo) e prezzi della pagina pubblica, senza salvare niente.
- **Suite completa: 276/276**, `tsc` della PWA senza errori. `astro check` non gira con TypeScript 7.
- **Da aggiornare a fine lavoro:** la relazione, in 7.5, dice ancora che residenti e palazzine nuovi si creano solo dal pannello di Supabase.

## 2026-12-22 — Gestione utenti (passo 3): residenti nuovi e palazzine dall'interfaccia

- **IA:** prima 9 test di componente in rosso, poi l'interfaccia. Nella pagina Residenti ci sono ora il pulsante «Nuovo residente» e, su ogni riga, «Palazzine».
- **Rifattorizzazione:** il passo «lettera» di «Nuovo codice» (stampa, copia, avviso se si chiude senza stampare) è uscito in `Lettera.tsx` e serve anche al residente nuovo. I 5 test di «Nuovo codice» sono rimasti verdi senza toccarli.
- **Decisioni dell'IA, da rivedere:**
  - la palazzina scelta nel filtro della pagina è già spuntata nel dialogo: di solito si aggiunge qualcuno proprio lì;
  - con più di 8 palazzine compare «Cerca una palazzina» (lo studio ne ha 180) e quelle già spuntate restano in vista mentre si cerca;
  - nel nome entrano solo lettere, come nei moduli della vetrina;
  - se la rete cade dopo «Aggiungi», il residente potrebbe essere stato creato lo stesso: il messaggio chiede di cercarlo nell'elenco prima di riprovare, per non crearlo due volte;
  - nella lettera di un residente nuovo non c'è la frase «Le lettere precedenti non funzionano più»;
  - per le palazzine si manda l'elenco completo: riprovare dopo una risposta persa non fa danni.
- **Test di integrazione rossi a metà lavoro, non per questa modifica:** alle 23:49 qualcuno, dal browser, aveva creato un nuovo codice per Maria Rossi (si vede nei log di Kong). Il segreto dei dati demo non valeva più e 16 test che entrano come ROSSI01 fallivano. L'IA ha rimesso il segreto di `CREDENZIALI.md` con la service role, come fanno i test per FERRARI01.
- **Verificato in Chrome**, da titolare: errori del modulo vuoto, una cifra nel nome rifiutata, residente creato con la lettera (codice NERI01), avviso alla chiusura senza stampa, focus di nuovo su «Nuovo residente», palazzine cambiate con l'avviso e la riga aggiornata. A 375 px (in un iframe, perché la finestra non si stringeva sotto i 500 px) i tre pulsanti della riga stanno su una linea e il dialogo entra nello schermo. Il residente di prova è stato tolto.
- **Suite completa: 289/289**, `tsc` della PWA senza errori.
- **Da verificare a mano dall'utente:** il flusso su un telefono vero, compresa la stampa della lettera.

## 2026-12-22 — Gestione utenti (passo 4): dipendenti nel database ed email di invito

- **IA:** prima 7 test di integrazione in rosso, poi la migrazione `20261222000001_dipendenti.sql` con tre funzioni, tutte solo per il titolare:
  - `crea_dipendente`: nome ed email; la password iniziale è casuale e non la conosce nessuno;
  - `elenco_staff`: le persone dello studio con l'email (sta in `auth.users`, che il browser non legge) e l'ultimo accesso; vuoto vuol dire «invito in attesa»;
  - `rimuovi_dipendente`: solo dipendenti, quindi il titolare non può togliere sé stesso né un residente.
- **Email di invito:** è l'email «recupero password» di Auth, con un modello in italiano (`supabase/templates/imposta-password.html`): «Scegli la tua password», un pulsante, quanto vale il link e cosa fare se non la si aspettava. La stessa email servirà a chi dimentica la password.
- **`config.toml`:** limite di 30 email l'ora invece di 2; tra gli indirizzi di ritorno ammessi, le pagine della PWA. Per caricarlo Supabase è stato riavviato (`stop` / `start`); i dati sono rimasti.
- **Il test più importante:** fa quello che farà il dipendente. Il titolare lo aggiunge, l'email arriva in Mailpit, il test apre il link, sceglie una password ed entra. Così si vede che Auth accetta senza problemi un utente creato da SQL.
- **Limite noto, da rivedere:** «invito in attesa» si basa sull'ultimo accesso. Chi apre il link entra, quindi risulta attivo anche se poi non sceglie la password.
- **Verificato:** l'email aperta in Mailpit (Chrome); il messaggio di prova è stato cancellato. I test tolgono i dipendenti e le email che creano.
- **Suite completa: 296/296.**

## 2026-12-22 — Gestione utenti (passo 5): la pagina «Imposta la password»

- **IA:** prima i test in rosso (16 di logica in `lib/password.test.ts`, 9 di componente in `ImpostaPassword.test.tsx`), poi la pagina `/studio/password`. È fuori dal layout dello studio, così il rinvio alla panoramica non la copre.
- **Come funziona:** il pulsante dell'email porta qui con la sessione nell'indirizzo (`#access_token…`). La pagina mostra con quale email si entra, chiede la password due volte (almeno 10 caratteri), la salva con `updateUser` e porta a `/studio`. Un residente che arriva qui viene mandato alla sua pagina.
- **Link scaduto o già usato:** Supabase rimanda con `#error_code=otp_expired`. Il client di Supabase cancella subito quell'indirizzo, quindi `lib/avvio.ts`, importato per primo in `main.tsx`, lo legge prima. La pagina dice «Il link non vale più» e chiede di farsi rimandare l'email dal titolare.
- **`config.toml`:** `minimum_password_length = 10`, lo stesso minimo della pagina; così lo controlla anche Auth e non si aggira dal browser. Supabase riavviato; i dati sono rimasti.
- **Messaggi per gli errori di Auth:** password uguale alla precedente, password troppo debole, link scaduto durante la compilazione (401/403), rete assente.
- **Verificato in Chrome**, con un dipendente di prova invitato da script: link dell'email → modulo con l'email giusta; password ripetuta diversa → errore sotto il campo, focus lì e `aria-invalid`; password corretta → panoramica da «Carla Prova, Dipendente»; lo stesso link riaperto → «Il link non vale più». Un'estensione di Chrome copriva i campi password, quindi l'invio è stato fatto con `form.requestSubmit()`. Il dipendente e la sua email sono stati tolti; la sessione del titolare è stata ripristinata.
- **Suite completa: 321/321**, `tsc` della PWA senza errori. In due giri precedenti è fallito un test diverso ogni volta, senza legame con questa modifica: quello dell'email subito dopo il riavvio di Supabase (Auth non ancora pronto) e quello della vetrina sui prezzi, che si scontra con `isolamento.test.ts` quando gira in parallelo.
- **Nota sul commit:** il lavoro del passo 5 è finito nel commit `c1cb966` con il messaggio del passo 4.

## 2026-12-22 — Gestione utenti (passo 6): la pagina Dipendenti

- **IA:** prima i test in rosso (7 in `lib/dipendenti.test.ts`, 16 di componente in `Dipendenti.test.tsx`, 1 nel menu), poi la pagina `/studio/dipendenti`. La vede solo il titolare: la voce del menu, la rotta (come «Pagina pubblica») e il database (`elenco_staff`) lo controllano tutti e tre.
- **Cosa c'è:** l'elenco con nome, email e stato («Titolare», «Attivo», «Invito in attesa»); «Aggiungi dipendente» (nome ed email, nel nome entrano solo lettere); «Reinvia invito» per chi non è ancora entrato; «Rimuovi» con un dialogo che dice cosa succede. Sulla riga del titolare non ci sono azioni.
- **Decisioni dell'IA, da rivedere:**
  - la voce sta in una sezione nuova del menu, «Studio»: in «Colleghi» ci sono gli altri amministratori, cioè i possibili clienti;
  - una sezione del menu senza voci per quel ruolo non mostra nemmeno il titolo, così il dipendente non vede «Studio» vuoto;
  - se la persona viene creata ma l'email non parte, il dialogo resta aperto e lo dice, con «Riprova a mandare l'email»: si rimanda, non si ricrea;
  - un'email già usata resta nel modulo, con l'errore sotto il campo e il focus lì;
  - il controllo dell'email nel browser è lo stesso della funzione SQL: serve solo a dirlo prima.
- **Test cambiato:** quello che elenca tutte le voci del menu del titolare ora ha anche «Dipendenti». Non è un test indebolito: la voce in più è il comportamento nuovo.
- **Verificato in Chrome**, da titolare: errori del modulo vuoto con il focus sul nome; la cifra nel nome rifiutata con la spiegazione; email senza dominio fermata; email di Sara rifiutata come già usata; dipendente di prova aggiunto (avviso, riga «Invito in attesa», focus di nuovo su «Aggiungi dipendente»); invito rimandato; dipendente tolto dopo la conferma, con il focus su «Aggiungi dipendente» perché la riga sparisce. A 375 px (in un iframe) nome ed email stanno sopra, stato e pulsanti sotto. Il dipendente di prova e le sue due email sono stati cancellati. Durante la prova il server di sviluppo dell'utente si era fermato: l'IA ne ha avviato uno per la prova e poi l'ha chiuso.
- **Corretto dopo la prima prova nel browser:** lo stato non era allineato tra le righe (il titolare non ha pulsanti, quindi la sua griglia era diversa). Ora le colonne hanno larghezza fissa.
- **Suite completa: 345/345**, `tsc` della PWA senza errori.

## 2026-12-22 — Gestione utenti (passo 7): documentazione e test più stabili

- **Test che fallivano ogni tanto:** `isolamento.test.ts` cambia per un attimo un prezzo della pagina pubblica e `vetrina.test.ts` lo legge. I file di `tests/` giravano in parallelo sullo stesso database, quindi a volte il secondo leggeva il prezzo cambiato. Ora il progetto `integrazione` di Vitest gira un file alla volta (`fileParallelism: false`): da 2,8 a 5,9 secondi. Suite completa lanciata 5 volte di fila: **345/345** ogni volta.
- **README:** l'indirizzo di Mailpit, la prova del dipendente nuovo (invito, password, menu senza «Dipendenti», rimozione), il residente nuovo nella prova dello studio, e cosa fare se dopo un aggiornamento l'invito non arriva (migrazioni e riavvio di Supabase).
- **`docs/gdpr.md`:** togliere un dipendente cancella subito il suo account (registro e tabella delle richieste); la password la sceglie solo la persona; tra i fornitori e le cose da fare prima dei dati veri, il servizio di invio email (SMTP), perché quello incluso in Supabase è solo per le prove.
- **Relazione:** in 7.5 ora si dice che residenti e dipendenti si gestiscono dall'app, mentre palazzine, correzione dei nomi e dati dei colleghi passano ancora dal pannello; che gli inviti sono stati provati solo in locale; che con il doppio dei residenti manca un caricamento da elenco. In 7.8 la consegna parte dall'utenza del titolare e dal servizio email. Numero dei test aggiornato (345). PDF rigenerato, sempre 14 pagine.
- **Da verificare a mano dall'utente:** la rilettura delle frasi nuove della relazione, scritte in prima persona.

## 2026-12-22 — Gestione utenti (passo 8): palazzine nuove dall'app

- **Utente:** ha chiesto di poter creare una palazzina dall'app, come ultima cosa della sessione.
- **IA:** prima i test in rosso (4 di integrazione, 3 della logica, 4 di componente), poi la migrazione `20261222000002_palazzine_nuove.sql`: la regola RLS che lascia aggiungere palazzine solo allo studio, nome e indirizzo non vuoti, e un nome unico anche con maiuscole o spazi diversi. Il test «il residente non può aggiungere» era già verde prima: resta come guardia, perché la regola nuova non deve aprire anche a lui.
- **Interfaccia:** in «Residenti», accanto a «Nuovo residente», il pulsante «Nuova palazzina» apre un dialogo con nome e indirizzo. Qui cifre e virgole sono ammesse, perché servono («Via Milano 12, Brescia»).
- **Decisioni dell'IA, da rivedere:**
  - la può aggiungere tutto lo studio, come i residenti;
  - dall'app si aggiunge soltanto: cambiare o togliere una palazzina resta dal pannello, perché toglierla cancellerebbe con lei documenti e segnalazioni;
  - appena aggiunta, la palazzina è già scelta nel filtro della pagina, quindi «Nuovo residente» la trova spuntata.
- **Verificato in Chrome**, da titolare: errori del modulo vuoto, nome già usato scritto in minuscolo e rifiutato, palazzina di prova aggiunta (avviso, filtro su di lei, «Nessun residente in questa palazzina», focus di nuovo su «Nuova palazzina»), «Nuovo residente» con la palazzina già spuntata; a 375 px i due pulsanti vanno uno sotto l'altro. La palazzina di prova è stata cancellata.
- **Relazione:** 7.5 e numero dei test aggiornati, PDF rigenerato.
- **Suite completa: 356/356**, `tsc` della PWA senza errori.
