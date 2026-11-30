import type { Profilo } from '../../lib/accesso';

// I due pulsanti grandi; le pagine arrivano con le task 4 (documenti) e 6 (segnalazioni).
export default function HomeResidente({ profilo }: { profilo: Profilo }) {
  return (
    <main>
      <h1>Buongiorno, {profilo.nome}</h1>
      <div className="pila">
        <a className="pulsante grande" href="/documenti">📄 I documenti della mia palazzina</a>
        <a className="pulsante grande" href="/segnala">📷 Segnala un guasto</a>
      </div>
    </main>
  );
}
