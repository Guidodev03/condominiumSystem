import { Route, Routes, Link } from 'react-router';
import type { Profilo } from '../../lib/accesso';
import Documenti from './Documenti';

// I due pulsanti grandi; «Segnala un guasto» arriva con la task 6.
function Inizio({ profilo }: { profilo: Profilo }) {
  return (
    <main>
      <h1>Buongiorno, {profilo.nome}</h1>
      <div className="pila">
        <Link className="pulsante grande" to="/documenti">📄 I documenti della mia palazzina</Link>
        <Link className="pulsante grande" to="/segnala">📷 Segnala un guasto</Link>
      </div>
    </main>
  );
}

export default function HomeResidente({ profilo }: { profilo: Profilo }) {
  return (
    <Routes>
      <Route path="documenti" element={<Documenti />} />
      <Route path="*" element={<Inizio profilo={profilo} />} />
    </Routes>
  );
}
