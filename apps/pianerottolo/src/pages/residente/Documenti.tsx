import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apriDocumento, caricaDocumenti, ultimaAssemblea, type Documento, type Palazzina } from '../../lib/documenti';

const dataItaliana = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

export default function Documenti() {
  const [stato, setStato] = useState<'attesa' | 'errore' | 'pronto'>('attesa');
  const [palazzine, setPalazzine] = useState<Palazzina[]>([]);
  const [perPalazzina, setPerPalazzina] = useState<Map<string, Documento[]>>(new Map());
  const [aprendo, setAprendo] = useState<string | null>(null);
  const [erroreApertura, setErroreApertura] = useState(false);

  async function carica() {
    setStato('attesa');
    try {
      const { documenti, palazzine } = await caricaDocumenti();
      setPalazzine(palazzine);
      setPerPalazzina(ultimaAssemblea(documenti));
      setStato('pronto');
    } catch {
      setStato('errore');
    }
  }

  useEffect(() => {
    carica();
  }, []);

  async function apri(doc: Documento) {
    setAprendo(doc.id);
    setErroreApertura(false);
    try {
      // Stessa scheda: su iPhone window.open dopo un'attesa viene bloccato.
      window.location.assign(await apriDocumento(doc.storage_path));
    } catch {
      setErroreApertura(true);
    } finally {
      setAprendo(null);
    }
  }

  // Il nome della palazzina come titolo serve solo a chi ne ha più di una.
  const piuPalazzine = palazzine.length > 1;

  return (
    <main>
      <Link className="pulsante secondario" to="/">← Torna all'inizio</Link>
      <h1>I documenti della mia palazzina</h1>

      {stato === 'attesa' && <p role="status">Un momento…</p>}
      {stato === 'errore' && (
        <div className="avviso errore" role="alert">
          <p><strong>Manca la rete.</strong> Riprovate tra poco.</p>
          <button className="pulsante" onClick={carica}>Riprova</button>
        </div>
      )}
      {erroreApertura && (
        <div className="avviso errore" role="alert">
          <p>Il documento non si è aperto. Riprovate tra poco.</p>
        </div>
      )}

      {stato === 'pronto' &&
        palazzine.map((p) => {
          const docs = perPalazzina.get(p.id) ?? [];
          return (
            <section key={p.id}>
              {piuPalazzine && <h2>{p.nome}</h2>}
              {docs.length === 0 ? (
                <p>Non ci sono ancora documenti.</p>
              ) : (
                <>
                  <p>Assemblea del {dataItaliana(docs[0].data_assemblea)}</p>
                  <ul className="pila elenco-documenti">
                    {docs.map((d) => (
                      <li key={d.id} className="documento">
                        <span>{d.tipo === 'verbale' ? '📄 Verbale' : '💶 Preventivo'}</span>
                        <strong>{d.titolo}</strong>
                        <button className="pulsante" onClick={() => apri(d)} disabled={aprendo !== null}>
                          {aprendo === d.id ? 'Apro…' : 'Apri'}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          );
        })}
    </main>
  );
}
