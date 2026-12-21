import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  avvisoPrezzi,
  caricaPagina,
  erroriPagina,
  euro,
  FASCE,
  leggiPrezzo,
  MAX_TESTO,
  messaggioSalvato,
  quando,
  salvaPagina,
  type ErroriPagina,
  type ModuloPagina,
  type PaginaPubblica as Pagina,
} from '../../lib/pagina';
import { filtra, SPIEGAZIONE } from '../../lib/campi';
import './pagina.css';

type Campo = keyof ErroriPagina;
type Scritto = Record<Campo, string>;
const ORDINE: Campo[] = ['testo', ...FASCE.map((f) => f.campo)];

const daPagina = (p: Pagina): Scritto => ({
  testo: p.testo,
  prezzo_fino_50: String(p.prezzo_fino_50),
  prezzo_51_150: String(p.prezzo_51_150),
  prezzo_oltre_150: String(p.prezzo_oltre_150),
});
const comeModulo = (s: Scritto): ModuloPagina => ({
  testo: s.testo,
  prezzo_fino_50: leggiPrezzo(s.prezzo_fino_50),
  prezzo_51_150: leggiPrezzo(s.prezzo_51_150),
  prezzo_oltre_150: leggiPrezzo(s.prezzo_oltre_150),
});

/** Solo il titolare arriva qui (vedi App.tsx); se ci arrivasse un altro, la RLS non salverebbe niente. */
export default function PaginaPubblica() {
  const [salvata, setSalvata] = useState<Pagina | 'attesa' | 'errore'>('attesa');
  const [scritto, setScritto] = useState<Scritto | null>(null);
  const [errori, setErrori] = useState<ErroriPagina>({});
  const [invio, setInvio] = useState<'no' | 'in-corso' | 'fallito'>('no');
  const [fascia, setFascia] = useState<Campo>('prezzo_fino_50');
  const [rifiutato, setRifiutato] = useState<Campo | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const avviso = useRef<HTMLDivElement>(null);

  const carica = useCallback(() => {
    setSalvata('attesa');
    caricaPagina().then(
      (p) => {
        setSalvata(p);
        setScritto(daPagina(p));
      },
      () => setSalvata('errore'),
    );
  }, []);
  useEffect(carica, [carica]);

  const cambiato = scritto !== null && typeof salvata === 'object' && ORDINE.some((c) => scritto[c] !== daPagina(salvata)[c]);

  // Chiudendo la scheda con modifiche non salvate il browser chiede conferma.
  useEffect(() => {
    if (!cambiato) return;
    const ferma = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', ferma);
    return () => window.removeEventListener('beforeunload', ferma);
  }, [cambiato]);

  useEffect(() => {
    if (invio === 'fallito') avviso.current?.focus();
  }, [invio]);

  if (salvata === 'errore') {
    return (
      <>
        <h1>Pagina pubblica</h1>
        <div className="avviso errore" role="alert">
          <p>Non riesco a caricare la pagina pubblica. Controlla la rete.</p>
          <button type="button" className="pulsante" onClick={carica}>Riprova</button>
        </div>
      </>
    );
  }
  if (salvata === 'attesa' || !scritto) {
    return (
      <>
        <h1>Pagina pubblica</h1>
        <p role="status">Un momento…</p>
      </>
    );
  }

  function cambia(campo: Campo, valore: string) {
    setScritto((s) => ({ ...s!, [campo]: valore }));
    setErrori((e) => ({ ...e, [campo]: undefined }));
  }

  /** Nei prezzi entrano solo cifre: una lettera o una virgola non arriva nemmeno nel campo. */
  function cambiaPrezzo(campo: Campo, valore: string) {
    const esito = filtra('cifre', scritto![campo], valore);
    // La spiegazione resta finché si è nel campo: sparire al tasto dopo la farebbe solo lampeggiare.
    if (esito.rifiutato) setRifiutato(campo);
    else cambia(campo, esito.valore);
  }

  async function invia(e: FormEvent) {
    e.preventDefault();
    if (invio === 'in-corso' || !scritto) return;
    const modulo = comeModulo(scritto);
    const trovati = erroriPagina(modulo);
    setErrori(trovati);
    const primo = ORDINE.find((c) => trovati[c]);
    if (primo) {
      form.current?.querySelector<HTMLElement>(`[name="${primo}"]`)?.focus();
      return;
    }
    setInvio('in-corso');
    try {
      const nuova = await salvaPagina({
        testo: modulo.testo!.trim(),
        prezzo_fino_50: modulo.prezzo_fino_50!,
        prezzo_51_150: modulo.prezzo_51_150!,
        prezzo_oltre_150: modulo.prezzo_oltre_150!,
      });
      setSalvata(nuova);
      setScritto(daPagina(nuova));
      setInvio('no');
      toast.success(messaggioSalvato(nuova.updated_at));
    } catch {
      setInvio('fallito');
    }
  }

  const modulo = comeModulo(scritto);
  const avvisoFasce = avvisoPrezzi(modulo);
  const restano = MAX_TESTO - scritto.testo.trim().length;
  const aria = (campo: Campo, ...altri: string[]) => ({
    id: `pp-${campo}`,
    name: campo,
    'aria-invalid': errori[campo] ? (true as const) : undefined,
    'aria-describedby': [...altri, errori[campo] ? `pp-${campo}-errore` : ''].filter(Boolean).join(' ') || undefined,
  });
  const errore = (campo: Campo) => errori[campo] && <p className="pp-errore" id={`pp-${campo}-errore`}>{errori[campo]}</p>;

  return (
    <div className="pp">
      <h1>Pagina pubblica</h1>
      <p className="pp-ultimo">Ultimo salvataggio: {quando(salvata.updated_at)}</p>

      <div className="pp-colonne">
        <form ref={form} onSubmit={invia} noValidate aria-busy={invio === 'in-corso'}>
          <fieldset className="pp-campi" disabled={invio === 'in-corso'}>
            <legend className="nascosto">Testo e prezzi della pagina pubblica</legend>

            <div className="campo-studio pp-campo">
              <label htmlFor="pp-testo">Testo di presentazione</label>
              <p className="pp-aiuto" id="pp-testo-aiuto">Lo leggono i colleghi sopra i prezzi. Una riga vuota comincia un nuovo paragrafo.</p>
              <textarea
                {...aria('testo', 'pp-testo-aiuto', 'pp-testo-conta')}
                rows={8}
                value={scritto.testo}
                onChange={(e) => cambia('testo', e.target.value)}
              />
              <p className="pp-conta" id="pp-testo-conta" data-troppo={restano < 0}>
                {restano >= 0 ? `Ancora ${restano} caratteri` : `${-restano} caratteri di troppo`}
              </p>
              {errore('testo')}
            </div>

            <fieldset className="pp-prezzi">
              <legend>Prezzo al mese, in euro</legend>
              {FASCE.map(({ campo, nome }) => (
                <div key={campo} className="campo-studio pp-campo">
                  <label htmlFor={`pp-${campo}`}>{nome} condomini</label>
                  <div className="pp-euro">
                    <input
                      {...aria(campo, `pp-${campo}-filtro`)}
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      autoComplete="off"
                      value={scritto[campo]}
                      onFocus={() => setFascia(campo)}
                      onBlur={() => setRifiutato(null)}
                      onChange={(e) => cambiaPrezzo(campo, e.target.value)}
                    />
                    <span aria-hidden="true">€</span>
                  </div>
                  {/* Sempre presente, anche vuoto: un lettore di schermo annuncia solo le regioni che c'erano già. */}
                  <p className="pp-filtro" id={`pp-${campo}-filtro`} aria-live="polite">
                    {rifiutato === campo ? SPIEGAZIONE.cifre : ''}
                  </p>
                  {errore(campo)}
                </div>
              ))}
            </fieldset>
          </fieldset>

          {avvisoFasce && <p className="pp-avviso" role="status">{avvisoFasce}</p>}
          {invio === 'fallito' && (
            <div ref={avviso} className="avviso errore" role="alert" tabIndex={-1}>
              <p>Pagina non salvata. Controlla la rete e riprova: quello che hai scritto è ancora qui.</p>
            </div>
          )}
          <div className="pp-azioni">
            <button className="pulsante" disabled={invio === 'in-corso'}>{invio === 'in-corso' ? 'Salvo…' : 'Salva'}</button>
            {cambiato && invio !== 'in-corso' && <span className="pp-modifiche">Modifiche non ancora salvate</span>}
          </div>
        </form>

        <Anteprima modulo={modulo} fascia={fascia} onFascia={setFascia} />
      </div>
    </div>
  );
}

/**
 * La pagina del collega in piccolo, con quello che c'è nel modulo adesso.
 * Come la vetrina (Task 9): si sceglie la propria fascia e si vede un solo prezzo, grande.
 */
function Anteprima({ modulo, fascia, onFascia }: { modulo: ModuloPagina; fascia: Campo; onFascia: (c: Campo) => void }) {
  const scelta = FASCE.find((f) => f.campo === fascia) ?? FASCE[0];
  const prezzo = modulo[scelta.campo];
  const paragrafi = (modulo.testo ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  return (
    <section className="pp-anteprima" aria-labelledby="pp-anteprima-titolo">
      <h2 id="pp-anteprima-titolo">Come la vede un collega</h2>
      <p className="pp-aiuto">Cambia mentre scrivi. Online va solo dopo «Salva».</p>
      <div className="pp-foglio">
        {paragrafi.length ? paragrafi.map((p, i) => <p key={i} className="pp-testo">{p}</p>) : <p className="pp-aiuto">Qui va il testo.</p>}
        <p className="pp-domanda">Quanti condomini amministri?</p>
        <div className="pp-fasce">
          {FASCE.map((f) => (
            <button key={f.campo} type="button" aria-pressed={f.campo === scelta.campo} onClick={() => onFascia(f.campo)}>
              {f.nome}
            </button>
          ))}
        </div>
        <p className="pp-prezzo">
          <strong>{prezzo !== undefined && Number.isInteger(prezzo) && prezzo > 0 ? euro(prezzo) : '—'}</strong>
          <span>al mese</span>
        </p>
      </div>
    </section>
  );
}
