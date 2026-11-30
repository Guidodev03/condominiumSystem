import type { Profilo } from '../../lib/accesso';
import { supabase } from '../../lib/supabase';

// Area dello studio: segnalazioni, documenti e codici arrivano con la task 7.
export default function HomeStudio({ profilo }: { profilo: Profilo }) {
  return (
    <>
      <header className="intestazione">
        <strong>Studio · {profilo.nome}</strong>
        <button onClick={() => supabase.auth.signOut()}>Esci</button>
      </header>
      <main>
        <h1>Area studio</h1>
        <p>Ruolo: {profilo.ruolo}</p>
      </main>
    </>
  );
}
