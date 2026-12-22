import { useCallback, useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Building2, UserPlus } from 'lucide-react';
import type { Palazzina } from '../../lib/documenti';
import { cercaResidenti, rigeneraCodice, type ResidenteStudio } from '../../lib/residenti';
import { caricaPalazzineMie } from '../../lib/segnalazioni';
import DatiResidente from './DatiResidente';
import { LetteraPronta, preparaLettera, useAvvisoStampa } from './Lettera';
import NuovaPalazzina from './NuovaPalazzina';
import NuovoResidente from './NuovoResidente';
import PalazzineResidente from './PalazzineResidente';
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
  const [traslocato, setTraslocato] = useState<ResidenteStudio | null>(null);
  const [nuovo, setNuovo] = useState(false);
  const [nuovaPalazzina, setNuovaPalazzina] = useState(false);
  const origine = useRef<HTMLElement | null>(null);
  const giro = useRef(0);

  // Senza elenco si può comunque cercare per nome: l'errore lo mostrano solo i dialoghi che ne hanno bisogno.
  const caricaPalazzine = useCallback(() => void caricaPalazzineMie().then(setPalazzine, () => {}), []);
  useEffect(caricaPalazzine, [caricaPalazzine]);

  /** Il dialogo si chiude e il focus torna al pulsante che l'aveva aperto. */
  const ricordaOrigine = () => {
    origine.current = document.activeElement as HTMLElement | null;
  };
  const tornaAllOrigine = (e: Event) => {
    e.preventDefault();
    origine.current?.focus();
  };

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
      <div className="rs-testa">
        <h1>Residenti</h1>
        <div className="rs-testa-azioni">
          <button
            type="button"
            className="pulsante secondario"
            onClick={() => {
              ricordaOrigine();
              setNuovaPalazzina(true);
            }}
          >
            <Building2 aria-hidden="true" size={18} /> Nuova palazzina
          </button>
          <button
            type="button"
            className="pulsante"
            onClick={() => {
              ricordaOrigine();
              setNuovo(true);
            }}
          >
            <UserPlus aria-hidden="true" size={18} /> Nuovo residente
          </button>
        </div>
      </div>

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
                <div className="rs-azioni-riga">
                  <button
                    type="button"
                    className="pulsante secondario"
                    aria-label={`Dati di ${r.nome}`}
                    onClick={() => {
                      ricordaOrigine();
                      setDati(r);
                    }}
                  >
                    Dati
                  </button>
                  <button
                    type="button"
                    className="pulsante secondario"
                    aria-label={`Palazzine di ${r.nome}`}
                    onClick={() => {
                      ricordaOrigine();
                      setTraslocato(r);
                    }}
                  >
                    Palazzine
                  </button>
                  <button
                    type="button"
                    className="pulsante secondario"
                    aria-label={`Nuovo codice per ${r.nome}`}
                    onClick={() => {
                      ricordaOrigine();
                      setScelto(r);
                    }}
                  >
                    Nuovo codice
                  </button>
                </div>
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
          onCloseAutoFocus={tornaAllOrigine}
        />
      )}

      {scelto && <NuovoCodice key={scelto.user_id} residente={scelto} onFine={() => setScelto(null)} onCloseAutoFocus={tornaAllOrigine} />}

      {traslocato && (
        <PalazzineResidente
          key={traslocato.user_id}
          residente={traslocato}
          palazzine={palazzine}
          onRicaricaPalazzine={caricaPalazzine}
          onFine={(salvato) => {
            setTraslocato(null);
            if (salvato) cerca(); // la riga mostra le palazzine nuove
          }}
          onCloseAutoFocus={tornaAllOrigine}
        />
      )}

      {nuovaPalazzina && (
        <NuovaPalazzina
          onFine={(creata) => {
            setNuovaPalazzina(false);
            if (!creata) return;
            // Subito nell'elenco e scelta nel filtro: «Nuovo residente» la trova già spuntata.
            setPalazzine((tutte) => [...tutte, creata].sort((a, b) => a.nome.localeCompare(b.nome, 'it')));
            setPalazzina(creata.id);
          }}
          onCloseAutoFocus={tornaAllOrigine}
        />
      )}

      {nuovo && (
        <NuovoResidente
          palazzine={palazzine}
          preselezionata={palazzina}
          onRicaricaPalazzine={caricaPalazzine}
          onFine={(creato) => {
            setNuovo(false);
            if (creato) cerca();
          }}
          onCloseAutoFocus={tornaAllOrigine}
        />
      )}
    </div>
  );
}

type Fase = { nome: 'conferma' | 'in-corso' | 'errore' } | { nome: 'lettera'; url: string; qr: string };

/** Due passi nello stesso dialogo: prima la conseguenza, poi la lettera da stampare. */
function NuovoCodice({ residente, onFine, onCloseAutoFocus }: { residente: ResidenteStudio; onFine: () => void; onCloseAutoFocus: (e: Event) => void }) {
  const [fase, setFase] = useState<Fase>({ nome: 'conferma' });
  const avviso = useAvvisoStampa();
  const titolo = useRef<HTMLHeadingElement>(null);

  // Il pulsante premuto sparisce: il focus passa al titolo, che dice cosa è successo.
  useEffect(() => {
    if (fase.nome === 'lettera' || fase.nome === 'errore') titolo.current?.focus();
  }, [fase.nome]);

  async function crea() {
    setFase({ nome: 'in-corso' });
    try {
      const segreto = await rigeneraCodice(residente.user_id);
      setFase({ nome: 'lettera', ...(await preparaLettera(residente.codice, segreto)) });
    } catch {
      setFase({ nome: 'errore' });
    }
  }

  function chiudi() {
    if (fase.nome === 'in-corso') return; // chiudere adesso vorrebbe dire perdere il codice appena creato
    if (fase.nome === 'lettera' && !avviso.puoChiudere()) return;
    onFine();
  }

  return (
    <Dialog.Root open onOpenChange={(aperto) => !aperto && chiudi()}>
      <Dialog.Overlay className="dialogo-velo" />
      <Dialog.Content className={`dialogo ${fase.nome === 'lettera' ? 'rs-dialogo-lettera' : ''}`} onCloseAutoFocus={onCloseAutoFocus} aria-busy={fase.nome === 'in-corso'}>
        {fase.nome === 'lettera' ? (
          <LetteraPronta
            residente={residente}
            url={fase.url}
            qr={fase.qr}
            titolo={`La lettera per ${residente.nome} è pronta`}
            titoloRef={titolo}
            avvisato={avviso.avvisato}
            onSalvata={avviso.segnaSalvata}
            onChiudi={chiudi}
          />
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
