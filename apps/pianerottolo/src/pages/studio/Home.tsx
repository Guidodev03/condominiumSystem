import type { Profilo } from '../../lib/accesso';

// Pagina provvisoria dentro LayoutStudio: segnalazioni, documenti e codici arrivano con la task 7.
export default function HomeStudio({ profilo }: { profilo: Profilo }) {
  return (
    <>
      <h1>Buongiorno, {profilo.nome}</h1>
      <section className="scheda">
        <p>Le sezioni del menu arrivano nelle prossime task.</p>
      </section>
    </>
  );
}
