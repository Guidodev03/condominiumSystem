import { useCallback, useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, ImageOff, X } from 'lucide-react';
import { toast } from 'sonner';
import { etichettaStato } from '../../lib/segnalazioni';
import { cambiaStato, caricaSegnalazioni, prossimoStato, quandoArrivata, type FotoStudio, type SegnalazioneStudio } from '../../lib/studio';
import './segnalazioni.css';

const OGNI_MINUTO = 60_000;

export default function Segnalazioni() {
  const [lista, setLista] = useState<SegnalazioneStudio[] | null>(null);
  const [errore, setErrore] = useState(false);
  const [salvando, setSalvando] = useState<string | null>(null);
  const [daChiudere, setDaChiudere] = useState<SegnalazioneStudio | null>(null);
  const [visore, setVisore] = useState<{ s: SegnalazioneStudio; indice: number } | null>(null);
  const [focusSu, setFocusSu] = useState<string | null>(null);
  const titolo = useRef<HTMLHeadingElement>(null);
  // Chi ha aperto il dialogo: Radix lo sa solo con Dialog.Trigger, qui i pulsanti sono uno per riga.
  const origine = useRef<HTMLElement | null>(null);
  const ricordaOrigine = () => (origine.current = document.activeElement as HTMLElement | null);
  const tornaAllOrigine = (e: Event) => {
    e.preventDefault();
    origine.current?.focus();
  };
  // Ogni modifica o caricamento alza il numero: una risposta partita prima viene scartata.
  const giro = useRef(0);

  const carica = useCallback(async () => {
    const mio = ++giro.current;
    try {
      const nuove = await caricaSegnalazioni();
      if (mio !== giro.current) return;
      setLista(nuove);
      setErrore(false);
    } catch {
      if (mio === giro.current) setErrore(true);
    }
  }, []);

  useEffect(() => {
    carica();
    const timer = setInterval(carica, OGNI_MINUTO);
    window.addEventListener('focus', carica);
    return () => {
      giro.current++;
      clearInterval(timer);
      window.removeEventListener('focus', carica);
    };
  }, [carica]);

  // La riga cambia gruppo e il pulsante premuto sparisce: il focus la segue,
  // altrimenti chi usa la tastiera tornerebbe all'inizio della pagina.
  useEffect(() => {
    if (!focusSu) return;
    (document.getElementById(`titolo-${focusSu}`) ?? titolo.current)?.focus({ preventScroll: true });
    setFocusSu(null);
  }, [focusSu]);

  async function avanza(s: SegnalazioneStudio) {
    const a = prossimoStato(s.stato);
    if (!a) return;
    setSalvando(s.id);
    try {
      const esito = await cambiaStato(s.id, s.stato, a);
      if (!esito) {
        toast.info('Un collega l’ha già aggiornata. Ecco la situazione attuale.');
        await carica();
        return;
      }
      giro.current++;
      setLista((l) => l && l.map((x) => (x.id === s.id ? { ...x, ...esito } : x)).filter((x) => x.stato !== 'chiusa'));
      setFocusSu(s.id);
      toast.success(a === 'chiusa' ? 'Segnalazione chiusa' : 'Segnalazione presa in carico', { description: s.descrizione });
    } catch {
      toast.error('Stato non salvato. Controlla la rete e riprova.');
    } finally {
      setSalvando(null);
    }
  }

  const perAttesa = (a: SegnalazioneStudio, b: SegnalazioneStudio) => a.created_at.localeCompare(b.created_at);
  const aperte = (lista ?? []).filter((s) => s.stato === 'aperta').sort(perAttesa);
  const inCorso = (lista ?? []).filter((s) => s.stato === 'presa_in_carico').sort(perAttesa);

  const riga = (s: SegnalazioneStudio) => (
    <Riga
      key={s.id}
      s={s}
      salvando={salvando === s.id}
      onApriFoto={(indice) => {
        ricordaOrigine();
        setVisore({ s, indice });
      }}
      onAvanza={() => {
        if (s.stato === 'aperta') return avanza(s);
        ricordaOrigine();
        setDaChiudere(s);
      }}
    />
  );

  return (
    <div className="sg">
      <h1 ref={titolo} tabIndex={-1}>Segnalazioni</h1>

      {errore && (
        <div className="avviso errore" role="alert">
          <p>{lista ? 'Non riesco ad aggiornare la lista: potrebbe non essere recente.' : 'Non riesco a caricare le segnalazioni. Controlla la rete.'}</p>
          <button type="button" className="pulsante" onClick={carica}>Riprova</button>
        </div>
      )}

      {!lista && !errore && <Attesa />}

      {lista && lista.length === 0 && (
        <div className="sg-vuoto">
          <h2>Nessun guasto da seguire</h2>
          <p>Quando un residente manda una segnalazione, compare qui con le sue foto.</p>
        </div>
      )}

      {lista && lista.length > 0 && (
        <>
          <Gruppo id="aperte" nome="Da prendere in carico" quante={aperte.length} vuoto="Tutte le segnalazioni sono già in corso.">
            {aperte.map(riga)}
          </Gruppo>
          <Gruppo id="in-corso" nome="In corso" quante={inCorso.length} vuoto="Nessun lavoro in corso.">
            {inCorso.map(riga)}
          </Gruppo>
        </>
      )}

      {/* Senza Portal: i dialoghi restano dentro .studio e ne ereditano font e colori. */}
      <Dialog.Root open={visore !== null} onOpenChange={(aperto) => !aperto && setVisore(null)}>
        {visore && (
          <VisoreFoto
            foto={visore.s.foto}
            descrizione={visore.s.descrizione}
            indice={visore.indice}
            onIndice={(indice) => setVisore({ ...visore, indice })}
            onCloseAutoFocus={tornaAllOrigine}
          />
        )}
      </Dialog.Root>

      <Dialog.Root open={daChiudere !== null} onOpenChange={(aperto) => !aperto && setDaChiudere(null)}>
        {daChiudere && (
          <>
            <Dialog.Overlay className="dialogo-velo" />
            <Dialog.Content className="dialogo" onCloseAutoFocus={tornaAllOrigine}>
              <Dialog.Title>Il guasto è risolto?</Dialog.Title>
              <Dialog.Description>
                «{daChiudere.descrizione}» esce da questa lista{daChiudere.autore && ` e ${daChiudere.autore} la vede come chiusa`}. Non si può riaprire.
              </Dialog.Description>
              <div className="dialogo-azioni">
                <Dialog.Close className="pulsante secondario">Annulla</Dialog.Close>
                <button
                  type="button"
                  className="pulsante"
                  onClick={() => {
                    setDaChiudere(null);
                    avanza(daChiudere);
                  }}
                >
                  Chiudi segnalazione
                </button>
              </div>
            </Dialog.Content>
          </>
        )}
      </Dialog.Root>
    </div>
  );
}

function Gruppo({ id, nome, quante, vuoto, children }: { id: string; nome: string; quante: number; vuoto: string; children: React.ReactNode }) {
  return (
    <section className="sg-gruppo" aria-labelledby={id}>
      <h2 id={id}>
        {nome} <span className="sg-conto">{quante}</span>
      </h2>
      {quante === 0 ? <p className="sg-nota">{vuoto}</p> : <ul className="sg-lista">{children}</ul>}
    </section>
  );
}

function Riga({ s, salvando, onApriFoto, onAvanza }: { s: SegnalazioneStudio; salvando: boolean; onApriFoto: (i: number) => void; onAvanza: () => void }) {
  const aperta = s.stato === 'aperta';
  return (
    <li className="sg-riga">
      {s.foto.length === 0 ? (
        <p className="sg-senza-foto">{s.autore ? 'Foto non ancora arrivate' : 'Foto cancellate'}</p>
      ) : (
        <ul className="sg-foto" data-quante={Math.min(s.foto.length, 4)}>
          {s.foto.slice(0, 4).map((f, i) => (
            <li key={f.id}>
              <button type="button" onClick={() => onApriFoto(i)} aria-label={`Apri la foto ${i + 1} di ${s.foto.length}: ${s.descrizione}`}>
                <Foto foto={f} alt="" />
                {i === 3 && s.foto.length > 4 && <span className="sg-altre">+{s.foto.length - 4}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="sg-testo">
        <h3 id={`titolo-${s.id}`} tabIndex={-1}>{s.descrizione}</h3>
        <p className="sg-dove">{s.palazzina}</p>
        <p className="sg-nota">
          {s.autore ? `Da ${s.autore}.` : 'Da un residente cancellato.'} <time dateTime={s.created_at}>{quandoArrivata(s.created_at)}</time>
          {!aperta && <>. {etichettaStato(s)}</>}
        </p>
      </div>
      <button type="button" className={`pulsante ${aperta ? '' : 'secondario'}`} onClick={onAvanza} disabled={salvando}>
        {salvando ? 'Salvo…' : aperta ? 'Prendi in carico' : 'Chiudi segnalazione'}
      </button>
    </li>
  );
}

/** Un HEIC non compresso non si vede in Chrome: al posto dell'icona rotta, una spiegazione. */
function Foto({ foto, alt }: { foto: FotoStudio; alt: string }) {
  const [rotta, setRotta] = useState(false);
  useEffect(() => setRotta(false), [foto.url]);
  if (!foto.url || rotta) {
    return (
      <span className="sg-rotta">
        <ImageOff aria-hidden="true" size={22} strokeWidth={1.75} />
        Anteprima non disponibile
      </span>
    );
  }
  return <img src={foto.url} alt={alt} onError={() => setRotta(true)} />;
}

type PropsVisore = {
  foto: FotoStudio[];
  descrizione: string;
  indice: number;
  onIndice: (i: number) => void;
  onCloseAutoFocus: (e: Event) => void;
};

function VisoreFoto({ foto, descrizione, indice, onIndice, onCloseAutoFocus }: PropsVisore) {
  const vai = (i: number) => i >= 0 && i < foto.length && onIndice(i);
  const f = foto[indice];
  return (
    <>
      <Dialog.Overlay className="dialogo-velo scuro" />
      <Dialog.Content
        className="sg-visore"
        onCloseAutoFocus={onCloseAutoFocus}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') vai(indice + 1);
          if (e.key === 'ArrowLeft') vai(indice - 1);
        }}
      >
        <header>
          <div>
            <Dialog.Title>{descrizione}</Dialog.Title>
            <Dialog.Description aria-live="polite">{`Foto ${indice + 1} di ${foto.length}`}</Dialog.Description>
          </div>
          <Dialog.Close className="sg-tondo" aria-label="Chiudi le foto">
            <X aria-hidden="true" size={22} />
          </Dialog.Close>
        </header>
        <div className="sg-scena">
          <Foto key={f.id} foto={f} alt={`Foto ${indice + 1}: ${descrizione}`} />
        </div>
        <footer>
          {foto.length > 1 && (
            <>
              {/* aria-disabled e non disabled: sull'ultima foto il pulsante non perde il focus. */}
              <button type="button" className="sg-tondo" aria-label="Foto precedente" aria-disabled={indice === 0} onClick={() => vai(indice - 1)}>
                <ChevronLeft aria-hidden="true" size={24} />
              </button>
              <button type="button" className="sg-tondo" aria-label="Foto successiva" aria-disabled={indice === foto.length - 1} onClick={() => vai(indice + 1)}>
                <ChevronRight aria-hidden="true" size={24} />
              </button>
            </>
          )}
          {f.url && <a href={f.url} target="_blank" rel="noreferrer">Apri il file originale</a>}
        </footer>
      </Dialog.Content>
    </>
  );
}

function Attesa() {
  return (
    <div role="status">
      <p className="nascosto">Carico le segnalazioni…</p>
      <ul className="sg-lista" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <li key={i} className="sg-riga sg-finta"><span /><span /></li>
        ))}
      </ul>
    </div>
  );
}
