import { useEffect, useId, useState } from 'react';
import { ArrowLeft, Camera, CircleCheck, ClipboardList } from 'lucide-react';
import { Link } from 'react-router';
import { accoda, elencoCoda, MAX_DESCRIZIONE, MAX_FOTO, type SegnalazioneInCoda } from '../../lib/coda';
import { comprimiFoto, FotoNonLeggibile } from '../../lib/foto';
import { palazzineSalvate } from '../../lib/memoria';
import { caricaPalazzineMie } from '../../lib/segnalazioni';
import type { Palazzina } from '../../lib/documenti';

const unica = (p: Palazzina[] | null) => (p?.length === 1 ? p[0].id : null);

type FotoScelta = { file: File; anteprima: string };

export default function Segnala() {
  const idDescrizione = useId();
  const idFoto = useId();
  const [palazzine, setPalazzine] = useState(palazzineSalvate);
  const [erroreCaricamento, setErroreCaricamento] = useState(false);
  const [palazzinaScelta, setPalazzinaScelta] = useState(() => unica(palazzine));
  const [foto, setFoto] = useState<FotoScelta[]>([]);
  const [troppeFoto, setTroppeFoto] = useState(false);
  const [nonLeggibili, setNonLeggibili] = useState(0);
  const [descrizione, setDescrizione] = useState('');
  const [invio, setInvio] = useState<'no' | 'in-corso' | 'coda-non-disponibile'>('no');
  const [inviata, setInviata] = useState<SegnalazioneInCoda | null>(null);

  async function carica() {
    setErroreCaricamento(false);
    try {
      const mie = await caricaPalazzineMie();
      setPalazzine(mie);
      setPalazzinaScelta((scelta) => (mie.some((p) => p.id === scelta) ? scelta : unica(mie)));
    } catch {
      // Senza rete bastano quelle salvate sul telefono.
      setErroreCaricamento(palazzineSalvate() === null);
    }
  }
  useEffect(() => {
    carica();
  }, []);

  // Le anteprime occupano memoria: si liberano quando si esce dalla pagina.
  useEffect(() => () => foto.forEach((f) => URL.revokeObjectURL(f.anteprima)), []); // eslint-disable-line react-hooks/exhaustive-deps

  function aggiungi(files: FileList | File[] | null) {
    const nuove = Array.from(files ?? []);
    const posti = MAX_FOTO - foto.length;
    setTroppeFoto(nuove.length > posti);
    setNonLeggibili(0);
    setFoto([...foto, ...nuove.slice(0, Math.max(0, posti)).map((file) => ({ file, anteprima: URL.createObjectURL(file) }))]);
  }

  function togli(i: number) {
    URL.revokeObjectURL(foto[i].anteprima);
    setFoto(foto.filter((_, j) => j !== i));
    setTroppeFoto(false);
  }

  const pronta = foto.length > 0 && descrizione.trim().length > 0 && palazzinaScelta !== null && invio !== 'in-corso';

  async function invia() {
    if (!pronta) return;
    setInvio('in-corso');
    setNonLeggibili(0);
    try {
      const esiti = await Promise.all(
        foto.map((f) =>
          comprimiFoto(f.file).catch((e) => {
            if (e instanceof FotoNonLeggibile) return null;
            throw e;
          }),
        ),
      );
      const compresse = esiti.filter((b) => b !== null);
      if (compresse.length < foto.length) {
        // Non si invia a metà di nascosto: si tolgono quelle e decide il residente.
        foto.forEach((f, i) => esiti[i] === null && URL.revokeObjectURL(f.anteprima));
        setFoto(foto.filter((_, i) => esiti[i] !== null));
        setNonLeggibili(foto.length - compresse.length);
        setInvio('no');
        return;
      }
      const voce = await accoda({ palazzina_id: palazzinaScelta!, descrizione, foto: compresse });
      foto.forEach((f) => URL.revokeObjectURL(f.anteprima));
      setInviata(voce);
    } catch {
      // Di solito CodaNonDisponibile. Qualunque errore qui vuol dire che la segnalazione
      // NON è salvata sul telefono: mai dire «inviato», andrebbe persa.
      setInvio('coda-non-disponibile');
    }
  }

  if (inviata) return <Conferma voce={inviata} />;

  if (erroreCaricamento) {
    return (
      <main>
        <Link className="pulsante secondario" to="/"><ArrowLeft aria-hidden="true" size={22} /> Torna all'inizio</Link>
        <div className="avviso errore" role="alert">
          <p><strong>Manca la rete.</strong> Riprovate tra poco.</p>
          <button className="pulsante" onClick={carica}>Riprova</button>
        </div>
      </main>
    );
  }
  if (!palazzine) return <main aria-busy="true"><p>Un momento…</p></main>;

  return (
    <main>
      <Link className="pulsante secondario" to="/"><ArrowLeft aria-hidden="true" size={22} /> Torna all'inizio</Link>
      <h1>Segnala un guasto</h1>

      {palazzine.length > 1 && (
        <fieldset className="campo scelta-palazzina" role="radiogroup" aria-labelledby="titolo-palazzina">
          <legend id="titolo-palazzina">In quale palazzina?</legend>
          {palazzine.map((p) => (
            <label key={p.id} className="opzione">
              <input
                type="radio"
                name="palazzina"
                value={p.id}
                checked={palazzinaScelta === p.id}
                onChange={() => setPalazzinaScelta(p.id)}
              />
              {p.nome}
            </label>
          ))}
        </fieldset>
      )}

      <div className="campo">
        <input
          id={idFoto}
          className="nascosto"
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          disabled={foto.length >= MAX_FOTO}
          onChange={(e) => {
            aggiungi(e.target.files);
            e.target.value = ''; // permette di scegliere di nuovo la stessa foto
          }}
        />
        {/* Il campo file vero è invisibile ma resta raggiungibile con la tastiera; si vede questa etichetta-pulsante. */}
        <label htmlFor={idFoto} className={`pulsante grande ${foto.length >= MAX_FOTO ? 'spento' : ''}`}>
          <Camera aria-hidden="true" size={28} /> Scatta o scegli le foto
        </label>
        <p className="aiuto">Da 1 a {MAX_FOTO} foto. Ne hai scelte {foto.length}.</p>
        {troppeFoto && <p className="avviso info">Al massimo {MAX_FOTO} foto: le altre non sono state aggiunte.</p>}
        {foto.length > 0 && (
          <ul className="anteprime">
            {foto.map((f, i) => (
              <li key={f.anteprima + i}>
                <img src={f.anteprima} alt={`Foto ${i + 1}`} />
                <button className="pulsante secondario" onClick={() => togli(i)}>
                  Togli <span className="nascosto">la foto {i + 1}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="campo">
        <label htmlFor={idDescrizione}>Cosa è successo?</label>
        <textarea
          id={idDescrizione}
          rows={4}
          maxLength={MAX_DESCRIZIONE}
          value={descrizione}
          onChange={(e) => setDescrizione(e.target.value)}
          placeholder="Es.: perdita d'acqua dal tubo vicino al box 12"
        />
        <p className="aiuto" aria-live="polite">
          {descrizione.length} / {MAX_DESCRIZIONE}
        </p>
      </div>

      {nonLeggibili > 0 && (
        <div className="avviso errore" role="alert">
          <p><strong>{nonLeggibili === 1 ? '1 foto non si può inviare' : `${nonLeggibili} foto non si possono inviare`}: il telefono non riesce a prepararle.</strong></p>
          <p>Le abbiamo tolte. Scattate una foto nuova, oppure premete «Invia» con quelle rimaste.</p>
        </div>
      )}

      {invio === 'coda-non-disponibile' && (
        <div className="avviso errore" role="alert">
          <p><strong>Non riesco a salvare sul telefono la segnalazione.</strong></p>
          <p>Forse la memoria è piena o state navigando in modalità privata. Telefonate allo studio.</p>
          <a className="pulsante" href="tel:+390301234567">Chiama lo studio</a>
        </div>
      )}

      <button className="pulsante grande" onClick={invia} disabled={!pronta}>
        {invio === 'in-corso' ? 'Preparo le foto…' : 'Invia'}
      </button>
    </main>
  );
}

/** Dopo «Invia»: quante foto sono partite, aggiornato finché la voce è in coda. */
function Conferma({ voce }: { voce: SegnalazioneInCoda }) {
  const totale = voce.foto.length;
  const [arrivate, setArrivate] = useState(voce.foto.filter((f) => f.inviata).length);

  useEffect(() => {
    let attivo = true;
    const controlla = async () => {
      const inCoda = (await elencoCoda()).find((v) => v.id === voce.id);
      if (!attivo) return;
      // Uscita dalla coda = il server ha confermato tutto.
      setArrivate(inCoda ? inCoda.foto.filter((f) => f.inviata).length : totale);
    };
    controlla();
    const timer = setInterval(controlla, 1500);
    return () => {
      attivo = false;
      clearInterval(timer);
    };
  }, [voce.id, totale]);

  const finito = arrivate === totale;
  return (
    <main>
      <h1>{finito ? <><CircleCheck aria-hidden="true" size={28} /> Segnalazione inviata</> : 'Segnalazione salvata'}</h1>
      <p role="status" className="contatore-foto">
        Foto {arrivate} di {totale} inviate
      </p>
      {finito ? (
        <p>Lo studio l'ha ricevuta. Potete seguire lo stato in «Le mie segnalazioni».</p>
      ) : (
        <p className="avviso info">
          Le foto partiranno da sole quando torna la rete. Puoi chiudere: riapri l'app quando sei di sopra.
        </p>
      )}
      <div className="pila">
        <Link className="pulsante grande" to="/segnalazioni"><ClipboardList aria-hidden="true" size={28} /> Le mie segnalazioni</Link>
        <Link className="pulsante secondario" to="/"><ArrowLeft aria-hidden="true" size={22} /> Torna all'inizio</Link>
      </div>
    </main>
  );
}
