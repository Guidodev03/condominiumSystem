import { useCallback, useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { caricaStaff, reinviaInvito, rimuoviDipendente, type PersonaStudio } from '../../lib/dipendenti';
import AggiungiDipendente from './AggiungiDipendente';
import './dipendenti.css';

/** Chi non è ancora entrato non ha usato l'email di invito (vedi elenco_staff). */
const stato = (p: PersonaStudio) =>
  p.ruolo === 'titolare' ? { classe: 'titolare', testo: 'Titolare' } : p.ultimo_accesso ? { classe: 'attivo', testo: 'Attivo' } : { classe: 'attesa', testo: 'Invito in attesa' };

/** Le persone dello studio. La vede solo il titolare: menu, rotta e database lo controllano tutti e tre. */
export default function Dipendenti() {
  const [persone, setPersone] = useState<PersonaStudio[] | null>(null);
  const [errore, setErrore] = useState(false);
  const [aggiungi, setAggiungi] = useState(false);
  const [daTogliere, setDaTogliere] = useState<PersonaStudio | null>(null);
  const [inviando, setInviando] = useState<string | null>(null);
  const origine = useRef<HTMLElement | null>(null);
  const pulsanteAggiungi = useRef<HTMLButtonElement>(null);

  const carica = useCallback(async () => {
    try {
      setPersone(await caricaStaff());
      setErrore(false);
    } catch {
      setErrore(true);
    }
  }, []);
  useEffect(() => void carica(), [carica]);

  /** Il dialogo si chiude e il focus torna al pulsante che l'aveva aperto. */
  const ricordaOrigine = () => {
    origine.current = document.activeElement as HTMLElement | null;
  };
  const tornaAllOrigine = (e: Event) => {
    e.preventDefault();
    origine.current?.focus();
  };

  async function reinvia(p: PersonaStudio) {
    setInviando(p.user_id);
    try {
      await reinviaInvito(p.email);
      toast.success(`Invito mandato di nuovo a ${p.email}`);
    } catch {
      toast.error('L’email non è partita. Riprova tra qualche minuto.');
    } finally {
      setInviando(null);
    }
  }

  const dipendenti = persone?.filter((p) => p.ruolo === 'dipendente') ?? [];
  return (
    <div className="dp">
      <div className="dp-testa">
        <div>
          <h1>Dipendenti</h1>
          <p className="dp-nota">Chi lavora nello studio ed entra nel Pianerottolo con la sua email.</p>
        </div>
        <button
          ref={pulsanteAggiungi}
          type="button"
          className="pulsante"
          onClick={() => {
            ricordaOrigine();
            setAggiungi(true);
          }}
        >
          <UserPlus aria-hidden="true" size={18} /> Aggiungi dipendente
        </button>
      </div>

      {errore && (
        <div className="avviso errore" role="alert">
          <p>Non riesco a caricare le persone dello studio. Controlla la rete.</p>
          <button type="button" className="pulsante" onClick={carica}>Riprova</button>
        </div>
      )}

      {!persone && !errore && <p role="status">Un momento…</p>}

      {persone && !errore && (
        <>
          <ul className="dp-lista">
            {persone.map((p) => {
              const s = stato(p);
              return (
                <li key={p.user_id}>
                  <div>
                    <strong>{p.nome}</strong>
                    <span className="dp-nota">{p.email}</span>
                  </div>
                  <span className={`dp-stato ${s.classe}`}>{s.testo}</span>
                  {p.ruolo === 'dipendente' && (
                    <div className="dp-azioni">
                      {!p.ultimo_accesso && (
                        <button
                          type="button"
                          className="pulsante secondario"
                          aria-label={`Reinvia invito a ${p.nome}`}
                          disabled={inviando === p.user_id}
                          onClick={() => reinvia(p)}
                        >
                          {inviando === p.user_id ? 'Mando…' : 'Reinvia invito'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="pulsante secondario pericolo"
                        aria-label={`Rimuovi ${p.nome}`}
                        onClick={() => {
                          ricordaOrigine();
                          setDaTogliere(p);
                        }}
                      >
                        Rimuovi
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {dipendenti.length === 0 && (
            <p className="dp-vuoto">Per ora nello studio ci sei solo tu. Aggiungi chi lavora con te: riceverà un’email per scegliere la password.</p>
          )}
        </>
      )}

      {aggiungi && (
        <AggiungiDipendente
          onFine={(aggiunto) => {
            setAggiungi(false);
            if (aggiunto) carica();
          }}
          onCloseAutoFocus={tornaAllOrigine}
        />
      )}

      {daTogliere && (
        <TogliDalloStudio
          key={daTogliere.user_id}
          persona={daTogliere}
          onFine={(tolto) => {
            setDaTogliere(null);
            if (!tolto) return;
            origine.current = pulsanteAggiungi.current; // la riga sta per sparire
            carica();
          }}
          onCloseAutoFocus={tornaAllOrigine}
        />
      )}
    </div>
  );
}

type PropsTogli = { persona: PersonaStudio; onFine: (tolto: boolean) => void; onCloseAutoFocus: (e: Event) => void };

/** Togliere qualcuno cancella il suo utente: prima di farlo si dice cosa succede. */
function TogliDalloStudio({ persona, onFine, onCloseAutoFocus }: PropsTogli) {
  const [occupato, setOccupato] = useState(false);
  const [errore, setErrore] = useState(false);

  async function togli() {
    setOccupato(true);
    setErrore(false);
    try {
      await rimuoviDipendente(persona.user_id);
      toast.success(`${persona.nome} non fa più parte dello studio`);
      onFine(true);
    } catch {
      setErrore(true);
      setOccupato(false);
    }
  }

  return (
    <Dialog.Root open onOpenChange={(aperto) => !aperto && !occupato && onFine(false)}>
      <Dialog.Overlay className="dialogo-velo" />
      <Dialog.Content className="dialogo" onCloseAutoFocus={onCloseAutoFocus} aria-busy={occupato}>
        <Dialog.Title>Togliere {persona.nome} dallo studio?</Dialog.Title>
        <Dialog.Description>
          Non potrà più entrare nel Pianerottolo e il suo account viene cancellato subito. I documenti che ha pubblicato restano.
        </Dialog.Description>
        {errore && (
          <p className="avviso errore" role="alert">Non so se è stato tolto. Controlla la rete e riprova.</p>
        )}
        <div className="dialogo-azioni">
          <Dialog.Close className="pulsante secondario" disabled={occupato}>Annulla</Dialog.Close>
          <button type="button" className="pulsante pericolo" onClick={togli} disabled={occupato}>
            {occupato ? 'Tolgo…' : 'Togli dallo studio'}
          </button>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  );
}
