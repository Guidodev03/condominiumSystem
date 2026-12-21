import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Download, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { cancellaResidente, contaDaSeguire, scaricaFascicolo } from '../../lib/datiResidente';
import type { ResidenteStudio } from '../../lib/residenti';

type Props = {
  residente: ResidenteStudio;
  titolare: boolean;
  onFine: (cancellato: boolean) => void;
  onCloseAutoFocus: (e: Event) => void;
};

/** I diritti del residente sui suoi dati: averne una copia e farli cancellare. */
export default function DatiResidente({ residente, titolare, onFine, onCloseAutoFocus }: Props) {
  const [passo, setPasso] = useState<'scelta' | 'conferma'>('scelta');
  const [lavoro, setLavoro] = useState<'no' | 'scarico' | 'cancello'>('no');
  const [errore, setErrore] = useState<string | null>(null);
  const [daSeguire, setDaSeguire] = useState(0);
  const titolo = useRef<HTMLHeadingElement>(null);

  // Il pulsante premuto sparisce: il focus passa al titolo della conferma.
  useEffect(() => {
    if (passo !== 'conferma') return;
    titolo.current?.focus();
    contaDaSeguire(residente.user_id).then(setDaSeguire, () => {});
  }, [passo, residente.user_id]);

  async function scarica() {
    setLavoro('scarico');
    setErrore(null);
    try {
      await scaricaFascicolo(residente);
      toast.success('File scaricato', { description: 'Contiene dati personali: consegnalo solo a chi li ha chiesti.' });
    } catch {
      setErrore('Il file non è stato creato: mancava una parte dei dati. Controlla la rete e riprova.');
    } finally {
      setLavoro('no');
    }
  }

  async function cancella() {
    setLavoro('cancello');
    setErrore(null);
    try {
      await cancellaResidente(residente.user_id);
      toast.success('Residente cancellato');
      onFine(true);
    } catch {
      setErrore('Non so se la cancellazione è riuscita. Controlla la rete e riprova.');
      setLavoro('no');
    }
  }

  const occupato = lavoro !== 'no';
  return (
    <Dialog.Root open onOpenChange={(aperto) => !aperto && !occupato && onFine(false)}>
      <Dialog.Overlay className="dialogo-velo" />
      <Dialog.Content className="dialogo" onCloseAutoFocus={onCloseAutoFocus} aria-busy={occupato}>
        {passo === 'scelta' ? (
          <>
            <Dialog.Title>I dati di {residente.nome}</Dialog.Title>
            <Dialog.Description>
              Se {residente.nome} chiede una copia dei suoi dati, scarica il file e consegnalo. Contiene nome, codice, palazzine e segnalazioni con le foto.
            </Dialog.Description>
            {errore && <p className="avviso errore" role="alert">{errore}</p>}
            <div className="rs-dati">
              <button type="button" className="pulsante" onClick={scarica} disabled={occupato}>
                <Download aria-hidden="true" size={18} /> {lavoro === 'scarico' ? 'Preparo il file…' : 'Scarica i dati'}
              </button>
              {titolare ? (
                <button type="button" className="pulsante secondario pericolo" onClick={() => { setErrore(null); setPasso('conferma'); }} disabled={occupato}>
                  <Trash2 aria-hidden="true" size={18} /> Cancella residente
                </button>
              ) : (
                <p className="rs-nota">Per cancellare un residente serve il titolare.</p>
              )}
              <Dialog.Close className="rs-chiudi" disabled={occupato}>Chiudi</Dialog.Close>
            </div>
          </>
        ) : (
          <>
            <Dialog.Title ref={titolo} tabIndex={-1}>Cancellare {residente.nome}?</Dialog.Title>
            <Dialog.Description>
              Spariscono il suo accesso, il nome, i testi e le foto delle segnalazioni. Restano solo palazzina, date e stato dei guasti. Non si può annullare.
            </Dialog.Description>
            {daSeguire > 0 && (
              <p className="avviso info">
                {daSeguire === 1 ? 'Ha 1 guasto ancora da seguire' : `Ha ${daSeguire} guasti ancora da seguire`}: prima di cancellare, annota cosa c’è da riparare.
              </p>
            )}
            {errore && <p className="avviso errore" role="alert">{errore}</p>}
            <div className="dialogo-azioni">
              <Dialog.Close className="pulsante secondario" disabled={occupato}>Annulla</Dialog.Close>
              <button type="button" className="pulsante pericolo" onClick={cancella} disabled={occupato}>
                {lavoro === 'cancello' ? 'Cancello…' : 'Cancella per sempre'}
              </button>
            </div>
          </>
        )}
      </Dialog.Content>
    </Dialog.Root>
  );
}
