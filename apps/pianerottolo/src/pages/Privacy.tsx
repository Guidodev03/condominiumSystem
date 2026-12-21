import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';

/** Informativa per i residenti (art. 13). I tempi sono gli stessi di applica_scadenze() nel database. */
export default function Privacy() {
  return (
    <main className="privacy">
      <Link className="pulsante secondario" to="/"><ArrowLeft aria-hidden="true" size={22} /> Torna all'inizio</Link>
      <h1>I vostri dati</h1>
      <p>Qui trovate quali dati usa Il Pianerottolo, perché, e cosa potete chiedere.</p>

      <h2>Chi li usa</h2>
      <p>Il titolare dei dati è il vostro condominio. Lo Studio Marelli &amp; Bonetti, che lo amministra, li tratta per suo conto.</p>
      <p>Telefono: <a href="tel:+390301234567">030 1234567</a>. Email per la privacy: [da completare].</p>

      <h2>Quali dati</h2>
      <ul>
        <li>Nome, codice residente e palazzina.</li>
        <li>Le segnalazioni: il testo, le foto, la data e lo stato.</li>
        <li>I dati tecnici dell'accesso, per esempio quando siete entrati.</li>
      </ul>
      <p>Prima dell'invio il telefono toglie dalle foto la posizione in cui sono state scattate. Nelle foto non inquadrate persone, se potete.</p>

      <h2>Perché</h2>
      <ul>
        <li>Per farvi leggere verbali e preventivi e far riparare i guasti: serve ad amministrare il condominio, come prevede la legge.</li>
        <li>Per proteggere l'accesso: è un interesse legittimo del condominio e dei residenti.</li>
      </ul>
      <p>Usare l'app non è obbligatorio: potete sempre telefonare allo studio. Non facciamo pubblicità e nessuna decisione è presa da un computer.</p>

      <h2>Chi li vede</h2>
      <p>Le vostre segnalazioni le vedono solo le persone dello studio, non i vicini. I dati sono conservati dal fornitore del servizio informatico, Supabase [paese dei server da completare].</p>

      <h2>Per quanto tempo</h2>
      <ul>
        <li>Nome e accesso: finché abitate nella palazzina o ci chiedete di cancellarli.</li>
        <li>Segnalazioni e foto: 24 mesi dopo la chiusura del guasto.</li>
        <li>Verbali e preventivi: per il tempo richiesto dalla gestione del condominio.</li>
      </ul>

      <h2>Cosa resta sul telefono</h2>
      <p>Il telefono ricorda che siete entrati, il vostro nome, il codice e la palazzina, e conserva le foto finché non sono partite. Serve a far funzionare l'app anche senza rete. Non ci sono cookie pubblicitari o di controllo.</p>

      <h2>Cosa potete chiedere</h2>
      <p>Una copia dei vostri dati, di correggerli, di cancellarli, di limitarne l'uso o di opporvi. Basta telefonare allo studio: rispondiamo entro un mese.</p>
      <p>Se pensate che i vostri dati siano usati male, potete rivolgervi al <a href="https://www.garanteprivacy.it">Garante per la protezione dei dati personali</a>.</p>
      <p className="aiuto">Aggiornata il 20 dicembre 2026.</p>
    </main>
  );
}
