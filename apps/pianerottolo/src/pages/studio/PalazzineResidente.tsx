import { useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { toast } from 'sonner';
import type { Palazzina } from '../../lib/documenti';
import { impostaPalazzine, type ResidenteStudio } from '../../lib/residenti';
import SceltaPalazzine from './SceltaPalazzine';

type Props = {
  residente: ResidenteStudio;
  palazzine: Palazzina[];
  onRicaricaPalazzine: () => void;
  onFine: (salvato: boolean) => void;
  onCloseAutoFocus: (e: Event) => void;
};

const stesse = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Trasloco o seconda casa: dove abita un residente decide quali documenti vede. */
export default function PalazzineResidente({ residente, palazzine, onRicaricaPalazzine, onFine, onCloseAutoFocus }: Props) {
  const [scelte, setScelte] = useState(residente.idPalazzine);
  const [errore, setErrore] = useState<string>();
  const [invio, setInvio] = useState<'no' | 'in-corso' | 'fallito'>('no');

  async function salva(e: FormEvent) {
    e.preventDefault();
    if (invio === 'in-corso') return;
    if (scelte.length === 0) {
      setErrore(`Scegli almeno una palazzina: senza, ${residente.nome} non vedrebbe più nessun documento.`);
      return;
    }
    if (stesse(scelte, residente.idPalazzine)) return onFine(false); // niente da salvare
    setInvio('in-corso');
    try {
      await impostaPalazzine(residente.user_id, scelte);
      toast.success(`Palazzine di ${residente.nome} aggiornate`);
      onFine(true);
    } catch {
      setInvio('fallito');
    }
  }

  const occupato = invio === 'in-corso';
  return (
    <Dialog.Root open onOpenChange={(aperto) => !aperto && !occupato && onFine(false)}>
      <Dialog.Overlay className="dialogo-velo" />
      <Dialog.Content className="dialogo rs-dialogo-modulo" onCloseAutoFocus={onCloseAutoFocus} aria-busy={occupato}>
        <form onSubmit={salva} noValidate>
          <Dialog.Title>Palazzine di {residente.nome}</Dialog.Title>
          <Dialog.Description>Vedrà i documenti solo delle palazzine spuntate. Le segnalazioni già inviate restano sue.</Dialog.Description>
          <fieldset className="rs-modulo" disabled={occupato}>
            <SceltaPalazzine
              id="pr-palazzine"
              palazzine={palazzine}
              scelte={scelte}
              onCambia={(nuove) => {
                setScelte(nuove);
                setErrore(undefined);
              }}
              errore={errore}
              onRiprova={onRicaricaPalazzine}
            />
          </fieldset>
          {invio === 'fallito' && (
            <p className="avviso errore" role="alert">Palazzine non salvate. Controlla la rete e riprova: le scelte sono ancora qui.</p>
          )}
          <div className="dialogo-azioni">
            <Dialog.Close className="pulsante secondario" disabled={occupato}>Annulla</Dialog.Close>
            <button type="submit" className="pulsante" disabled={occupato}>{occupato ? 'Salvo…' : 'Salva'}</button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}
