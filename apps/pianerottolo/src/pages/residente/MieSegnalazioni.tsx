import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Clock } from 'lucide-react';
import { Link } from 'react-router';
import { elencoCoda, type SegnalazioneInCoda } from '../../lib/coda';
import { caricaMieSegnalazioni, etichettaStato, type Segnalazione } from '../../lib/segnalazioni';

const giorno = (iso: string) => new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * Le segnalazioni del residente: quelle arrivate allo studio (con lo stato) e quelle
 * ancora sul telefono (con lo stato di ogni foto). Senza rete si vedono almeno le seconde.
 */
export default function MieSegnalazioni() {
  const [server, setServer] = useState<Segnalazione[] | null>(null);
  const [senzaRete, setSenzaRete] = useState(false);
  const [coda, setCoda] = useState<SegnalazioneInCoda[]>([]);

  useEffect(() => {
    let attivo = true;
    const aggiorna = async () => {
      const inCoda = await elencoCoda().catch(() => []);
      if (attivo) setCoda(inCoda);
      try {
        const arrivate = await caricaMieSegnalazioni();
        if (!attivo) return;
        setServer(arrivate);
        setSenzaRete(false);
      } catch {
        if (attivo) setSenzaRete(true);
      }
    };
    aggiorna();
    const timer = setInterval(aggiorna, 5000);
    return () => {
      attivo = false;
      clearInterval(timer);
    };
  }, []);

  const inCodaPerId = new Map(coda.map((v) => [v.id, v]));
  // Quelle ancora mai arrivate al server (non ancora create) vanno in cima.
  const soloSulTelefono = coda.filter((v) => !server?.some((s) => s.id === v.id));

  return (
    <main>
      <Link className="pulsante secondario" to="/"><ArrowLeft aria-hidden="true" size={22} /> Torna all'inizio</Link>
      <h1>Le mie segnalazioni</h1>

      {senzaRete && <p className="avviso info">Manca la rete: lo stato dallo studio si aggiorna quando torna.</p>}
      {!server && !senzaRete && <p role="status">Un momento…</p>}
      {server && server.length === 0 && soloSulTelefono.length === 0 && <p>Non avete ancora fatto segnalazioni.</p>}

      <ul className="pila elenco-segnalazioni">
        {soloSulTelefono.map((v) => (
          <li key={v.id} className="segnalazione">
            <strong>{v.descrizione}</strong>
            <span className="stato attesa">Non ancora arrivata allo studio</span>
            <StatoFoto voce={v} />
          </li>
        ))}
        {server?.map((s) => {
          const inCoda = inCodaPerId.get(s.id);
          return (
            <li key={s.id} className="segnalazione">
              <strong>{s.descrizione}</strong>
              <span>Inviata il {giorno(s.created_at)}</span>
              <span className={`stato ${s.stato}`}>{etichettaStato(s)}</span>
              {inCoda && <StatoFoto voce={inCoda} />}
            </li>
          );
        })}
      </ul>
    </main>
  );
}

function StatoFoto({ voce }: { voce: SegnalazioneInCoda }) {
  return (
    <ul className="stato-foto">
      {voce.foto.map((f, i) => (
        <li key={f.id}>
          Foto {i + 1}: {f.inviata ? <><Check aria-hidden="true" size={20} /> Inviata</> : <><Clock aria-hidden="true" size={20} /> In attesa di rete</>}
        </li>
      ))}
    </ul>
  );
}
