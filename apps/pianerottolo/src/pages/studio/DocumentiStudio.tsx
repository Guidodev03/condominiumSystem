import { useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from 'react';
import { FileText, FileUp } from 'lucide-react';
import { toast } from 'sonner';
import VisorePDF from '../../components/VisorePDF';
import { apriDocumento, ultimaAssemblea, type Documento, type Palazzina } from '../../lib/documenti';
import {
  caricaDocumentiDi,
  controllaModulo,
  controllaPDF,
  pubblicaDocumento,
  type ErroriModulo,
  type ModuloDocumento,
} from '../../lib/pubblicaDocumento';
import { caricaPalazzineMie } from '../../lib/segnalazioni';
import './documenti.css';

const VUOTO: ModuloDocumento = { palazzina_id: '', tipo: 'verbale', titolo: '', data_assemblea: '' };
const BOZZA = 'bozza';
const ORDINE_CAMPI = ['palazzina_id', 'data_assemblea', 'titolo', 'file'] as const;

const oggi = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-GG nell'ora locale
const dataItaliana = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const peso = (byte: number) =>
  byte < 1024 * 1024 ? `${Math.max(1, Math.round(byte / 1024))} KB` : `${(byte / 1024 / 1024).toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB`;

export default function DocumentiStudio() {
  const [palazzine, setPalazzine] = useState<Palazzina[] | null>(null);
  const [senzaPalazzine, setSenzaPalazzine] = useState(false);
  const [modulo, setModulo] = useState<ModuloDocumento>(VUOTO);
  const [file, setFile] = useState<File | null>(null);
  const [errori, setErrori] = useState<ErroriModulo>({});
  const [invio, setInvio] = useState<'no' | 'in-corso' | 'fallito' | 'riuscito'>('no');
  const [sopra, setSopra] = useState(false);
  const [presenti, setPresenti] = useState<Documento[] | 'attesa' | 'errore'>('attesa');
  const form = useRef<HTMLFormElement>(null);
  const avviso = useRef<HTMLDivElement>(null);
  // L'id resta lo stesso se si riprova, cambia se cambiano file o palazzina.
  const tentativo = useRef<{ id: string; file: File; palazzina: string } | null>(null);
  const giro = useRef(0);
  const ultimoFile = useRef(0);

  const caricaPalazzine = useCallback(() => {
    setSenzaPalazzine(false);
    caricaPalazzineMie().then(setPalazzine, () => setSenzaPalazzine(true));
  }, []);
  useEffect(caricaPalazzine, [caricaPalazzine]);

  const caricaPresenti = useCallback(async (palazzina_id: string) => {
    const mio = ++giro.current; // se si cambia palazzina in fretta, vale solo l'ultima risposta
    setPresenti('attesa');
    try {
      const docs = await caricaDocumentiDi(palazzina_id);
      if (mio === giro.current) setPresenti(docs);
    } catch {
      if (mio === giro.current) setPresenti('errore');
    }
  }, []);
  useEffect(() => {
    if (modulo.palazzina_id) caricaPresenti(modulo.palazzina_id);
  }, [modulo.palazzina_id, caricaPresenti]);

  useEffect(() => {
    // Durante l'invio i campi sono spenti e il focus va perso: qui lo si rimette dove serve.
    if (invio === 'fallito') avviso.current?.focus();
    if (invio === 'riuscito') form.current?.querySelector<HTMLElement>('[name="titolo"]')?.focus();
  }, [invio]);

  function cambia<C extends keyof ModuloDocumento>(campo: C, valore: ModuloDocumento[C]) {
    setModulo((m) => ({ ...m, [campo]: valore }));
    setErrori((e) => ({ ...e, [campo]: undefined }));
  }

  async function scegliFile(nuovo: File | undefined) {
    if (!nuovo || invio === 'in-corso') return;
    const mio = ++ultimoFile.current;
    const problema = await controllaPDF(nuovo);
    if (mio !== ultimoFile.current) return;
    setFile(problema ? null : nuovo);
    setErrori((e) => ({ ...e, file: problema ?? undefined }));
  }

  async function invia(e: FormEvent) {
    e.preventDefault();
    if (invio === 'in-corso') return;
    const pulito = { ...modulo, titolo: modulo.titolo.trim() };
    const trovati: ErroriModulo = controllaModulo(pulito, oggi());
    if (!file) trovati.file = errori.file ?? 'Scegli il file PDF.';
    setErrori(trovati);
    const primo = ORDINE_CAMPI.find((c) => trovati[c]);
    if (primo || !file) {
      form.current?.querySelector<HTMLElement>(`[name="${primo}"]`)?.focus();
      return;
    }

    const t = tentativo.current;
    if (!t || t.file !== file || t.palazzina !== pulito.palazzina_id) {
      tentativo.current = { id: crypto.randomUUID(), file, palazzina: pulito.palazzina_id };
    }
    setInvio('in-corso');
    try {
      await pubblicaDocumento(tentativo.current!.id, pulito, file);
    } catch {
      setInvio('fallito');
      return;
    }
    tentativo.current = null;
    setInvio('riuscito');
    toast.success('Documento pubblicato', { description: `${pulito.titolo}, ${nomePalazzina}` });
    // Dopo un'assemblea di solito si caricano verbale e preventivi: palazzina e data restano.
    setModulo({ ...pulito, titolo: '' });
    setFile(null);
    caricaPresenti(pulito.palazzina_id);
  }

  const conBozza = file !== null || modulo.titolo.trim() !== '';
  const avvisoData = Array.isArray(presenti) && modulo.palazzina_id ? conseguenza(presenti, modulo, conBozza).avviso : null;
  const nomePalazzina = palazzine?.find((p) => p.id === modulo.palazzina_id)?.nome;

  if (senzaPalazzine) {
    return (
      <>
        <h1>Documenti</h1>
        <div className="avviso errore" role="alert">
          <p>Non riesco a caricare l’elenco delle palazzine. Controlla la rete.</p>
          <button type="button" className="pulsante" onClick={caricaPalazzine}>Riprova</button>
        </div>
      </>
    );
  }

  return (
    <div className="dc">
      <h1>Pubblica un documento</h1>
      <div className="dc-colonne">
        <form ref={form} onSubmit={invia} noValidate aria-busy={invio === 'in-corso'}>
          <fieldset className="dc-campi" disabled={invio === 'in-corso'}>
            <legend className="nascosto">Dati del documento</legend>

            <Campo id="dc-palazzina" nome="Palazzina" errore={errori.palazzina_id}>
              {(aria) => (
                <select {...aria} name="palazzina_id" value={modulo.palazzina_id} onChange={(e) => cambia('palazzina_id', e.target.value)}>
                  <option value="">{palazzine ? 'Scegli…' : 'Carico l’elenco…'}</option>
                  {palazzine?.map((p) => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                </select>
              )}
            </Campo>

            <Campo id="dc-data" nome="Data dell’assemblea" errore={errori.data_assemblea}>
              {(aria) => (
                <input
                  {...aria}
                  name="data_assemblea"
                  type="date"
                  max={oggi()}
                  value={modulo.data_assemblea}
                  onChange={(e) => cambia('data_assemblea', e.target.value)}
                />
              )}
            </Campo>

            <fieldset className="dc-tipo">
              <legend>Tipo</legend>
              {(['verbale', 'preventivo'] as const).map((tipo) => (
                <label key={tipo}>
                  <input type="radio" name="tipo" checked={modulo.tipo === tipo} onChange={() => cambia('tipo', tipo)} />
                  {tipo === 'verbale' ? 'Verbale' : 'Preventivo'}
                </label>
              ))}
            </fieldset>

            <Campo id="dc-titolo" nome="Titolo" errore={errori.titolo}>
              {(aria) => (
                <input
                  {...aria}
                  name="titolo"
                  type="text"
                  maxLength={120}
                  autoComplete="off"
                  placeholder={modulo.tipo === 'verbale' ? 'Es.: Verbale assemblea ordinaria' : 'Es.: Preventivo rifacimento tetto'}
                  value={modulo.titolo}
                  onChange={(e) => cambia('titolo', e.target.value)}
                />
              )}
            </Campo>

            <div className="campo-studio dc-campo">
              <span className="dc-etichetta" id="dc-file-nome">File PDF</span>
              <input
                id="dc-file"
                className="nascosto"
                name="file"
                type="file"
                accept="application/pdf,.pdf"
                aria-labelledby="dc-file-nome dc-file-zona"
                aria-invalid={errori.file ? true : undefined}
                aria-describedby={errori.file ? 'dc-file-errore' : undefined}
                onChange={(e) => {
                  scegliFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <label
                id="dc-file-zona"
                htmlFor="dc-file"
                className="dc-zona"
                data-testid="zona-pdf"
                data-sopra={sopra}
                data-piena={file !== null}
                onDragOver={(e: DragEvent) => {
                  e.preventDefault();
                  setSopra(true);
                }}
                onDragLeave={() => setSopra(false)}
                onDrop={(e: DragEvent) => {
                  e.preventDefault(); // senza, il browser aprirebbe il PDF al posto dell'app
                  setSopra(false);
                  scegliFile(e.dataTransfer.files[0]);
                }}
              >
                {file ? <FileText aria-hidden="true" size={28} strokeWidth={1.5} /> : <FileUp aria-hidden="true" size={28} strokeWidth={1.5} />}
                {file ? (
                  <span>
                    <strong>{file.name}</strong>
                    <small>{peso(file.size)}. Premi per cambiarlo.</small>
                  </span>
                ) : (
                  <span>
                    <strong>Scegli il PDF</strong>
                    <small>oppure trascinalo qui. Massimo 50 MB.</small>
                  </span>
                )}
              </label>
              {errori.file && <p className="dc-errore" id="dc-file-errore">{errori.file}</p>}
            </div>
          </fieldset>

          {invio === 'fallito' && (
            <div ref={avviso} className="avviso errore" role="alert" tabIndex={-1}>
              <p>Documento non pubblicato. Controlla la rete e riprova: quello che hai scritto è ancora qui.</p>
            </div>
          )}
          {avvisoData && <p className="dc-avviso" role="status">{avvisoData}</p>}
          <button className="pulsante" disabled={invio === 'in-corso'}>
            {invio === 'in-corso' ? 'Pubblico…' : 'Pubblica documento'}
          </button>
        </form>

        <Anteprima nomePalazzina={nomePalazzina} modulo={modulo} conBozza={conBozza} presenti={presenti} onRiprova={() => caricaPresenti(modulo.palazzina_id)} />
      </div>
    </div>
  );
}

/**
 * Cosa cambia per i residenti se si pubblica adesso. Usa la stessa regola della loro
 * pagina (`ultimaAssemblea`), con il documento in preparazione già in mezzo agli altri.
 */
function conseguenza(presenti: Documento[], modulo: ModuloDocumento, conBozza: boolean): { dopo: Documento[]; avviso: string | null } {
  const id = modulo.palazzina_id;
  const prima = ultimaAssemblea(presenti).get(id) ?? [];
  const dataPrima = prima[0]?.data_assemblea;
  if (!conBozza || modulo.data_assemblea === '' || modulo.data_assemblea > oggi()) return { dopo: prima, avviso: null };

  const bozza: Documento = { ...modulo, id: BOZZA, storage_path: '', titolo: modulo.titolo.trim() || 'Nuovo documento' };
  const dopo = ultimaAssemblea([...presenti, bozza]).get(id) ?? [];
  let avviso: string | null = null;
  if (dataPrima && modulo.data_assemblea < dataPrima) {
    avviso = `I residenti non lo vedranno: hanno già l’assemblea del ${dataItaliana(dataPrima)}, più recente di questa.`;
  } else if (dataPrima && modulo.data_assemblea > dataPrima) {
    avviso = `I documenti dell’assemblea del ${dataItaliana(dataPrima)} non si vedranno più: i residenti trovano solo l’ultima.`;
  }
  return { dopo, avviso };
}

type Aria = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string };

function Campo({ id, nome, errore, children }: { id: string; nome: string; errore?: string; children: (aria: Aria) => ReactNode }) {
  return (
    <div className="campo-studio dc-campo">
      <label className="dc-etichetta" htmlFor={id}>{nome}</label>
      {children({ id, 'aria-invalid': errore ? true : undefined, 'aria-describedby': errore ? `${id}-errore` : undefined })}
      {errore && <p className="dc-errore" id={`${id}-errore`}>{errore}</p>}
    </div>
  );
}

type PropsAnteprima = {
  nomePalazzina?: string;
  modulo: ModuloDocumento;
  /** C'è già un titolo o un file: altrimenti non c'è ancora niente da mostrare. */
  conBozza: boolean;
  presenti: Documento[] | 'attesa' | 'errore';
  onRiprova: () => void;
};

/** Quello che troverà il residente, con il documento in preparazione già al suo posto. */
function Anteprima({ nomePalazzina, modulo, conBozza, presenti, onRiprova }: PropsAnteprima) {
  const [aperto, setAperto] = useState<{ doc: Documento; url: string } | null>(null);
  const origine = useRef<HTMLElement | null>(null);

  async function apri(doc: Documento) {
    origine.current = document.activeElement as HTMLElement | null;
    try {
      setAperto({ doc, url: await apriDocumento(doc.storage_path) });
    } catch {
      toast.error('Il documento non si è aperto. Controlla la rete e riprova.');
    }
  }

  let contenuto: ReactNode;
  if (!nomePalazzina) {
    contenuto = <p className="dc-nota">Scegli una palazzina per vedere i suoi documenti.</p>;
  } else if (presenti === 'attesa') {
    contenuto = <p className="dc-nota">Un momento…</p>;
  } else if (presenti === 'errore') {
    contenuto = (
      <>
        <p className="dc-nota">Non riesco a caricare i documenti di questa palazzina.</p>
        <button type="button" className="pulsante secondario" onClick={onRiprova}>Riprova</button>
      </>
    );
  } else {
    const esito = conseguenza(presenti, modulo, conBozza);
    contenuto = (
      <>
        {esito.dopo.length === 0 ? (
          <p className="dc-nota">Non ci sono ancora documenti.</p>
        ) : (
          <>
            <p className="dc-assemblea">Assemblea del {dataItaliana(esito.dopo[0].data_assemblea)}</p>
            <ul>
              {esito.dopo.map((d) => (
                <li key={d.id} data-bozza={d.id === BOZZA}>
                  <div>
                    <span className="dc-nota">{d.tipo === 'verbale' ? 'Verbale' : 'Preventivo'}</span>
                    <strong>{d.titolo}</strong>
                  </div>
                  {d.id === BOZZA ? (
                    <span className="dc-nota">Da pubblicare</span>
                  ) : (
                    <button type="button" className="pulsante secondario" onClick={() => apri(d)} aria-label={`Apri ${d.titolo}`}>Apri</button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </>
    );
  }

  return (
    <section className="dc-anteprima" aria-labelledby="dc-anteprima-titolo">
      <h2 id="dc-anteprima-titolo">Cosa vedono i residenti</h2>
      {nomePalazzina && <p className="dc-dove">{nomePalazzina}</p>}
      {contenuto}
      {aperto && (
        <VisorePDF
          titolo={aperto.doc.titolo}
          url={aperto.url}
          onChiudi={() => {
            setAperto(null);
            origine.current?.focus();
          }}
          onApriNelTelefono={() =>
            apriDocumento(aperto.doc.storage_path).then(
              (url) => window.location.assign(url),
              () => toast.error('Il documento non si è aperto. Controlla la rete e riprova.'),
            )
          }
        />
      )}
    </section>
  );
}
