# Il Pianerottolo — Relazione tecnica

Scheda progetto 03 · Corso di Sviluppo Frontend, Modulo 9 — Progetto finale  
Guido Verini · 21 dicembre 2026

Le domande sono quelle della scheda, nello stesso ordine. Le sigle tra parentesi (R1, V3…) rimandano ai requisiti e ai vincoli della scheda. Le prove citate sono descritte giorno per giorno in `docs/registro-ia.md`.

---

## 6. Domande specifiche di questo caso

### 6.1 Domenica alle 22: Marelli cambia un prezzo

> **La pagina pubblica cambia quasi ogni settimana e lo strumento dei residenti a trimestre (V4). Racconta, passo per passo, che cosa succede dentro al tuo lavoro fra il momento in cui Marelli tocca «salva» su una delle tre fasce di prezzo (R5), la domenica alle 22, e il momento in cui quella cifra è visibile a un collega che sta guardando la pagina, e quanto tempo passa. Poi di' se durante quel passaggio un residente che sta segnalando un guasto (R2) si accorge di qualcosa.**

1. Marelli apre dal telefono l'area dello studio, sezione «Pagina pubblica», porta «Da 51 a 150» da 160 a 175 € e tocca «Salva». Il modulo controlla sul telefono che sia un numero intero di euro maggiore di zero.
2. L'app manda una sola modifica alla riga `pagina_pubblica` del database (Supabase), insieme al token di accesso di Marelli.
3. Il database controlla chi la chiede: la regola di accesso (policy RLS) permette la modifica solo a chi ha il ruolo `titolare`. La stessa richiesta fatta con la sessione di Sara non cambia nessuna riga. Un trigger scrive l'ora e chi ha salvato.
4. Il database risponde e sul telefono compare «Salvato alle 22:04 — è già online», con l'ora scritta dal database.
5. Finisce qui. Non c'è un sito da ricostruire o ripubblicare, né un server da riavviare o una cache da svuotare: il prezzo è un dato, non codice.
6. Quando il collega apre o ricarica la pagina, il server della vetrina legge quella riga in quel momento e costruisce la pagina con la cifra nuova. La risposta ha `Cache-Control: no-store`, quindi nessuno tiene da parte una copia vecchia.

**Quanto tempo passa:** misurato in locale, **0,1 secondi** fra il tocco su «Salva» e la vetrina ricaricata che mostra 175 €. Online va aggiunto il tempo della rete, ma non c'è nessun passaggio intermedio da aspettare.

Un limite: se il collega ha già la pagina aperta, vede il prezzo nuovo quando la ricarica, perché la pagina non si aggiorna da sola. Per una pagina che si guarda per tre minuti mi è sembrato sufficiente.

**Il residente che sta segnalando un guasto non si accorge di niente.** L'app dei residenti è un programma separato, con file suoi: non viene ricostruita né riavviata, e non legge nemmeno quella tabella. Il salvataggio di Marelli tocca una sola riga di `pagina_pubblica`, mentre la segnalazione scrive in `segnalazioni` e nell'archivio delle foto. Il database è lo stesso, ma la modifica di una riga non blocca le scritture sulle altre tabelle.

### 6.2 Chi abita dove, e chi lo controlla

> **V3 dice che un verbale di una palazzina non deve essere visto da nessun altro, e R1 è esattamente quella pagina. Non scrivere che «c'è il controllo degli accessi»: scrivi dove sta scritto chi abita dove, chi fa la verifica e in quale momento, e che cosa succede se qualcuno prova a chiedere direttamente il documento di un'altra palazzina. Di' anche come hai provato che non funziona.**

**Dove sta scritto chi abita dove.** Nella tabella `residenze` del database: una riga per ogni coppia persona–palazzina. Chi ha due appartamenti in due palazzine ha due righe. Il ruolo (residente, dipendente, titolare) sta nella tabella `profili`.

**Chi fa la verifica.** Il database (Postgres), non l'app. Le regole sono scritte in `supabase/migrations/20261123000002_rls.sql` e Postgres le applica a ogni lettura (Row Level Security). Per i documenti la regola dice: puoi leggere una riga di `documenti` solo se la sua palazzina è fra le tue, oppure se sei dello studio. Le palazzine «tue» le calcola la funzione `palazzine_mie()`, che legge `residenze` con l'identità contenuta nel token della richiesta.

**In quale momento.** A ogni singola richiesta, non solo all'accesso. Anche i PDF stanno in un archivio privato, dentro cartelle che hanno per nome l'id della palazzina. Prima di consegnare un file, una seconda regola confronta quella cartella con `palazzine_mie()`. Il residente apre un PDF con un link firmato che dura 60 secondi, e quel link si può creare solo se la regola lo permette.

L'interfaccia non filtra niente che il database non filtri già: se la regola sparisse, l'app mostrerebbe tutto. Per questo la prova va fatta sul database.

**Se qualcuno chiede direttamente il documento di un'altra palazzina**, saltando l'app (per esempio con `curl` e il token di Maria Rossi, che abita in Via Milano):

- se chiede per id la riga di un documento di Viale Venezia, riceve `[]`, una lista vuota, come se il documento non esistesse;
- se chiede il file, riceve `404 Object not found`: l'archivio non risponde «vietato» ma «non esiste», quindi non rivela nemmeno che il file c'è;
- se chiede un link firmato per quel file, riceve un errore.

**Come ho provato che non funziona.**

- **17 test automatici** (`tests/isolamento.test.ts`) contro il database locale vero, con utenze vere di palazzine diverse. Fra gli altri: elenco dei documenti, richiesta per id, link firmato sulla propria palazzina e su un'altra, residente in due palazzine, residente che prova a caricare un documento o a segnalare un guasto in un'altra palazzina.
- **Prova che i test servono:** ho cambiato a mano la regola dei documenti in «tutti vedono tutto» (`using (true)`) e 3 test sono diventati rossi. Con la regola ripristinata, di nuovo tutti verdi.
- **Le richieste con `curl`** descritte sopra, eseguite a mano.
- **Nel browser:** un documento pubblicato dallo studio per Viale Venezia lo vede Giulia Bianchi (Venezia) e non lo vede Maria Rossi (Milano).

### 6.3 Il garage: quattro foto da 8 MB e la rete che va e viene

> **Un residente di 71 anni è nel garage, ha scattato quattro fotografie da 8 MB e la rete va e viene (V1, V2, R2). Descrivi che cosa vede sullo schermo dall'istante in cui tocca «invia», e che cosa resta sul suo telefono se la rete cade a metà. Quante fotografie arrivano allo studio?**

Premessa: il residente ha aperto l'app almeno una volta con la rete, inquadrando il QR della lettera. Da quel momento l'app si apre anche senza rete, perché il telefono conserva l'app stessa e il suo nome, codice e palazzine. In prova, con la rete spenta e l'accesso scaduto, la schermata iniziale compare in 0,1 secondi.

**Che cosa vede sullo schermo**

1. Tocca «Invia». Il pulsante diventa «Preparo le foto…»: il telefono ridisegna ogni foto con il lato lungo di 1600 px e la salva in JPEG di qualità 0,7. In prova, foto da 11,5 MB sono diventate di circa 430 KB ciascuna, il 96 % in meno. Ridisegnata, la foto perde anche la posizione GPS.
2. La segnalazione e le quattro foto vengono salvate nella memoria del telefono **prima** di qualsiasi tentativo di rete. Compare:
   - «Segnalazione salvata»
   - «Foto 0 di 4 inviate»
   - «Le foto partiranno da sole quando torna la rete. Puoi chiudere: riapri l'app quando sei di sopra.»
3. Il contatore si aggiorna da solo («Foto 2 di 4 inviate»…) e il lettore di schermo lo annuncia.
4. Quando sono arrivate tutte: «Segnalazione inviata», «Foto 4 di 4 inviate», «Lo studio l'ha ricevuta». In «Le mie segnalazioni» ogni foto ha il suo stato: «Inviata» oppure «In attesa di rete».

**Che cosa resta sul telefono se la rete cade a metà.** L'invio segue un ordine: prima la segnalazione, poi le foto una alla volta. Ogni foto confermata dal server viene segnata come inviata. Se la rete cade durante la terza foto, le prime due risultano arrivate e non si rimandano; la terza e la quarta restano sul telefono. Dal telefono non si cancella niente finché il server non ha confermato tutto.

L'app riprova da sola quando torna la rete, ogni 15 secondi finché resta aperta e a ogni apertura. Ripetere un passaggio non crea doppioni: segnalazione e foto hanno un id creato sul telefono, e il server ignora quello che ha già.

**Quante foto arrivano allo studio: tutte e 4**, anche se magari più tardi. Lo studio vede la segnalazione appena arriva il testo, con la scritta «Foto non ancora arrivate» finché non ne arriva nessuna; poi le foto compaiono man mano. C'è una condizione: sull'iPhone il browser non invia niente con l'app chiusa, quindi le foto rimaste partono quando il residente riapre l'app con la rete, «di sopra».

Due casi limite:

- se il telefono non riesce a leggere una foto (succede con alcuni formati), la toglie e lo dice, e il residente decide se inviare le altre. Non la manda così com'è, perché potrebbe contenere la posizione GPS;
- se la memoria è piena o si naviga in modalità privata, compare «Non riesco a salvare sul telefono la segnalazione» con il pulsante «Chiama lo studio».

**Come l'ho provato.** Test automatici sulla coda, compreso un invio che si interrompe a metà. In Chrome con la vista telefono: 4 foto inviate senza rete, app chiusa e riaperta con le 4 foto «In attesa di rete», poi rete di nuovo accesa: segnalazione e 4 foto arrivate in 0,5 secondi (rete locale). Ho fatto anche a mano la prova con la rete spenta da DevTools. Non l'ho provata su un telefono vero (vedi 7.5).

### 6.4 La fiera: tre minuti allo stand

> **Alla fiera (V6) sei allo stand con Marelli e un collega chiede di provare. Che cosa gli fai fare nei tre minuti in cui ti sta davanti, e che cosa arriva a Marelli di quella richiesta (R6) mentre è ancora in piedi allo stand? Di' quali pezzi del tuo lavoro devono essere finiti il 12 marzo e quali possono aspettare, tenendo conto di che cosa sono quelle settimane per lo studio (V5).**

**Che cosa gli faccio fare in tre minuti**

1. Inquadra con il suo telefono il QR stampato sullo stand e apre la pagina pubblica. È leggera (45 KB in tutto), quindi si apre anche con la rete della fiera.
2. Alla domanda «Quanti condomini amministri?» preme il suo campanello: «Fino a 50», «Da 51 a 150» oppure «Oltre 150». Compare un solo prezzo, grande, al mese. Nessuna tabella e nessun conto.
3. In «Provalo gratis» scrive nome, studio, quanti condomini amministra e telefono. Quando scrive il numero dei condomini, il campanello giusto si preme da solo. Invia e legge «Marelli ti richiama al più presto».
4. Nel tempo che resta gli faccio vedere l'app vera sul suo telefono, entrando con la lettera di un residente di prova: i documenti di una palazzina e il modulo per segnalare un guasto.

**Che cosa arriva a Marelli mentre è allo stand**

1. La richiesta si salva subito nel database.
2. Subito dopo il server manda un messaggio Telegram al telefono di Marelli, aspettando al massimo 5 secondi:
   > Nuova richiesta di prova  
   > 120 condomini  
   > Nome e telefono sono nello studio, in «Richieste di prova».
3. Marelli apre l'area dello studio, sezione «Richieste di prova», e trova nome, studio e il pulsante «Chiama».

Nome e telefono non sono nel messaggio, ed è voluto: Telegram è un servizio esterno, e lì basta sapere che c'è una richiesta nuova (vedi 7.7). A Marelli costa un tocco in più. Se Telegram non risponde, il collega vede comunque la conferma e la richiesta resta nello studio con la nota «Avviso Telegram non arrivato».

**Che cosa deve essere finito il 12 marzo:**

- la pagina pubblica online a un indirizzo vero, con testo e prezzi definitivi;
- il modulo di prova e l'avviso Telegram provati dal telefono di Marelli, con il suo bot;
- «Pagina pubblica» e «Richieste di prova» funzionanti sul telefono di Marelli;
- il QR della pagina pubblica stampato sullo stand;
- una copia dimostrativa dell'app con le 3 palazzine di esempio e le lettere di prova, separata dai dati veri.

**Che cosa può aspettare:** l'app dei residenti con i residenti veri. Il 12 marzo cade nella prima delle dodici settimane di assemblee (V5): in quei giorni nessuno in studio può distribuire 4.200 lettere né rispondere alle domande dei residenti, e nessuno vuole pulsanti nuovi prima di una votazione. Quindi o si lancia prima di metà febbraio e poi non si tocca più, o si lancia a giugno, dopo le assemblee. Visto quello che manca ancora (7.5), giugno è più realistico.

---

## 7. La relazione tecnica

### 7.1 Chi consegna

| | |
|---|---|
| **Nome e cognome** | Guido Verini |
| **Data di consegna** | 21 dicembre 2026 |
| **Repository** | https://github.com/Guidodev03/condominiumSystem |
| **Come si avvia** | `npm install && npm run setup && npm run dev` (servono Node 24 e Docker avviato: vedi README) |
| **Credenziali di prova** | `CREDENZIALI.md` nel repository |

### 7.2 In due righe, che cosa hai costruito

> **Descrivi l'applicazione come la descriveresti al cliente, senza nominare nessuna tecnologia.**

Un'app per il telefono che i residenti aprono con la lettera dello studio: vedono i verbali e i preventivi della loro palazzina e segnalano un guasto con le foto, anche dal garage senza campo. Lo studio pubblica i documenti e segue i guasti, e Marelli cambia da solo prezzi e testo della pagina dove un collega trova il suo prezzo e chiede la prova, che a Marelli arriva subito sul telefono.

### 7.3 L'architettura che hai scelto

> **Che forma ha l'applicazione: dove gira il codice, dove stanno i dati, quanti pezzi separati ci sono e come si parlano fra loro.**

Quattro pezzi. I primi due sono il codice di questo progetto: stanno nello stesso repository, ma si pubblicano separatamente.

| Pezzo | Dove gira | Che cosa fa |
|---|---|---|
| **App del Pianerottolo** (residenti e studio) | nel browser del telefono o del computer; sono solo file statici | residenti: documenti e segnalazioni. Studio: segnalazioni, documenti, residenti, pagina pubblica, richieste di prova. Sul telefono conserva l'app e la coda delle segnalazioni |
| **Vetrina** | un piccolo server Node | costruisce la pagina pubblica a ogni visita, con i prezzi del momento, e riceve il modulo di prova |
| **Supabase** | servizio gestito; per la consegna gira in locale con Docker | database con le regole di accesso, utenze, archivio privato per PDF e foto, pulizia notturna dei dati scaduti |
| **Telegram** | servizio esterno | porta l'avviso sul telefono di Marelli |

```
 Telefono del residente,            Telefono del collega
 computer dello studio                       │
          │                                  ▼
  App (file statici)              Vetrina (server Node) ──► Telegram ──► Marelli
          │ token dell'utente                │
          ▼                                  ▼
 ┌─────────────────────────── Supabase ────────────────────────────┐
 │  database con le regole · utenze · archivio privato PDF e foto  │
 └─────────────────────────────────────────────────────────────────┘
```

**Come si parlano:**

- L'app parla direttamente con Supabase, con il token di chi è entrato. Non c'è un server mio in mezzo: le regole stanno nel database.
- La vetrina legge i prezzi con la chiave pubblica e salva le richieste di prova con la chiave di servizio, che esiste solo sul server. Poi chiama Telegram.
- App e vetrina non si parlano mai. Il loro unico punto in comune è la riga `pagina_pubblica`: l'app la scrive (solo il titolare), la vetrina la legge.

> **Perché questa forma e non un'altra. Lega la risposta ai vincoli numerati della scheda: quale vincolo ha deciso per te?**

- **V4 ha deciso la divisione.** Due ritmi, due programmi. Cambiare un prezzo è un dato, non codice, quindi non serve pubblicare niente. E se cambia il codice della vetrina si ripubblica solo lei: l'app dei residenti non si tocca.
- **V8: nessun server da mantenere.** Database, utenze e file li tiene un servizio gestito, e l'app è fatta di file statici. L'unico programma acceso è la vetrina, da mettere su una piattaforma che lo tiene in piedi.
- **V3: il controllo sta nel database**, l'unico punto da cui passano tutte le richieste, anche quelle fatte senza l'app.
- **V1 e V2: un'app web installabile, non un'app da store.** Si apre con un QR, senza account né password da ricordare, e sul telefono può tenere le foto e mandarle dopo.
- **V6: la vetrina è costruita sul server.** Il prezzo è già dentro la pagina quando arriva al telefono del collega: niente caricamenti successivi e quasi niente JavaScript.
- **V7: uno studio, un'installazione.** Finché gli studi abbonati sono due o tre, la spesa è quella di due o tre installazioni e cresce con loro, non prima. Il prezzo di questa scelta è in 7.5.

### 7.4 Le scelte tecniche, una per una

#### Scelta tecnica 1 — App web installabile (PWA) con Vite e React

**Versione:** Vite 8.3.8, React 19.3.1, vite-plugin-pwa 2.0.0

**Che problema di questo cliente risolve.** I residenti, metà con più di 65 anni, entrano con un QR senza passare da uno store e senza creare un account (V1). L'app resta sul telefono e si apre anche nel garage senza rete, dove tiene le foto finché non partono (V2). Una correzione arriva da sola alla successiva apertura, senza la revisione di uno store (V8).

**Che cosa avrei usato al suo posto, e perché l'ho scartato.** Un'app nativa: va installata da uno store, ogni correzione passa da una revisione, e sarebbero due codici (iPhone e Android) in 30 ore. Next.js invece di Vite: il suo punto di forza, le pagine costruite sul server per i motori di ricerca, qui è fuori ambito e complica il funzionamento senza rete.

**Che cosa mi costa.** Sull'iPhone il browser non invia niente con l'app chiusa: le foto partono solo quando il residente la riapre. La prima apertura richiede la rete. E la cache del telefono va curata a mano: per esempio il codice dello studio e il visore PDF sono stati esclusi, perché il telefono dei residenti non li scarichi.

#### Scelta tecnica 2 — Supabase, con le regole di accesso nel database

**Versione:** Supabase CLI 3.3.0, supabase-js 2.119.2, Postgres 17

**Che problema di questo cliente risolve.** L'isolamento fra palazzine si verifica in un solo punto, anche per chi chiama l'API a mano (V3). Utenze, archivio dei file e database senza un server da mantenere (V8).

**Che cosa avrei usato al suo posto, e perché l'ho scartato.** Un server mio, con un database su un server in affitto: qualcuno dovrebbe aggiornarlo e tenerlo acceso, e in studio non c'è nessuno (V8). Supabase in cloud per la consegna: al professore servirebbero chiavi che non sono nel repository. In locale con Docker si avvia con i soli comandi del README.

**Che cosa mi costa.** Dipendo da un fornitore: regole, utenze e archivio sono scritti per Supabase, e cambiarlo vuol dire riscriverli. La sicurezza è scritta in SQL, più difficile da leggere per chi fa frontend, e va provata sul database vero: anche per i test servono Docker e Supabase accesi. Alcune cose in SQL non si fanno: per esempio i file delle foto non si possono cancellare dal database, quindi li cancella l'app dello studio quando qualcuno la apre.

#### Scelta tecnica 3 — Vetrina con Astro, costruita sul server a ogni visita

**Versione:** Astro 7.4.13, @astrojs/node 11.1.14

**Che problema di questo cliente risolve.** Marelli salva un prezzo la domenica sera e il collega lo vede alla visita successiva, senza pubblicare niente (V4, R5). La pagina arriva con il prezzo già dentro ed è leggera per il telefono allo stand (V6). Il modulo funziona anche senza JavaScript, e la chiave di servizio resta sul server.

**Che cosa avrei usato al suo posto, e perché l'ho scartato.** Astro statico, con i prezzi chiesti dal browser: il prezzo arriva in ritardo, dopo il resto della pagina. Astro statico ricostruito a ogni modifica: uno o due minuti di attesa, e una ricostruzione che può fallire la domenica sera senza che nessuno se ne accorga. L'IA proponeva di fare anche la vetrina con Vite, per avere un solo strumento; ho scelto Astro anche per impararlo.

**Che cosa mi costa.** Serve un server Node sempre acceso: non basta un hosting di file statici. Ogni visita è una lettura dal database. Ed era uno strumento nuovo per me: per esempio Astro non funziona con la variabile `VITEST`, quindi i test della vetrina avviano un server a parte.

#### Scelta tecnica 4 — Coda delle segnalazioni sul telefono e compressione delle foto

**Versione:** idb 8.0.4 (IndexedDB); compressione con il canvas del browser, senza librerie

**Che problema di questo cliente risolve.** Foto da 6–12 MB scattate dove la rete non c'è (V2), e nessuna foto persa senza che il residente lo sappia. Le foto diventano di circa 430 KB, perdono la posizione GPS e aspettano sul telefono finché il server non le conferma.

**Che cosa avrei usato al suo posto, e perché l'ho scartato.** Inviare direttamente al tocco su «Invia»: senza rete si perde tutto. Il Background Sync del browser: su iPhone non esiste. Dexie o `browser-image-compression`: più codice da scaricare per cose che il browser sa già fare.

**Che cosa mi costa.** È la parte più delicata del codice: ogni passaggio deve potersi ripetere senza doppioni, e deve girare un solo invio alla volta. In modalità privata o con la memoria piena la coda non c'è, e l'app lo dice al residente. Alcune foto, per esempio certi HEIC, il telefono non le sa ridisegnare, e vengono tolte.

#### Scelta tecnica 5 — Accesso dei residenti con il QR della lettera

**Versione:** Supabase Auth; QR generato con `qrcode` 1.5.4

**Che problema di questo cliente risolve.** Niente password da ricordare (V1): il residente inquadra il QR una volta e resta dentro. Lo studio decide chi entra, perché nessuno si può registrare da solo. Il codice segreto sta dopo il `#` del link, quindi non finisce nei log del server, e l'app lo cancella dalla barra degli indirizzi appena entra.

**Che cosa avrei usato al suo posto, e perché l'ho scartato.** Un codice via SMS: c'è un passaggio in più fra SMS e app, e ogni SMS costa (V7). Email e password: contraddicono V1.

**Che cosa mi costa.** La lettera è la chiave, e chi la trova entra. Se si perde, lo studio crea un codice nuovo (il vecchio smette di funzionare) e stampa un'altra lettera. Anche per un telefono nuovo serve la lettera.

#### Scelta tecnica 6 — Avviso a Marelli con un bot Telegram

**Versione:** Bot API di Telegram (`sendMessage`), senza librerie

**Che problema di questo cliente risolve.** La richiesta deve raggiungere Marelli la domenica sera e in piedi allo stand (R6): una notifica sul telefono che ha già in tasca.

**Che cosa avrei usato al suo posto, e perché l'ho scartato.** L'email: allo stand non la guarda. Le notifiche push del browser: sull'iPhone arrivano solo con l'app installata, e sono fragili. L'SMS: costa a ogni messaggio.

**Che cosa mi costa.** Marelli deve avere Telegram e creare un bot (i passaggi sono nel README). È un servizio esterno, quindi il messaggio non contiene nome e telefono, e Marelli deve aprire lo studio per vederli. Se Telegram non risponde, la richiesta non si perde ma l'avviso sì, e bisogna guardare «Richieste di prova».

#### Scelta tecnica 7 — Aspetto e navigazione: CSS scritto a mano e poche librerie

**Versione:** React Router 8.5.2, lucide-react 1.84.0, @radix-ui/react-dialog 1.3.1, sonner 2.0.8; caratteri Inter e Archivo serviti dall'app (@fontsource-variable 5.3)

**Che problema di questo cliente risolve.** Due pubblici diversi. Per i residenti: testo da 20 px, pulsanti alti almeno 56 px, sempre una parola accanto all'icona, nessun menu nascosto (V1). Per lo studio: un'area più fitta, da computer. Colori e misure sono definiti in un solo punto, e il codice dello studio non arriva sul telefono dei residenti.

**Che cosa avrei usato al suo posto, e perché l'ho scartato.** Tailwind e shadcn, usati dal modello grafico che ho preso come riferimento per lo studio: avrebbero affiancato un secondo sistema di stile a quello che c'era già e obbligato a riscrivere tutte le schermate. Un kit completo di componenti: molto codice per poche schermate.

**Che cosa mi costa.** Più CSS da mantenere, e la coerenza dipende dalla disciplina, perché non ci sono componenti pronti. Ogni stato (caricamento, lista vuota, errore) è stato disegnato a parte.

#### Scelta tecnica 8 — Visore PDF dentro l'app, con pdf.js in versione «legacy»

**Versione:** pdfjs-dist 6.5.438

**Che problema di questo cliente risolve.** Il residente legge il verbale in un pannello dentro l'app, senza uscirne. Il visore del browser dentro un riquadro non funziona sul telefono: Android non lo mostra, l'iPhone mostra solo la prima pagina. Ho scelto la versione «legacy» pensando ai telefoni vecchi dei residenti anziani.

**Che cosa avrei usato al suo posto, e perché l'ho scartato.** Aprire il PDF in un'altra scheda, come proponeva all'inizio l'IA: il residente esce dall'app.

**Che cosa mi costa.** 1,8 MB da scaricare alla prima apertura di un documento; poi restano sul telefono. Anche la versione legacy chiede browser recenti (Chrome 125+, Safari 18+): per gli altri c'è il pulsante «Apri nel telefono».

### 7.5 Quello che non hai fatto

> **Che cosa, fra le richieste della scheda, è rimasto fuori o abbozzato, e perché.**

- **Non è online.** Tutto gira in locale, come la scheda permette. I link e i QR delle lettere portano a `localhost`, quindi l'app dei residenti non l'ho provata su un telefono vero, solo nella vista telefono di Chrome.
- **Un solo studio.** Le tabelle non sanno a quale studio appartengono: per far provare un collega serve un'altra installazione.
- **Alcune modifiche passano ancora dal pannello di Supabase.** Dall'app lo studio aggiunge palazzine e residenti, stampa le lettere, cambia le palazzine di un residente e crea un codice nuovo; il titolare aggiunge e toglie i dipendenti. Dal pannello restano: cambiare o togliere una palazzina (toglierla cancellerebbe anche documenti e segnalazioni), correggere un nome e cancellare i dati di un collega.
- **Le email di invito dei dipendenti le ho provate solo in locale**, dove arrivano in Mailpit. Online serve un servizio di invio email (SMTP): quello incluso in Supabase è solo per le prove.
- **iPhone:** le foto partono solo con l'app aperta.
- **I documenti non si aprono senza rete.**
- **Il modulo di prova non ha protezioni** contro chi manda molte richieste false.
- **Telegram** è stato provato solo con un server finto nei test, non con un bot vero.
- **Privacy:** le informative sono una bozza, non un parere legale. In `docs/gdpr.md` c'è l'elenco di cosa manca prima di usare dati veri.

Ho aggiunto tre cose che la scheda non chiedeva:

- una seconda pagina pubblica, l'informativa sulla privacy, che la legge richiede;
- nello studio, «Richieste di prova»: senza, con Telegram spento nessuno avrebbe visto le richieste;
- la «Panoramica», cioè quanti guasti aspettano e da quanto.

> **Se il cliente domani chiedesse il doppio degli utenti, o una funzione in più, dove si rompe per primo quello che hai costruito?**

- **Il doppio dei residenti, stesso studio:** il database regge. Si rompe prima il lavoro dello studio, perché residenti e lettere si aggiungono uno per uno: non c'è un caricamento da elenco, per esempio da un foglio di calcolo. Poi la schermata «Segnalazioni» dello studio, che carica tutte insieme le segnalazioni non chiuse, senza dividerle in pagine: oltre 1000 Supabase le taglia senza avvisare.
- **Un secondo studio**, cioè proprio quello che Marelli vuole vendere: è il primo limite vero. Per il database «dello studio» vuol dire «di tutto», quindi se due studi stessero nello stesso database Sara vedrebbe le palazzine dell'altro. Servirebbe l'indicazione dello studio in ogni tabella e in ogni regola, oppure un'installazione per studio, con ogni aggiornamento da ripetere per ciascuna.
- **Una funzione in più**, per esempio lo storico delle assemblee, costerebbe poco: i dati ci sono già e la regola per palazzina resta valida. È l'app che oggi mostra solo l'ultima assemblea.

### 7.6 Il lavoro con gli strumenti di AI generativa

> **Quali strumenti o modelli hai usato, e per quali parti del lavoro.**

Ho usato Claude Code, con il modello Claude Opus 5.5, dentro VS Code, per tutto il progetto, con un metodo deciso all'inizio: *augmented coding* in pair programming.

- **L'IA ha fatto da *driver*:** ha analizzato la scheda, ha proposto la progettazione e il piano (in `docs/superpowers/`), ha scritto il codice e i test e ha controllato le schermate nel browser con degli script.
- **Io ho fatto da *navigator*:** non ho scritto codice. Ho scelto fra le alternative, ho rivisto ogni modifica, ho fatto le prove a mano e i commit.

Regole fisse: prima il test che fallisce, poi il codice; mai cancellare o indebolire un test per farlo passare; versioni e API verificate sulla documentazione. Ogni sessione è annotata in `docs/registro-ia.md`, con quello che ha fatto l'IA, quello che ho deciso o rifiutato io e gli errori trovati.

> **Una decisione che hai preso contro il suggerimento dello strumento, e il motivo.**

La conferma che legge il collega dopo aver chiesto la prova. Nella progettazione l'IA aveva scritto «Marelli ti richiama oggi», prendendolo dalla scheda («nella stessa giornata»). L'ho cambiata in **«Marelli ti richiama al più presto»**: a chi scrive la domenica sera, «oggi» promette una chiamata entro poche ore. Un collega che non viene richiamato quando gli è stato promesso non si rifà vivo.

Altre decisioni, più piccole:

- Astro per la vetrina, invece di fare tutto con Vite;
- il PDF in un pannello dentro l'app, invece che in un'altra scheda;
- sul telefono, lo studio ha un menu a scomparsa, invece della barra in basso proposta dall'IA.

> **Un punto in cui lo strumento ti ha portato fuori strada: come te ne sei accorto e quanto ti è costato accorgertene.**

Il piano scritto dall'IA diceva di rimandare la segnalazione con un *upsert*, cioè «inserisci, o aggiorna se esiste già». Prima di scrivere il codice l'abbiamo provato con uno script sul database vero, con l'utenza di Maria Rossi. Al secondo tentativo il database rifiutava (errore `42501`), perché un residente non ha il permesso di modificare una segnalazione. Dopo un invio interrotto a metà, la coda si sarebbe bloccata per sempre: proprio la foto persa senza che il residente se ne accorga, che la progettazione indicava come fallimento.

La correzione è `ignoreDuplicates`, cioè «inserisci, e se c'è già non fare niente». Accorgersene è costato uno script di poche righe, perché la regola era provare ogni API sul sistema vero prima di usarla. Scoperto con un telefono vero in un garage, sarebbe costato le foto dei residenti. L'errore più costoso, invece, l'abbiamo scoperto tardi: è in 7.9.

> **Che cosa hai verificato a mano prima di tenere il codice generato: prove eseguite, documentazione letta, versioni controllate.**

- **Versioni:** ogni libreria è stata controllata sul registro npm (`npm view`) e installata con la versione esatta. Ho verificato le compatibilità fra vite-plugin-pwa 2.0 e Vite 8 e fra @astrojs/node 11 e Astro 7.
- **Documentazione letta:**
  - le FAQ di pdf.js, per i browser supportati dalla versione legacy;
  - l'output reale di `supabase status`, per i nomi delle chiavi;
  - il codice di supabase-js sul rinnovo dell'accesso: senza rete può aspettare fino a 30 secondi, per questo la schermata iniziale non lo aspetta.
- **Test:** 356 automatici, scritti prima del codice. Due prove di sabotaggio per vedere che i test servono davvero:
  - regola dei documenti aperta a tutti → 3 test rossi;
  - tolto il salvataggio delle foto già inviate → 2 test rossi.
- **Prove a mano:**
  - le richieste `curl` della domanda 6.2;
  - il QR, con la sessione che resta aperta dopo il ricaricamento;
  - il menu dello studio a 390 px;
  - 4 foto vere inviate con la rete spenta da DevTools;
  - il README seguito alla lettera su una copia pulita del progetto, senza `node_modules` né `.env`.
- **Errori dell'IA trovati così, e annotati nel registro.** Per esempio:
  - email cercate in maiuscolo, mentre Supabase le salva in minuscolo;
  - il codice dello studio che finiva nella cache del telefono dei residenti;
  - una voce del menu che il lettore di schermo avrebbe letto «Segnalazioni3», senza spazio fra nome e numero.

### 7.7 Dati, persone, dispositivi

> **Dove finiscono i dati del cliente e chi li può leggere. Se escono dalla sua rete o dal suo dispositivo, dillo e spiega perché va bene.**

- **Dove:** in Supabase stanno il database, le utenze e i file (PDF e foto in due archivi privati). Oggi è tutto in locale, sul computer, dentro Docker. In produzione i dati escono dalla rete dello studio e vanno sui server di Supabase. Va bene perché in studio nessuno può tenere un server (V8), a patto di scegliere server nell'Unione europea e di firmare l'accordo sul trattamento dei dati (art. 28 GDPR), come annotato in `docs/gdpr.md`.
- **Chi legge cosa:**
  - il residente, solo i documenti delle sue palazzine e le sue segnalazioni;
  - lo studio, tutto;
  - la pagina pubblica, la modifica solo il titolare;
  - chi visita la vetrina, legge solo testo e prezzi;
  - le richieste di prova, le legge solo lo studio.

  Lo decide il database (6.2).
- **Sul telefono del residente** restano nome, codice, palazzine e le segnalazioni non ancora inviate. Prima di partire, le foto perdono la posizione GPS.
- **A Telegram** arriva solo il numero dei condomini.
- **Nessun sito terzo:** i caratteri li serve l'app stessa e non Google, e non ci sono cookie di tracciamento.
- **Scadenze:** ogni notte il database cancella le segnalazioni chiuse da più di 24 mesi e le richieste di prova più vecchie di 12 mesi. Dallo studio si possono scaricare o cancellare i dati di un residente.

> **Su che cosa l'hai provata davvero: dispositivi, dimensioni di schermo, browser o sistemi operativi, e con quali numeri.**

- **Browser e schermi:** Chrome su macOS, con la vista telefono a 390×844 e lo schermo del computer a 820, 1440 e 1470 px. Molte prove le ha fatte uno script, con Chrome senza finestra.
- **Non provata** su un telefono vero né su Safari, perché i link portano a `localhost`. Dopo la pubblicazione è la prima cosa da controllare.
- **Numeri:**
  - 3 palazzine, 6 residenti (uno in due palazzine), 2 persone dello studio, 9 PDF;
  - 43 segnalazioni finte per il grafico della «Panoramica»;
  - foto da 11,5 MB (4000×3000) ridotte a circa 430 KB;
  - 4 foto da 2,9 MB arrivate in 1,5 secondi al ritorno della rete (rete locale);
  - 356 test automatici.

> **Accessibilità e prestazioni: una cosa che hai misurato o verificato, con il risultato.**

- **Vetrina, misurata con Lighthouse** in modalità telefono sulla versione compilata: **100** in prestazioni e **100** in accessibilità. Pesa 45 KB in tutto e il contenuto principale compare in 0,6 secondi.
- **App dei residenti:**
  - testo base da 20 px, pulsanti alti almeno 56 px, focus giallo ben visibile, icone sempre con testo;
  - i test controllano cosa legge il lettore di schermo e dove va il focus dopo ogni azione;
  - senza rete, la schermata iniziale si apre in 0,1 secondi;
  - alla prima apertura il telefono scarica 13 file, circa 510 KB, senza pdf.js e senza il codice dello studio.

### 7.8 La consegna al cliente

> **Come questa applicazione arriva a chi la deve usare: che cosa deve fare il cliente per averla davanti, chi la tiene in piedi, che cosa succede quando esce una correzione.**

Oggi l'applicazione non è pubblicata. Questi sono i passi previsti, non ancora provati:

1. Si crea un progetto Supabase con server nell'Unione europea, si applicano le migrazioni del repository, si crea l'utenza del titolare e si configura un servizio di invio email (SMTP). I dipendenti li aggiunge poi il titolare da «Dipendenti»: ricevono un'email per scegliere la password.
2. L'app, fatta di file statici, va su un hosting con HTTPS. La vetrina, un server Node, va su una piattaforma che la tiene accesa. Le chiavi, compresa quella di Telegram, si scrivono nelle impostazioni della piattaforma, non nel codice.
3. Marelli crea il suo bot Telegram, seguendo i passaggi del README.
4. Ai residenti lo studio consegna la lettera con il QR, stampata da «Residenti». Il residente la inquadra una volta, con la rete, e può aggiungere l'app alla schermata Home. Allo studio bastano indirizzo, email e password.

**Chi la tiene in piedi.** I fornitori, cioè Supabase e l'hosting: in studio nessuno deve occuparsi di computer (V8). Prezzi, testi, documenti e lettere li gestisce lo studio dall'app. Aggiornamenti delle librerie e correzioni richiedono uno sviluppatore, e si possono raccogliere nei mesi lontani dalle assemblee.

**Quando esce una correzione:**

- **vetrina:** si ripubblica solo lei, e l'app dei residenti non si tocca. Testi e prezzi non sono correzioni: li cambia Marelli;
- **app:** si pubblicano i file nuovi, e ogni telefono prende da solo la versione nuova alla prima apertura con la rete. Le versioni nuove escono fuori dalle dodici settimane di assemblee (V4, V5);
- **database:** le modifiche sono migrazioni numerate nel repository, applicate in ordine.

La pubblicazione automatica non c'è ancora: oggi ogni pubblicazione è un lavoro a mano.

### 7.9 Con il senno di oggi

> **La cosa che rifaresti diversamente, e perché allora sembrava sensata.**

**Le prove senza rete partivano sempre dal modulo già aperto.** Il piano diceva di provare la coda così: aprire «Segnala un guasto», spegnere la rete, inviare 4 foto, riaccendere. I test automatici e la prova a mano facevano questo, ed erano verdi. Ma il residente della scheda è nel garage *prima* di aprire l'app. Aprendola senza rete vedeva la pagina di benvenuto come se non fosse mai entrato, e «Segnala un guasto» diceva «Manca la rete».

Ce ne siamo accorti rileggendo la domanda del garage, il 20 dicembre, quasi un mese dopo la progettazione. È servita una sessione intera di lavoro:

- 18 test nuovi, 10 dei quali rossi;
- un modulo che ricorda sul telefono profilo e palazzine;
- l'informativa aggiornata.

**Perché allora sembrava sensato:** lavoravamo con il TDD, a piccoli passi e un pezzo alla volta, e il pezzo da provare era la coda. Partire dal modulo aperto isolava proprio quella. Ogni pezzo era verde, ma nessuno provava il percorso intero della persona.

**Che cosa farei diversamente:** fin dal primo giorno, una prova per ogni storia della scheda (la domenica sera, il garage, la fiera), che parta da dove si trova davvero la persona: telefono in tasca, app chiusa, niente rete. Solo dopo, i test dei singoli pezzi.
