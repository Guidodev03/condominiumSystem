import { useEffect } from 'react';
import { Camera, ClipboardList, FileText } from 'lucide-react';
import { Route, Routes, Link } from 'react-router';
import type { Profilo } from '../../lib/accesso';
import { avviaSincronizzazione } from '../../lib/coda';
import { caricaPalazzineMie } from '../../lib/segnalazioni';
import { supabase } from '../../lib/supabase';
import Documenti from './Documenti';
import Segnala from './Segnala';
import MieSegnalazioni from './MieSegnalazioni';

function Inizio({ profilo }: { profilo: Profilo }) {
  return (
    <main>
      <h1>Buongiorno, {profilo.nome}</h1>
      <div className="pila">
        <Link className="pulsante grande" to="/documenti"><FileText aria-hidden="true" size={28} /> I documenti della mia palazzina</Link>
        <Link className="pulsante grande" to="/segnala"><Camera aria-hidden="true" size={28} /> Segnala un guasto</Link>
        <Link className="pulsante secondario" to="/segnalazioni"><ClipboardList aria-hidden="true" size={24} /> Le mie segnalazioni</Link>
      </div>
      <p className="nota-privacy"><Link to="/privacy">Come usiamo i vostri dati</Link></p>
    </main>
  );
}

export default function HomeResidente({ profilo }: { profilo: Profilo }) {
  // Una sola volta dopo il login: le foto in coda partono da sole, in qualunque pagina.
  useEffect(() => avviaSincronizzazione(supabase), []);
  // Si salvano le palazzine adesso che forse c'è rete: «Segnala» serve in garage, dove non c'è.
  useEffect(() => {
    caricaPalazzineMie().catch(() => {});
  }, [profilo.user_id]);

  return (
    <Routes>
      <Route path="documenti" element={<Documenti />} />
      <Route path="segnala" element={<Segnala />} />
      <Route path="segnalazioni" element={<MieSegnalazioni />} />
      <Route path="*" element={<Inizio profilo={profilo} />} />
    </Routes>
  );
}
