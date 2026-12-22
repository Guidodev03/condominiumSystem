# Privacy e GDPR

Documento di lavoro per un progetto didattico. **Non è un parere legale:** prima di usare l'app con residenti veri va rivisto da un professionista.

## Registro dei trattamenti (art. 30)

| Trattamento | Persone | Dati | Perché (base giuridica, da confermare) | Per quanto tempo |
|---|---|---|---|---|
| Accesso dei residenti | residenti | nome, codice, palazzine, dati tecnici dell'accesso | amministrare il condominio; sicurezza (legittimo interesse) | finché abitano lì o chiedono la cancellazione |
| Segnalazioni di guasti | residenti | testo, foto, date, stato | amministrare il condominio | 24 mesi dalla chiusura |
| Verbali e preventivi | condomini nominati nei PDF | contenuto dei documenti | obblighi di legge del condominio | da definire: nessuna cancellazione automatica |
| Richieste di prova | colleghi amministratori | nome, studio, numero di condomini, telefono | passi prima di un contratto (art. 6.1.b) | 12 mesi dalla richiesta |
| Accesso dello studio | dipendenti e titolare | nome, email, ruolo, dati tecnici dell'accesso | rapporto di lavoro | finché lavorano nello studio: quando il titolare li toglie da «Dipendenti» l'account si cancella subito |

**Fornitori:** Supabase (database, accessi, file), chi ospiterà la vetrina e, online, il servizio che manda le email di invito ai dipendenti. Telegram riceve solo un avviso con il numero di condomini.

I 24 e i 12 mesi sono una scelta del progetto, non un numero scritto nella legge. Stanno in `applica_scadenze()`, nelle due informative e qui: si cambiano insieme.

## Misure già attive

- **Isolamento:** ogni residente legge solo i documenti delle sue palazzine e le sue segnalazioni. Lo controlla il database (RLS), con test automatici.
- **Minimizzazione:** le foto sono ridisegnate sul telefono e perdono la posizione GPS. Se il telefono non ci riesce, la foto non parte.
- **Sul telefono del residente** restano nome, codice e palazzine, per usare l'app senza rete. Si cancellano quando l'accesso non vale più, per esempio con un codice nuovo, appena il telefono torna in rete.
- **Scadenze:** ogni notte alle 3 (UTC) `pg_cron` cancella quello che è scaduto.
- **Password dello studio:** ogni persona sceglie la sua dal link dell'email di invito, che vale un'ora e una volta sola. Nessuno la conosce, nemmeno il titolare. Almeno 10 caratteri, controllati anche da Supabase Auth.
- **Niente tracciamento:** nessun cookie di profilazione, nessun contenuto da altri siti. Per questo non c'è un banner.

**Come spariscono le foto.** Supabase non permette di eliminare i file in SQL. Il database toglie subito la riga e mette la foto in `file_da_cancellare`; il file viene eliminato quando qualcuno dello studio apre l'app. Se nessuno la apre, il file resta, ma i residenti non possono vederlo.

## Se una persona chiede qualcosa

Si risponde entro un mese. Prima si verifica che sia davvero lei.

| Richiesta | Cosa fare |
|---|---|
| Copia dei dati (residente) | «Residenti» → «Dati» → «Scarica i dati». Il file non contiene i dati tecnici dell'accesso né i PDF in cui la persona è nominata |
| Cancellazione (residente) | «Residenti» → «Dati» → «Cancella residente», solo il titolare. I guasti restano senza nome, testo e foto |
| Cancellazione (dipendente che lascia lo studio) | «Dipendenti» → «Rimuovi», solo il titolare. I documenti che ha pubblicato restano, senza il suo nome |
| Correzione del nome | dal pannello Supabase, tabella `profili` |
| Copia o cancellazione (collega) | dal pannello Supabase, tabella `richieste_prova` |

La cancellazione non tocca i verbali già pubblicati, il registro tecnico degli accessi di Supabase Auth, i backup del fornitore e le foto non ancora inviate rimaste sul telefono della persona.

## Se c'è una violazione dei dati

1. Fermare il problema, per esempio con un nuovo codice per il residente coinvolto.
2. Scrivere cosa è successo, quando, quali dati e quante persone.
3. Avvisare il Garante entro 72 ore da quando lo si scopre, salvo che il rischio sia improbabile (art. 33).
4. Se il rischio per le persone è alto, avvisare anche loro (art. 34).

## Da fare prima di usare dati veri

- [ ] Confermare i ruoli: nell'informativa il titolare è il condominio e lo studio tratta i dati per suo conto.
- [ ] Confermare basi giuridiche e tempi, compresi quelli di verbali e preventivi.
- [ ] Completare i campi «[da completare]»: indirizzo, partita IVA, email, paese dei server.
- [ ] Firmare l'accordo sul trattamento dei dati (art. 28) con Supabase e con chi ospita la vetrina, e scegliere server nell'UE.
- [ ] Valutare se servono una valutazione d'impatto (DPIA) e un responsabile della protezione dei dati (DPO).
- [ ] Allegare l'informativa alla lettera con il QR.
- [ ] Usare password vere e diverse per lo studio, meglio con la verifica in due passaggi.
- [ ] Configurare in Supabase un servizio di invio email (SMTP) per gli inviti: quello incluso serve solo per le prove. Anche con lui va firmato l'accordo art. 28.
- [ ] Controllare che `pg_cron` sia attivo nel progetto Supabase online.
