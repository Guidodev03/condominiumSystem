# Il Pianerottolo

Due applicazioni e un solo database (Scheda progetto 03, Studio Marelli & Bonetti):

- **PWA** (`apps/pianerottolo`, Vite + React): i residenti leggono i documenti dell'ultima assemblea e segnalano i guasti con le foto; lo studio li gestisce.
- **Vetrina** (`apps/vetrina`, Astro): la pagina pubblica con i prezzi e la richiesta di prova gratuita.
- **Supabase** (`supabase/`): database, accessi e file. Gira in locale con Docker.

## Requisiti

- Node.js 24: `node -v`
- Docker avviato (Docker Desktop o OrbStack): `docker info` non deve dare errori
- Porte libere: 5173, 4321 e da 54320 a 54329

Non servono account né chiavi.

## Avvio

```bash
npm install
npm run setup   # avvia Supabase, crea il database con i dati di prova e i file .env
npm run dev     # avvia le due applicazioni; si ferma con Ctrl+C
```

La prima volta `npm run setup` scarica le immagini Docker: può volerci qualche minuto.

| Cosa | Indirizzo |
|---|---|
| Vetrina | http://localhost:4321 |
| Studio | http://localhost:5173/studio/login |
| Residenti | con i link di [CREDENZIALI.md](CREDENZIALI.md) |
| Database (Supabase Studio) | http://localhost:54323 |
| Email di prova (Mailpit) | http://localhost:54324 |

Link dei residenti, email e password sono in [CREDENZIALI.md](CREDENZIALI.md).

In locale nessuna email esce dal computer: gli inviti dei dipendenti arrivano in Mailpit.

## Cosa provare

1. **Residente.** Apri il link di Maria Rossi (ROSSI01), con la vista telefono del browser: vede solo i documenti di Via Milano 12. Con «Segnala un guasto» manda una descrizione e fino a 6 foto.
2. **Studio.** In una finestra in incognito entra come Sara: la «Panoramica» mostra quanti guasti aspettano. In «Segnalazioni» trova quella nuova, la prende in carico e pubblica un documento. In «Residenti» aggiunge una palazzina o un residente nuovo e stampa la sua lettera con il QR, oppure ne cambia le palazzine.
3. **Titolare.** Entra come Giancarlo, apri «Pagina pubblica», cambia un prezzo e salva. Ricarica la vetrina: il prezzo è già quello nuovo.
4. **Collega.** Nella vetrina premi la tua fascia, poi compila «Provalo gratis». La richiesta compare nello studio, in «Richieste di prova».
5. **Dipendente nuovo.** Come Giancarlo apri «Dipendenti» e aggiungi una persona con un'email qualsiasi. Apri Mailpit, poi il pulsante dell'email: scegli una password (almeno 10 caratteri) ed entri come lei. Nel suo menu «Dipendenti» non c'è. Con «Rimuovi» il titolare la toglie e lei non entra più.

Per vedere la «Panoramica» con il grafico pieno: `npm run guasti-demo` aggiunge segnalazioni finte (senza foto) sulle ultime 8 settimane; `npm run guasti-demo -- --togli` le cancella.

Residenti e studio usano lo stesso indirizzo: per tenerli aperti insieme serve una finestra in incognito, altrimenti il secondo accesso sostituisce il primo.

### Senza rete

1. Entra come Maria Rossi e apri «Segnala un guasto».
2. Negli strumenti di sviluppo del browser: Network → Offline.
3. Invia la segnalazione con 4 foto: compare «Segnalazione salvata», «Foto 0 di 4 inviate». In «Le mie segnalazioni» ogni foto è «In attesa di rete».
4. Torna Online: entro 15 secondi le foto partono da sole.

L'app che si apre anche da chiusa senza rete funziona solo con la versione compilata. Ferma `npm run dev`, poi:

```bash
npm run build -w apps/pianerottolo
npm run preview -w apps/pianerottolo
```

## Test

```bash
npm test
```

Supabase deve essere avviato. I test di integrazione parlano con il database vero, anche per verificare che un residente non legga i documenti di un'altra palazzina. Girano un file alla volta, perché usano tutti lo stesso database; il test dell'invito legge l'email in Mailpit. Alcuni contano i dati di prova: se hai pubblicato documenti o creato nuovi codici, prima lancia `npm run reset`.

## Privacy

Le informative sono su http://localhost:5173/privacy (residenti) e http://localhost:4321/privacy (colleghi). Registro dei trattamenti, tempi di conservazione e cosa manca prima di usare dati veri: [docs/gdpr.md](docs/gdpr.md).

Chi ha già un database locale applica la novità senza perdere i dati con `npx supabase migration up`.

## Avviso su Telegram (facoltativo)

L'avviso contiene solo il numero di condomini: nome e telefono si leggono nello studio.

Senza configurarlo tutto funziona: la richiesta si salva e compare in «Richieste di prova» con la nota «Avviso Telegram non arrivato».

1. Su Telegram scrivi a `@BotFather`, manda `/newbot` e copia il token.
2. Apri la chat con il tuo nuovo bot e mandagli un messaggio qualsiasi.
3. Apri `https://api.telegram.org/bot<TOKEN>/getUpdates` e copia il numero in `"chat":{"id":…}`.
4. In `apps/vetrina/.env` compila `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID`.
5. Riavvia `npm run dev` e manda una richiesta dalla vetrina.

## Altri comandi

| Comando | Cosa fa |
|---|---|
| `npm run reset` | cancella tutto e rimette i dati di prova |
| `npx supabase stop` | ferma Supabase e conserva i dati |
| `npx supabase start` | lo riavvia |
| `npm run env` | riscrive i file `.env` (conserva Telegram) |

## Se qualcosa non va

- **`Cannot connect to the Docker daemon`**: avvia Docker e rilancia `npm run setup`.
- **`port is already allocated`**: un altro programma, o un altro progetto Supabase, usa le stesse porte. Fermalo e riprova.
- **L'app dice che manca la rete, ma la rete c'è**: Supabase è fermo, lancia `npx supabase start`.
- **Dopo un aggiornamento del progetto l'invito non arriva o la password viene rifiutata**: applica le migrazioni con `npx supabase migration up`, poi riavvia Supabase (`npx supabase stop` e `npx supabase start`) perché legga `supabase/config.toml`. I dati restano.

## Limiti della versione locale

I link e i QR portano a `localhost`, quindi la PWA si prova con la vista telefono del browser e non da un telefono vero.

## Documentazione

- [Relazione tecnica](docs/relazione.md), anche in [PDF](docs/relazione.pdf)
- [Progettazione](docs/superpowers/specs/2026-11-23-pianerottolo-design.md) e [piano](docs/superpowers/plans/2026-11-23-pianerottolo.md)
- [Registro IA](docs/registro-ia.md): cosa ha fatto l'IA, cosa ha deciso l'utente, gli errori trovati
