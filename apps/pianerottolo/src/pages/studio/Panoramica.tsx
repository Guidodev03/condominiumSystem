import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { CircleCheck, FileUp, PhoneIncoming, TriangleAlert, Wrench, type LucideIcon } from 'lucide-react';
import { caricaPanoramica, type DatiPanoramica } from '../../lib/panoramica';
import { quandoArrivata } from '../../lib/studio';
import './panoramica.css';

/** La prima schermata dello studio: quanto c'è da fare e da dove cominciare. */
export default function Panoramica() {
  const [dati, setDati] = useState<DatiPanoramica | null>(null);
  const [errore, setErrore] = useState(false);
  // Una risposta partita prima di un'altra, o dopo l'uscita dalla pagina, viene scartata.
  const giro = useRef(0);

  const carica = useCallback(async () => {
    const mio = ++giro.current;
    try {
      const nuovi = await caricaPanoramica();
      if (mio !== giro.current) return;
      setDati(nuovi);
      setErrore(false);
    } catch {
      if (mio === giro.current) setErrore(true);
    }
  }, []);

  useEffect(() => {
    carica();
    window.addEventListener('focus', carica);
    return () => {
      giro.current++;
      window.removeEventListener('focus', carica);
    };
  }, [carica]);

  return (
    <div className="pn">
      <h1>Panoramica</h1>
      <p className="studio-sotto">I guasti da seguire e le richieste dei colleghi, a colpo d’occhio.</p>
      <div className="pn-azioni">
        <Link className="pulsante" to="/studio/documenti">
          <FileUp aria-hidden="true" size={18} strokeWidth={1.75} /> Pubblica documento
        </Link>
        <Link className="pulsante secondario" to="/studio/segnalazioni">Vedi le segnalazioni</Link>
      </div>

      {errore && (
        <div className="avviso errore" role="alert">
          <p>{dati ? 'Non riesco ad aggiornare le cifre: potrebbero non essere recenti.' : 'Non riesco a caricare la panoramica. Controlla la rete.'}</p>
          <button type="button" className="pulsante" onClick={carica}>Riprova</button>
        </div>
      )}

      {!dati && !errore && <Attesa />}

      {dati && (
        <>
          <ul className="pn-cifre">
            <Cifra nome="Da prendere in carico" quante={dati.aperte} nota="Adesso" a="/studio/segnalazioni" Icona={TriangleAlert} />
            <Cifra nome="In corso" quante={dati.inCorso} nota="Adesso" a="/studio/segnalazioni" Icona={Wrench} />
            <Cifra nome="Guasti chiusi" quante={dati.chiuse} nota="Ultimi 30 giorni" Icona={CircleCheck} />
            <Cifra nome="Richieste di prova" quante={dati.richieste} nota="Ultimi 30 giorni" a="/studio/richieste" Icona={PhoneIncoming} />
          </ul>
          <div className="pn-colonne">
            <Grafico settimane={dati.settimane} />
            <section className="scheda" aria-labelledby="pn-attesa">
              <h2 id="pn-attesa">In attesa da più tempo</h2>
              {dati.inAttesa.length === 0 ? (
                <p className="pn-nota">Nessun guasto in attesa.</p>
              ) : (
                <>
                  <ul className="pn-attesa">
                    {dati.inAttesa.map((s) => (
                      <li key={s.id}>
                        <strong>{s.descrizione}</strong>
                        <span>{s.palazzina}</span>
                        <time dateTime={s.created_at}>{quandoArrivata(s.created_at)}</time>
                      </li>
                    ))}
                  </ul>
                  <Link className="pulsante" to="/studio/segnalazioni">Vai alle segnalazioni</Link>
                </>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

type PropsCifra = { nome: string; quante: number; nota: string; a?: string; Icona: LucideIcon };

function Cifra({ nome, quante, nota, a, Icona }: PropsCifra) {
  return (
    <li className="scheda pn-cifra">
      <span className="pn-nome">
        {a ? <Link to={a}>{nome}</Link> : nome}
        <Icona aria-hidden="true" size={18} strokeWidth={1.75} />
      </span>
      <strong>{quante.toLocaleString('it-IT')}</strong>
      <span className="pn-nota">{nota}</span>
    </li>
  );
}

/** Una serie sola, quindi un colore solo. Il numero sta sopra ogni barra: non servono asse né tooltip. */
function Grafico({ settimane }: Pick<DatiPanoramica, 'settimane'>) {
  const massimo = Math.max(...settimane.map((s) => s.quante));
  return (
    <section className="scheda pn-grafico" aria-labelledby="pn-grafico">
      <h2 id="pn-grafico">Guasti segnalati per settimana</h2>
      <p className="pn-nota">Sotto ogni barra il lunedì in cui comincia la settimana. L’ultima è ancora in corso.</p>
      {massimo === 0 ? (
        <p className="pn-vuoto">Nessun guasto segnalato in queste settimane.</p>
      ) : (
        <ol className="pn-barre" aria-labelledby="pn-grafico">
          {settimane.map((s) => (
            <li key={s.etichetta}>
              <span className="nascosto">{`Settimana del ${s.etichetta}: ${s.quante}`}</span>
              {/* Numero e data disegnati con il CSS (attr): il lettore di schermo legge solo la frase sopra. */}
              <span className="pn-canna" data-quante={s.quante} style={{ '--quota': s.quante / massimo } as React.CSSProperties} />
              <span className="pn-data" data-testo={s.etichetta} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Attesa() {
  return (
    <div role="status">
      <p className="nascosto">Carico la panoramica…</p>
      <div className="pn-cifre" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <div key={i} className="scheda pn-cifra pn-finta" />)}
      </div>
    </div>
  );
}
