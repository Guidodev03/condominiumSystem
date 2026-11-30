import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { entraConQR } from '../lib/accesso';

// Si arriva qui inquadrando il QR della lettera: /entra#c=ROSSI01.<segreto>
export default function Entra() {
  const navigate = useNavigate();
  const [esito, setEsito] = useState<'attesa' | 'codice-non-valido' | 'errore-rete'>('attesa');

  async function prova() {
    setEsito('attesa');
    const r = await entraConQR(window.location.hash);
    if (r === 'ok') {
      // Il segreto non deve restare nella barra degli indirizzi né nella cronologia.
      window.history.replaceState(null, '', '/');
      navigate('/', { replace: true });
    } else {
      setEsito(r);
    }
  }

  useEffect(() => {
    prova();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main>
      <h1>Il Pianerottolo</h1>
      {esito === 'attesa' && <p role="status">Sto entrando…</p>}
      {esito === 'codice-non-valido' && (
        <div className="avviso errore" role="alert">
          <p><strong>Questo codice non funziona più.</strong></p>
          <p>Forse lo studio ve ne ha mandato uno nuovo. Telefonate allo studio: vi spediamo una lettera nuova.</p>
          <a className="pulsante" href="tel:+390301234567">Chiama lo studio</a>
        </div>
      )}
      {esito === 'errore-rete' && (
        <div className="avviso errore" role="alert">
          <p><strong>Manca la rete.</strong> Riprovate tra poco, magari vicino a una finestra.</p>
          <button className="pulsante" onClick={prova}>Riprova</button>
        </div>
      )}
    </main>
  );
}
