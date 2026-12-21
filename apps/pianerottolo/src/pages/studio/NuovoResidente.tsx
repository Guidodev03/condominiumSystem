import { useEffect, useRef, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { filtra, SPIEGAZIONE } from '../../lib/campi';
import type { Palazzina } from '../../lib/documenti';
import { creaResidente } from '../../lib/residenti';
import { LetteraPronta, preparaLettera, useAvvisoStampa } from './Lettera';
import SceltaPalazzine from './SceltaPalazzine';

type Errori = { nome?: string; palazzine?: string };
type Fase =
  | { nome: 'modulo' | 'in-corso' | 'errore' }
  | { nome: 'lettera'; residente: { nome: string; codice: string; palazzine: string[] }; url: string; qr: string };

type Props = {
  palazzine: Palazzina[];
  /** La palazzina scelta nel filtro della pagina: di solito si aggiunge qualcuno proprio lì. */
  preselezionata: string;
  onRicaricaPalazzine: () => void;
  onFine: (creato: boolean) => void;
  onCloseAutoFocus: (e: Event) => void;
};

/** Due passi nello stesso dialogo: chi è e dove abita, poi la sua lettera da stampare. */
export default function NuovoResidente({ palazzine, preselezionata, onRicaricaPalazzine, onFine, onCloseAutoFocus }: Props) {
  const [fase, setFase] = useState<Fase>({ nome: 'modulo' });
  const [nome, setNome] = useState('');
  const [scelte, setScelte] = useState<string[]>(preselezionata ? [preselezionata] : []);
  const [errori, setErrori] = useState<Errori>({});
  const [rifiutato, setRifiutato] = useState(false);
  const avviso = useAvvisoStampa();
  const campoNome = useRef<HTMLInputElement>(null);
  const modulo = useRef<HTMLFormElement>(null);
  const titolo = useRef<HTMLHeadingElement>(null);

  // Il modulo sparisce: il focus passa al titolo della lettera, che dice cosa è successo.
  useEffect(() => {
    if (fase.nome === 'lettera') titolo.current?.focus();
  }, [fase.nome]);

  function cambiaNome(valore: string) {
    const esito = filtra('nome', nome, valore);
    if (esito.rifiutato) return setRifiutato(true);
    setNome(esito.valore);
    setErrori((e) => ({ ...e, nome: undefined }));
  }

  async function aggiungi(e?: FormEvent) {
    e?.preventDefault();
    if (fase.nome === 'in-corso') return;
    const pulito = nome.trim();
    const trovati: Errori = {};
    if (!pulito) trovati.nome = 'Scrivi nome e cognome del residente.';
    if (scelte.length === 0) trovati.palazzine = 'Scegli almeno una palazzina.';
    setErrori(trovati);
    if (trovati.nome) return campoNome.current?.focus();
    if (trovati.palazzine) return modulo.current?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus();

    setFase({ nome: 'in-corso' });
    try {
      const creato = await creaResidente(pulito, scelte);
      const nomi = palazzine.filter((p) => scelte.includes(p.id)).map((p) => p.nome).sort();
      setFase({ nome: 'lettera', residente: { nome: pulito, codice: creato.codice, palazzine: nomi }, ...(await preparaLettera(creato.codice, creato.segreto)) });
    } catch {
      setFase({ nome: 'errore' });
    }
  }

  function chiudi() {
    if (fase.nome === 'in-corso') return; // il residente potrebbe nascere adesso: chiudere vorrebbe dire perdere la lettera
    if (fase.nome === 'lettera') {
      if (avviso.puoChiudere()) onFine(true);
      return;
    }
    onFine(false);
  }

  const occupato = fase.nome === 'in-corso';
  return (
    <Dialog.Root open onOpenChange={(aperto) => !aperto && chiudi()}>
      <Dialog.Overlay className="dialogo-velo" />
      <Dialog.Content
        className={`dialogo ${fase.nome === 'lettera' ? 'rs-dialogo-lettera' : 'rs-dialogo-modulo'}`}
        onCloseAutoFocus={onCloseAutoFocus}
        aria-busy={occupato}
      >
        {fase.nome === 'lettera' ? (
          <LetteraPronta
            residente={fase.residente}
            url={fase.url}
            qr={fase.qr}
            titolo={`${fase.residente.nome} è nel Pianerottolo: stampa la sua lettera`}
            titoloRef={titolo}
            avvisato={avviso.avvisato}
            primaLettera
            onSalvata={avviso.segnaSalvata}
            onChiudi={chiudi}
          />
        ) : (
          <form ref={modulo} onSubmit={aggiungi} noValidate>
            <Dialog.Title>Nuovo residente</Dialog.Title>
            <Dialog.Description>Dopo averlo aggiunto stampi la sua lettera con il codice QR per entrare.</Dialog.Description>
            <fieldset className="rs-modulo" disabled={occupato}>
              <div className="campo-studio">
                <label htmlFor="nr-nome">Nome e cognome</label>
                <input
                  ref={campoNome}
                  id="nr-nome"
                  type="text"
                  autoComplete="off"
                  maxLength={100}
                  value={nome}
                  aria-invalid={errori.nome ? true : undefined}
                  aria-describedby={['nr-nome-aiuto', errori.nome && 'nr-nome-errore'].filter(Boolean).join(' ')}
                  onChange={(e) => cambiaNome(e.target.value)}
                  onBlur={() => setRifiutato(false)}
                />
                <p className="rs-nota" id="nr-nome-aiuto">Il codice si crea dal cognome: Rossi diventa ROSSI01.</p>
                {/* Sempre presente, anche vuoto: un lettore di schermo annuncia solo le regioni che c'erano già. */}
                <p className="rs-filtro" aria-live="polite">{rifiutato ? SPIEGAZIONE.nome : ''}</p>
                {errori.nome && <p className="rs-errore" id="nr-nome-errore">{errori.nome}</p>}
              </div>
              <SceltaPalazzine
                id="nr-palazzine"
                palazzine={palazzine}
                scelte={scelte}
                onCambia={(nuove) => {
                  setScelte(nuove);
                  setErrori((e) => ({ ...e, palazzine: undefined }));
                }}
                errore={errori.palazzine}
                onRiprova={onRicaricaPalazzine}
              />
            </fieldset>
            {fase.nome === 'errore' && (
              <p className="avviso errore" role="alert">
                Non è arrivata la conferma. Controlla la rete, poi cerca «{nome.trim()}» nell’elenco prima di riprovare, per non aggiungerlo due volte.
              </p>
            )}
            <div className="dialogo-azioni">
              <button type="button" className="pulsante secondario" onClick={chiudi} disabled={occupato}>Annulla</button>
              <button type="submit" className="pulsante" disabled={occupato}>
                {occupato ? 'Aggiungo…' : fase.nome === 'errore' ? 'Riprova' : 'Aggiungi residente'}
              </button>
            </div>
          </form>
        )}
      </Dialog.Content>
    </Dialog.Root>
  );
}
