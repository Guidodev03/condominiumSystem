import { useEffect, useRef, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { toast } from 'sonner';
import { filtra, SPIEGAZIONE } from '../../lib/campi';
import { invitaDipendente, reinviaInvito } from '../../lib/dipendenti';
import './residenti.css'; // il modulo nel dialogo è lo stesso di «Nuovo residente»

/** Lo stesso controllo di crea_dipendente: qui serve solo a dirlo prima, vicino al campo. */
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const EMAIL_USATA = 'Questa email è già nel Pianerottolo.';

type Errori = { nome?: string; email?: string };
type Fase = 'modulo' | 'in-corso' | 'errore' | 'senza-email' | 'reinvio' | 'reinvio-fallito';

type Props = { onFine: (aggiunto: boolean) => void; onCloseAutoFocus: (e: Event) => void };

/**
 * Nome ed email, poi Auth manda l'email per scegliere la password.
 * Se la persona nasce ma l'email non parte, il dialogo resta aperto e lo dice: si rimanda, non si ricrea.
 */
export default function AggiungiDipendente({ onFine, onCloseAutoFocus }: Props) {
  const [fase, setFase] = useState<Fase>('modulo');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [errori, setErrori] = useState<Errori>({});
  const [rifiutato, setRifiutato] = useState(false);
  const campoNome = useRef<HTMLInputElement>(null);
  const campoEmail = useRef<HTMLInputElement>(null);
  const titolo = useRef<HTMLHeadingElement>(null);

  const creato = fase === 'senza-email' || fase === 'reinvio' || fase === 'reinvio-fallito';

  // Il modulo sparisce: il focus passa al titolo, che dice cosa è successo.
  useEffect(() => {
    if (fase === 'senza-email') titolo.current?.focus();
  }, [fase]);

  // Il campo era disattivato mentre si aspettava la risposta: il focus si sposta dopo che torna attivo.
  useEffect(() => {
    if (fase === 'modulo' && errori.email === EMAIL_USATA) campoEmail.current?.focus();
  }, [fase, errori.email]);

  function cambiaNome(valore: string) {
    const esito = filtra('nome', nome, valore);
    if (esito.rifiutato) return setRifiutato(true);
    setNome(esito.valore);
    setErrori((e) => ({ ...e, nome: undefined }));
  }

  async function manda(e?: FormEvent) {
    e?.preventDefault();
    if (fase === 'in-corso') return;
    const n = nome.trim();
    const m = email.trim();
    const trovati: Errori = {};
    if (!n) trovati.nome = 'Scrivi nome e cognome.';
    if (!m) trovati.email = 'Scrivi l’email a cui mandare l’invito.';
    else if (!EMAIL.test(m)) trovati.email = 'Controlla l’email: deve essere come nome@studio.it.';
    setErrori(trovati);
    if (trovati.nome) return campoNome.current?.focus();
    if (trovati.email) return campoEmail.current?.focus();

    setFase('in-corso');
    try {
      const esito = await invitaDipendente(n, m);
      if (esito === 'email-usata') {
        setFase('modulo');
        setErrori({ email: EMAIL_USATA });
        return;
      }
      if (esito === 'senza-email') return setFase('senza-email');
      toast.success(`Invito mandato a ${m}`);
      onFine(true);
    } catch {
      setFase('errore');
    }
  }

  async function rimanda() {
    setFase('reinvio');
    try {
      await reinviaInvito(email.trim());
      toast.success(`Invito mandato a ${email.trim()}`);
      onFine(true);
    } catch {
      setFase('reinvio-fallito');
    }
  }

  function chiudi() {
    if (fase === 'in-corso' || fase === 'reinvio') return;
    onFine(creato); // se la persona c'è già, l'elenco va aggiornato anche chiudendo
  }

  const occupato = fase === 'in-corso';
  return (
    <Dialog.Root open onOpenChange={(aperto) => !aperto && chiudi()}>
      <Dialog.Overlay className="dialogo-velo" />
      <Dialog.Content className="dialogo rs-dialogo-modulo" onCloseAutoFocus={onCloseAutoFocus} aria-busy={occupato || fase === 'reinvio'}>
        {creato ? (
          <>
            <Dialog.Title ref={titolo} tabIndex={-1}>{nome.trim()} è nello studio</Dialog.Title>
            <Dialog.Description>Potrà entrare dopo aver scelto la password dall’email di invito.</Dialog.Description>
            <p className="avviso errore" role="alert">
              {fase === 'reinvio-fallito'
                ? 'L’email non è partita neanche adesso. Chiudi e riprova tra qualche minuto con «Reinvia invito».'
                : 'Ma l’email di invito non è partita. Riprova adesso, oppure più tardi con «Reinvia invito».'}
            </p>
            <div className="dialogo-azioni">
              <button type="button" className="pulsante secondario" onClick={chiudi} disabled={fase === 'reinvio'}>Chiudi</button>
              <button type="button" className="pulsante" onClick={rimanda} disabled={fase === 'reinvio'}>
                {fase === 'reinvio' ? 'Mando…' : 'Riprova a mandare l’email'}
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={manda} noValidate>
            <Dialog.Title>Aggiungi dipendente</Dialog.Title>
            <Dialog.Description>Riceverà un’email per scegliere la sua password ed entrare nello studio.</Dialog.Description>
            <fieldset className="rs-modulo" disabled={occupato}>
              <div className="campo-studio">
                <label htmlFor="ad-nome">Nome e cognome</label>
                <input
                  ref={campoNome}
                  id="ad-nome"
                  type="text"
                  autoComplete="off"
                  maxLength={100}
                  value={nome}
                  aria-invalid={errori.nome ? true : undefined}
                  aria-describedby={errori.nome ? 'ad-nome-errore' : undefined}
                  onChange={(e) => cambiaNome(e.target.value)}
                  onBlur={() => setRifiutato(false)}
                />
                {/* Sempre presente, anche vuoto: un lettore di schermo annuncia solo le regioni che c'erano già. */}
                <p className="rs-filtro" aria-live="polite">{rifiutato ? SPIEGAZIONE.nome : ''}</p>
                {errori.nome && <p className="rs-errore" id="ad-nome-errore">{errori.nome}</p>}
              </div>
              <div className="campo-studio">
                <label htmlFor="ad-email">Email</label>
                <input
                  ref={campoEmail}
                  id="ad-email"
                  type="email"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={254}
                  value={email}
                  aria-invalid={errori.email ? true : undefined}
                  aria-describedby={['ad-email-aiuto', errori.email && 'ad-email-errore'].filter(Boolean).join(' ')}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrori((x) => ({ ...x, email: undefined }));
                  }}
                />
                <p className="rs-nota" id="ad-email-aiuto">Quella di lavoro: il link per entrare arriva lì e vale un’ora.</p>
                {errori.email && <p className="rs-errore" id="ad-email-errore">{errori.email}</p>}
              </div>
            </fieldset>
            {fase === 'errore' && (
              <p className="avviso errore" role="alert">
                Non è arrivata la conferma. Controlla la rete e riprova: se {nome.trim()} compare già nell’elenco, usa «Reinvia invito».
              </p>
            )}
            <div className="dialogo-azioni">
              <button type="button" className="pulsante secondario" onClick={chiudi} disabled={occupato}>Annulla</button>
              <button type="submit" className="pulsante" disabled={occupato}>
                {occupato ? 'Mando…' : fase === 'errore' ? 'Riprova' : 'Manda l’invito'}
              </button>
            </div>
          </form>
        )}
      </Dialog.Content>
    </Dialog.Root>
  );
}
