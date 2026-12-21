import { useEffect, useId, useRef, useState } from 'react';
import { disegnaPDF } from '../lib/pdf';

type Props = {
  titolo: string;
  url: string;
  onChiudi: () => void;
  /** Piano B: il visore del telefono, se pdf.js non ce la fa (browser troppo vecchio). */
  onApriNelTelefono: () => void;
};

/**
 * Pannello che entra da destra: su computer occupa circa il 60 % dello schermo,
 * sul telefono tutto lo schermo. Il documento resta dentro l'app.
 */
export default function VisorePDF({ titolo, url, onChiudi, onApriNelTelefono }: Props) {
  const idTitolo = useId();
  const pagine = useRef<HTMLDivElement>(null);
  const chiudi = useRef<HTMLButtonElement>(null);
  const [stato, setStato] = useState<'attesa' | 'pronto' | 'errore'>('attesa');

  useEffect(() => {
    chiudi.current?.focus();
    // Mentre il pannello è aperto, la lista dietro non deve scorrere.
    const prima = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prima;
    };
  }, []);

  useEffect(() => {
    // Un foglio nuovo a ogni giro: se un disegno precedente è ancora in corso finisce
    // su quello vecchio, già staccato, e le pagine non escono doppie.
    const foglio = document.createElement('div');
    foglio.className = 'pagine-pdf';
    pagine.current!.replaceChildren(foglio);
    let attuale = true;
    setStato('attesa');
    disegnaPDF(url, foglio).then(
      () => attuale && setStato('pronto'),
      () => attuale && setStato('errore'),
    );
    return () => {
      attuale = false;
    };
  }, [url]);

  return (
    <div className="velo" onClick={onChiudi}>
      <div
        className="pannello"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitolo}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onChiudi()}
      >
        <header className="pannello-testa">
          <h2 id={idTitolo}>{titolo}</h2>
          <button ref={chiudi} className="pulsante" onClick={onChiudi}>
            <span aria-hidden="true">✕</span> Chiudi
          </button>
        </header>
        <div className="pannello-corpo">
          {stato === 'attesa' && <p role="status">Apro il documento…</p>}
          {stato === 'errore' && (
            <div className="avviso errore" role="alert">
              <p>Il documento non si vede qui dentro.</p>
              <button className="pulsante" onClick={onApriNelTelefono}>Apri nel telefono</button>
            </div>
          )}
          <div ref={pagine} />
        </div>
      </div>
    </div>
  );
}
