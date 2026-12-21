import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { Copy, Printer } from 'lucide-react';
import QRCode from 'qrcode';
import { toast } from 'sonner';
import type { Palazzina } from '../../lib/documenti';
import { cercaResidenti, rigeneraCodice, urlAccesso, type ResidenteStudio } from '../../lib/residenti';
import { caricaPalazzineMie } from '../../lib/segnalazioni';
import DatiResidente from './DatiResidente';
import './residenti.css';

const PAUSA_RICERCA = 250;
const elenco = new Intl.ListFormat('it', { type: 'conjunction' });

type Risultati = { residenti: ResidenteStudio[]; altri: boolean };

export default function Residenti({ titolare = false }: { titolare?: boolean }) {
  const [palazzine, setPalazzine] = useState<Palazzina[]>([]);
  const [testo, setTesto] = useState('');
  const [palazzina, setPalazzina] = useState('');
  const [risultati, setRisultati] = useState<Risultati | null>(null);
  const [errore, setErrore] = useState(false);
  const [scelto, setScelto] = useState<ResidenteStudio | null>(null);
  const [dati, setDati] = useState<ResidenteStudio | null>(null);
  const origine = useRef<HTMLElement | null>(null);
  const giro = useRef(0);

  useEffect(() => {
    // Senza elenco si può comunque cercare per nome: nessun errore da mostrare.
    caricaPalazzineMie().then(setPalazzine, () => {});
  }, []);

  const cerca = useCallback(async () => {
    const mio = ++giro.current; // vale solo la risposta dell'ultima ricerca
    try {
      const trovati = await cercaResidenti(testo.trim(), palazzina);
      if (mio !== giro.current) return;
      setRisultati(trovati);
      setErrore(false);
    } catch {
      if (mio === giro.current) setErrore(true);
    }
  }, [testo, palazzina]);

  useEffect(() => {
    const timer = setTimeout(cerca, testo ? PAUSA_RICERCA : 0);
    return () => clearTimeout(timer);
  }, [cerca, testo]);

  return (
    <div className="rs">
      <h1>Residenti</h1>

      <div className="rs-filtri" role="search">
        <div className="campo-studio">
          <label htmlFor="rs-cerca">Cerca per nome o codice</label>
          <input id="rs-cerca" type="search" autoComplete="off" value={testo} onChange={(e) => setTesto(e.target.value)} />
        </div>
        <div className="campo-studio">
          <label htmlFor="rs-palazzina">Palazzina</label>
          <select id="rs-palazzina" value={palazzina} onChange={(e) => setPalazzina(e.target.value)}>
            <option value="">Tutte</option>
            {palazzine.map((p) => (
              <option key={p.id} value={p.id}>{p.nome}</option>
            ))}
          </select>
        </div>
      </div>

      {errore && (
        <div className="avviso errore" role="alert">
          <p>Non riesco a cercare i residenti. Controlla la rete.</p>
          <button type="button" className="pulsante" onClick={cerca}>Riprova</button>
        </div>
      )}

      {!risultati && !errore && <p role="status">Un momento…</p>}

      {risultati && !errore && (
        <>
          <p className="rs-nota" role="status">
            {risultati.residenti.length === 0
              ? testo.trim()
                ? `Nessun residente trovato per «${testo.trim()}». Prova con il cognome o con un’altra palazzina.`
                : 'Nessun residente in questa palazzina.'
              : risultati.altri
                ? `Ecco i primi ${risultati.residenti.length}. Cerca un nome o scegli una palazzina per trovare gli altri.`
                : risultati.residenti.length === 1
                  ? '1 residente'
                  : `${risultati.residenti.length} residenti`}
          </p>
          <ul className="rs-lista">
            {risultati.residenti.map((r) => (
              <li key={r.user_id}>
                <div>
                  <strong>{r.nome}</strong>
                  <span className="rs-nota">{elenco.format(r.palazzine)}</span>
                </div>
                <span className="rs-codice">{r.codice}</span>
                <button
                  type="button"
                  className="pulsante secondario"
                  aria-label={`Dati di ${r.nome}`}
                  onClick={() => {
                    origine.current = document.activeElement as HTMLElement | null;
                    setDati(r);
                  }}
                >
                  Dati
                </button>
                <button
                  type="button"
                  className="pulsante secondario"
                  aria-label={`Nuovo codice per ${r.nome}`}
                  onClick={() => {
                    origine.current = document.activeElement as HTMLElement | null;
                    setScelto(r);
                  }}
                >
                  Nuovo codice
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {dati && (
        <DatiResidente
          residente={dati}
          titolare={titolare}
          onFine={(cancellato) => {
            setDati(null);
            if (!cancellato) return;
            origine.current = document.getElementById('rs-cerca'); // la riga sta per sparire
            cerca();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            origine.current?.focus();
          }}
        />
      )}

      {scelto && (
        <NuovoCodice
          key={scelto.user_id}
          residente={scelto}
          onFine={() => setScelto(null)}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            origine.current?.focus();
          }}
        />
      )}
    </div>
  );
}

type Fase = { nome: 'conferma' | 'in-corso' | 'errore' } | { nome: 'lettera'; url: string; qr: string };

/** Due passi nello stesso dialogo: prima la conseguenza, poi la lettera da stampare. */
function NuovoCodice({ residente, onFine, onCloseAutoFocus }: { residente: ResidenteStudio; onFine: () => void; onCloseAutoFocus: (e: Event) => void }) {
  const [fase, setFase] = useState<Fase>({ nome: 'conferma' });
  const [stampata, setStampata] = useState(false);
  const [avvisato, setAvvisato] = useState(false);
  const titolo = useRef<HTMLHeadingElement>(null);

  // Il pulsante premuto sparisce: il focus passa al titolo, che dice cosa è successo.
  useEffect(() => {
    if (fase.nome === 'lettera' || fase.nome === 'errore') titolo.current?.focus();
  }, [fase.nome]);

  async function crea() {
    setFase({ nome: 'in-corso' });
    try {
      const segreto = await rigeneraCodice(residente.user_id);
      const url = urlAccesso(window.location.origin, residente.codice, segreto);
      // SVG: in stampa resta nitido a qualunque grandezza.
      const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 4 });
      setFase({ nome: 'lettera', url, qr: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` });
    } catch {
      setFase({ nome: 'errore' });
    }
  }

  function chiudi() {
    if (fase.nome === 'in-corso') return; // chiudere adesso vorrebbe dire perdere il codice appena creato
    if (fase.nome === 'lettera' && !stampata && !avvisato) return setAvvisato(true);
    onFine();
  }

  async function copia(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setStampata(true); // il codice è al sicuro: non serve più l'avviso
      setAvvisato(false);
      toast.success('Link copiato');
    } catch {
      toast.error('Il browser non permette di copiare. Stampa la lettera.');
    }
  }

  const lettera = fase.nome === 'lettera' ? <Lettera residente={residente} qr={fase.qr} /> : null;

  return (
    <Dialog.Root open onOpenChange={(aperto) => !aperto && chiudi()}>
      <Dialog.Overlay className="dialogo-velo" />
      <Dialog.Content className={`dialogo ${lettera ? 'rs-dialogo-lettera' : ''}`} onCloseAutoFocus={onCloseAutoFocus} aria-busy={fase.nome === 'in-corso'}>
        {fase.nome === 'lettera' ? (
          <>
            <div className="rs-foglio">{lettera}</div>
            <div className="rs-azioni">
              <Dialog.Title ref={titolo} tabIndex={-1}>La lettera per {residente.nome} è pronta</Dialog.Title>
              <Dialog.Description>Stampala adesso: per sicurezza il codice non si può rivedere dopo aver chiuso.</Dialog.Description>
              <button
                type="button"
                className="pulsante"
                onClick={() => {
                  window.print();
                  setStampata(true);
                  setAvvisato(false);
                }}
              >
                <Printer aria-hidden="true" size={18} /> Stampa lettera
              </button>
              <button type="button" className="pulsante secondario" onClick={() => copia(fase.url)}>
                <Copy aria-hidden="true" size={18} /> Copia il link
              </button>
              {avvisato && (
                <p className="avviso errore" role="alert">
                  Non hai ancora stampato. Se chiudi, {residente.nome} resta senza accesso finché non crei un altro codice.
                </p>
              )}
              <button type="button" className="rs-chiudi" onClick={chiudi}>{avvisato ? 'Chiudi senza stampare' : 'Chiudi'}</button>
            </div>
            {createPortal(<div className="lettera-stampa">{lettera}</div>, document.body)}
          </>
        ) : (
          <>
            <Dialog.Title ref={titolo} tabIndex={-1}>Nuovo codice per {residente.nome}?</Dialog.Title>
            <Dialog.Description>
              La lettera che ha adesso smette di funzionare e il suo telefono esce dall’app. Per rientrare gli serve la lettera nuova, da stampare subito.
            </Dialog.Description>
            {fase.nome === 'errore' && (
              <p className="avviso errore" role="alert">
                Non ho ricevuto il codice nuovo. La lettera vecchia potrebbe non funzionare più: controlla la rete e riprova prima di chiudere.
              </p>
            )}
            <div className="dialogo-azioni">
              <button type="button" className="pulsante secondario" onClick={chiudi} disabled={fase.nome === 'in-corso'}>Annulla</button>
              <button type="button" className="pulsante" onClick={crea} disabled={fase.nome === 'in-corso'}>
                {fase.nome === 'in-corso' ? 'Creo il codice…' : fase.nome === 'errore' ? 'Riprova' : 'Crea nuovo codice'}
              </button>
            </div>
          </>
        )}
      </Dialog.Content>
    </Dialog.Root>
  );
}

/** La lettera vera, uguale sullo schermo e su carta. La legge un residente, magari anziano: testo grande e voi. */
function Lettera({ residente, qr }: { residente: ResidenteStudio; qr: string }) {
  return (
    <article className="lettera">
      <p className="lettera-marchio">Il Pianerottolo</p>
      <p>{residente.nome}<br />{elenco.format(residente.palazzine)}</p>
      <h3>La vostra chiave per entrare</h3>
      <p>Con il telefono potete leggere i documenti della palazzina e segnalare un guasto con una foto.</p>
      <div className="lettera-centro">
        <img src={qr} alt={`Codice QR di ${residente.nome}`} />
        <ol>
          <li>Aprite la fotocamera del telefono.</li>
          <li>Inquadrate il codice quadrato.</li>
          <li>Toccate il link che compare.</li>
        </ol>
      </div>
      <p><strong>Conservate questa lettera e non datela ad altri:</strong> chi ha il codice può entrare al vostro posto. Le lettere precedenti non funzionano più.</p>
      <p className="lettera-piede">Serve aiuto? Telefonate allo studio: 030 1234567.<br />Codice residente: {residente.codice}</p>
    </article>
  );
}
