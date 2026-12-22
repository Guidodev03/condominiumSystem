import { useEffect, useRef, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { toast } from 'sonner';
import type { Palazzina } from '../../lib/documenti';
import { creaPalazzina } from '../../lib/palazzine';

type Errori = { nome?: string; indirizzo?: string };
type Fase = 'modulo' | 'in-corso' | 'errore';

const NOME_USATO = 'C’è già una palazzina con questo nome.';

type Props = { onFine: (creata: Palazzina | null) => void; onCloseAutoFocus: (e: Event) => void };

/** Un condominio nuovo in gestione: nome e indirizzo. Cifre e virgole servono («Via Milano 12, Brescia»). */
export default function NuovaPalazzina({ onFine, onCloseAutoFocus }: Props) {
  const [fase, setFase] = useState<Fase>('modulo');
  const [nome, setNome] = useState('');
  const [indirizzo, setIndirizzo] = useState('');
  const [errori, setErrori] = useState<Errori>({});
  const campoNome = useRef<HTMLInputElement>(null);
  const campoIndirizzo = useRef<HTMLInputElement>(null);

  // Il campo era disattivato mentre si aspettava la risposta: il focus si sposta dopo che torna attivo.
  useEffect(() => {
    if (fase === 'modulo' && errori.nome === NOME_USATO) campoNome.current?.focus();
  }, [fase, errori.nome]);

  async function aggiungi(e?: FormEvent) {
    e?.preventDefault();
    if (fase === 'in-corso') return;
    const n = nome.trim();
    const i = indirizzo.trim();
    const trovati: Errori = {};
    if (!n) trovati.nome = 'Scrivi il nome della palazzina.';
    if (!i) trovati.indirizzo = 'Scrivi l’indirizzo.';
    setErrori(trovati);
    if (trovati.nome) return campoNome.current?.focus();
    if (trovati.indirizzo) return campoIndirizzo.current?.focus();

    setFase('in-corso');
    try {
      const esito = await creaPalazzina(n, i);
      if (esito === 'nome-usato') {
        setFase('modulo');
        setErrori({ nome: NOME_USATO });
        return;
      }
      toast.success(`${esito.nome} aggiunta`);
      onFine(esito);
    } catch {
      setFase('errore');
    }
  }

  const occupato = fase === 'in-corso';
  return (
    <Dialog.Root open onOpenChange={(aperto) => !aperto && !occupato && onFine(null)}>
      <Dialog.Overlay className="dialogo-velo" />
      <Dialog.Content className="dialogo rs-dialogo-modulo" onCloseAutoFocus={onCloseAutoFocus} aria-busy={occupato}>
        <form onSubmit={aggiungi} noValidate>
          <Dialog.Title>Nuova palazzina</Dialog.Title>
          <Dialog.Description>Dopo potrai aggiungere i suoi residenti e pubblicare i suoi documenti.</Dialog.Description>
          <fieldset className="rs-modulo" disabled={occupato}>
            <div className="campo-studio">
              <label htmlFor="np-nome">Nome</label>
              <input
                ref={campoNome}
                id="np-nome"
                type="text"
                autoComplete="off"
                maxLength={120}
                value={nome}
                aria-invalid={errori.nome ? true : undefined}
                aria-describedby={['np-nome-aiuto', errori.nome && 'np-nome-errore'].filter(Boolean).join(' ')}
                onChange={(e) => {
                  setNome(e.target.value);
                  setErrori((x) => ({ ...x, nome: undefined }));
                }}
              />
              <p className="rs-nota" id="np-nome-aiuto">Come la vedranno studio e residenti, per esempio «Condominio Via Milano 12».</p>
              {errori.nome && <p className="rs-errore" id="np-nome-errore">{errori.nome}</p>}
            </div>
            <div className="campo-studio">
              <label htmlFor="np-indirizzo">Indirizzo</label>
              <input
                ref={campoIndirizzo}
                id="np-indirizzo"
                type="text"
                autoComplete="off"
                maxLength={200}
                value={indirizzo}
                aria-invalid={errori.indirizzo ? true : undefined}
                aria-describedby={['np-indirizzo-aiuto', errori.indirizzo && 'np-indirizzo-errore'].filter(Boolean).join(' ')}
                onChange={(e) => {
                  setIndirizzo(e.target.value);
                  setErrori((x) => ({ ...x, indirizzo: undefined }));
                }}
              />
              <p className="rs-nota" id="np-indirizzo-aiuto">Via, numero civico e comune.</p>
              {errori.indirizzo && <p className="rs-errore" id="np-indirizzo-errore">{errori.indirizzo}</p>}
            </div>
          </fieldset>
          {fase === 'errore' && (
            <p className="avviso errore" role="alert">Non è arrivata la conferma. Controlla la rete e riprova.</p>
          )}
          <div className="dialogo-azioni">
            <button type="button" className="pulsante secondario" onClick={() => onFine(null)} disabled={occupato}>Annulla</button>
            <button type="submit" className="pulsante" disabled={occupato}>
              {occupato ? 'Aggiungo…' : fase === 'errore' ? 'Riprova' : 'Aggiungi palazzina'}
            </button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}
