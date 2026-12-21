import { useState, type Ref } from 'react';
import { createPortal } from 'react-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { Copy, Printer } from 'lucide-react';
import QRCode from 'qrcode';
import { toast } from 'sonner';
import { urlAccesso, type ResidenteStudio } from '../../lib/residenti';

// La lettera con il QR serve in due momenti: un residente nuovo e un codice rigenerato.
// Il segreto si legge una volta sola, quindi il dialogo non si chiude senza averla stampata o copiata.

type Destinatario = Pick<ResidenteStudio, 'nome' | 'codice' | 'palazzine'>;
const elenco = new Intl.ListFormat('it', { type: 'conjunction' });

/** Il link per entrare e il suo QR in SVG, che in stampa resta nitido a qualunque grandezza. */
export async function preparaLettera(codice: string, segreto: string): Promise<{ url: string; qr: string }> {
  const url = urlAccesso(window.location.origin, codice, segreto);
  const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 4 });
  return { url, qr: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` };
}

/** Chiudere senza aver stampato né copiato: la prima volta si avvisa, la seconda si chiude. */
export function useAvvisoStampa() {
  const [salvata, setSalvata] = useState(false);
  const [avvisato, setAvvisato] = useState(false);
  return {
    avvisato,
    segnaSalvata: () => {
      setSalvata(true);
      setAvvisato(false);
    },
    puoChiudere: () => {
      if (salvata || avvisato) return true;
      setAvvisato(true);
      return false;
    },
  };
}

type Props = {
  residente: Destinatario;
  url: string;
  qr: string;
  titolo: string;
  titoloRef: Ref<HTMLHeadingElement>;
  avvisato: boolean;
  /** Un residente nuovo non ha lettere vecchie da spegnere: la frase non serve. */
  primaLettera?: boolean;
  onSalvata: () => void;
  onChiudi: () => void;
};

/** Il passo «lettera» dentro un dialogo: il foglio a sinistra, cosa farne a destra. */
export function LetteraPronta({ residente, url, qr, titolo, titoloRef, avvisato, primaLettera = false, onSalvata, onChiudi }: Props) {
  const lettera = <Lettera residente={residente} qr={qr} primaLettera={primaLettera} />;

  async function copia() {
    try {
      await navigator.clipboard.writeText(url);
      onSalvata(); // il codice è al sicuro: non serve più l'avviso
      toast.success('Link copiato');
    } catch {
      toast.error('Il browser non permette di copiare. Stampa la lettera.');
    }
  }

  return (
    <>
      <div className="rs-foglio">{lettera}</div>
      <div className="rs-azioni">
        <Dialog.Title ref={titoloRef} tabIndex={-1}>{titolo}</Dialog.Title>
        <Dialog.Description>Stampala adesso: per sicurezza il codice non si può rivedere dopo aver chiuso.</Dialog.Description>
        <button
          type="button"
          className="pulsante"
          onClick={() => {
            window.print();
            onSalvata();
          }}
        >
          <Printer aria-hidden="true" size={18} /> Stampa lettera
        </button>
        <button type="button" className="pulsante secondario" onClick={copia}>
          <Copy aria-hidden="true" size={18} /> Copia il link
        </button>
        {avvisato && (
          <p className="avviso errore" role="alert">
            Non hai ancora stampato. Se chiudi, {residente.nome} resta senza accesso finché non crei un altro codice.
          </p>
        )}
        <button type="button" className="rs-chiudi" onClick={onChiudi}>{avvisato ? 'Chiudi senza stampare' : 'Chiudi'}</button>
      </div>
      {createPortal(<div className="lettera-stampa">{lettera}</div>, document.body)}
    </>
  );
}

/** La lettera vera, uguale sullo schermo e su carta. La legge un residente, magari anziano: testo grande e voi. */
function Lettera({ residente, qr, primaLettera }: { residente: Destinatario; qr: string; primaLettera: boolean }) {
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
      <p><strong>Conservate questa lettera e non datela ad altri:</strong> chi ha il codice può entrare al vostro posto.{!primaLettera && ' Le lettere precedenti non funzionano più.'}</p>
      <p className="lettera-piede">Serve aiuto? Telefonate allo studio: 030 1234567.<br />Codice residente: {residente.codice}</p>
    </article>
  );
}
