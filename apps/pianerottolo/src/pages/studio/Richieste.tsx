import { useCallback, useEffect, useState } from 'react';
import { Phone } from 'lucide-react';
import { caricaRichieste, quandoArrivata, telefonoLeggibile, type Richiesta } from '../../lib/richieste';
import './richieste.css';

/** I colleghi da richiamare. C'è anche quando Telegram non è configurato o non risponde. */
export default function Richieste() {
  const [richieste, setRichieste] = useState<Richiesta[] | 'attesa' | 'errore'>('attesa');
  const carica = useCallback(() => {
    setRichieste('attesa');
    caricaRichieste().then(setRichieste, () => setRichieste('errore'));
  }, []);
  useEffect(carica, [carica]);

  return (
    <div className="rp">
      <h1>Richieste di prova</h1>
      {richieste === 'attesa' && <p role="status">Un momento…</p>}
      {richieste === 'errore' && (
        <div className="avviso errore" role="alert">
          <p>Non riesco a caricare le richieste. Controlla la rete.</p>
          <button type="button" className="pulsante" onClick={carica}>Riprova</button>
        </div>
      )}
      {Array.isArray(richieste) && richieste.length === 0 && (
        <p>Nessuna richiesta, per ora. Quando un collega chiede la prova dalla pagina pubblica, lo trovi qui.</p>
      )}
      {Array.isArray(richieste) && richieste.length > 0 && (
        <ul className="rp-elenco">
          {richieste.map((r) => (
            <li key={r.id}>
              <div>
                <h2>{r.nome}</h2>
                <p>{r.studio}, {r.n_condomini === 1 ? '1 condominio' : `${r.n_condomini.toLocaleString('it-IT')} condomini`}</p>
                <p className="rp-quando">{quandoArrivata(r.created_at)}</p>
                {!r.notificata_at && <p className="rp-avviso">Avviso Telegram non arrivato</p>}
              </div>
              <a className="pulsante" href={`tel:${r.telefono}`} aria-label={`Chiama ${r.nome}: ${telefonoLeggibile(r.telefono)}`}>
                <Phone aria-hidden="true" size={18} strokeWidth={1.75} />
                <span>{telefonoLeggibile(r.telefono)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
