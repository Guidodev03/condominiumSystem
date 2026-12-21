import { useState } from 'react';
import type { Palazzina } from '../../lib/documenti';

/** Oltre questo numero scorrere non basta più: compare la ricerca (lo studio ha 180 palazzine). */
const SOGLIA_RICERCA = 8;

type Props = {
  id: string;
  palazzine: Palazzina[];
  scelte: string[];
  onCambia: (scelte: string[]) => void;
  errore?: string;
  /** L'elenco non è arrivato: si può chiedere di nuovo senza chiudere il dialogo. */
  onRiprova: () => void;
};

/** Le palazzine di un residente, a caselle. Quelle già spuntate restano in vista anche mentre si cerca. */
export default function SceltaPalazzine({ id, palazzine, scelte, onCambia, errore, onRiprova }: Props) {
  const [cerca, setCerca] = useState('');
  const testo = cerca.trim().toLocaleLowerCase('it');
  const visibili = testo ? palazzine.filter((p) => scelte.includes(p.id) || p.nome.toLocaleLowerCase('it').includes(testo)) : palazzine;

  return (
    <fieldset className="rs-palazzine" aria-describedby={errore ? `${id}-errore` : undefined}>
      <legend>Palazzine</legend>
      {palazzine.length === 0 ? (
        <div className="avviso errore" role="alert">
          <p>L’elenco delle palazzine non è arrivato. Controlla la rete.</p>
          <button type="button" className="pulsante secondario" onClick={onRiprova}>Riprova</button>
        </div>
      ) : (
        <>
          {palazzine.length > SOGLIA_RICERCA && (
            <div className="campo-studio rs-palazzine-cerca">
              <label htmlFor={`${id}-cerca`}>Cerca una palazzina</label>
              <input id={`${id}-cerca`} type="search" autoComplete="off" value={cerca} onChange={(e) => setCerca(e.target.value)} />
            </div>
          )}
          <ul className="rs-palazzine-elenco" data-errore={errore ? true : undefined}>
            {visibili.map((p) => (
              <li key={p.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={scelte.includes(p.id)}
                    onChange={(e) => onCambia(e.target.checked ? [...scelte, p.id] : scelte.filter((x) => x !== p.id))}
                  />
                  {p.nome}
                </label>
              </li>
            ))}
          </ul>
          {visibili.length === 0 && <p className="rs-nota">Nessuna palazzina contiene «{cerca.trim()}».</p>}
          <p className="rs-nota" aria-live="polite">{scelte.length === 1 ? '1 palazzina scelta' : `${scelte.length} palazzine scelte`}</p>
        </>
      )}
      {errore && <p className="rs-errore" id={`${id}-errore`}>{errore}</p>}
    </fieldset>
  );
}
