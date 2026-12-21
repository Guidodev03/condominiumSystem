import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import type { Profilo } from '../lib/accesso';
import { hashAllAvvio } from '../lib/avvio';
import { erroriPassword, esitoSalvataggio, MIN_PASSWORD, problemaLink, type ErroriPassword } from '../lib/password';
import { supabase } from '../lib/supabase';

const MESSAGGI = {
  uguale: 'È uguale a quella di prima: scegline un’altra.',
  debole: 'Password troppo debole: allungala o aggiungi qualche numero.',
  rete: 'Password non salvata. Controlla la rete e riprova: quello che hai scritto è ancora qui.',
} as const;

type Props = {
  profilo: Profilo | null;
  /** Il frammento `#…` con cui si è aperta l'app: lì Auth scrive se il link è scaduto. */
  hash?: string;
};

/**
 * Qui arriva chi apre «Imposta la password» dall'email: un dipendente appena aggiunto dal titolare
 * (o chi ha dimenticato la password). Il link porta già l'accesso: manca solo la password da scegliere.
 */
export default function ImpostaPassword({ profilo, hash = hashAllAvvio }: Props) {
  // Scaduto, già usato o non valido: per chi lo apre la cosa da fare è la stessa.
  const [linkRotto, setLinkRotto] = useState(problemaLink(hash) !== null);
  const [email, setEmail] = useState<string | null>(null);
  const [nuova, setNuova] = useState('');
  const [ripetuta, setRipetuta] = useState('');
  const [mostra, setMostra] = useState(false);
  const [errori, setErrori] = useState<ErroriPassword>({});
  const [invio, setInvio] = useState<'no' | 'in-corso' | keyof typeof MESSAGGI>('no');
  const campoNuova = useRef<HTMLInputElement>(null);
  const campoRipetuta = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const staff = profilo?.ruolo === 'dipendente' || profilo?.ruolo === 'titolare';
  useEffect(() => {
    if (staff) supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null), () => {});
  }, [staff]);

  if (profilo?.ruolo === 'residente') return <Navigate to="/" replace />;

  if (linkRotto || !staff) {
    return (
      <main>
        <h1>{linkRotto ? 'Il link non vale più' : 'Imposta la password'}</h1>
        {linkRotto ? (
          <p>Il pulsante dell’email è scaduto o è già stato usato: vale un’ora e una volta sola. Chiedi al titolare di mandarti un’altra email.</p>
        ) : (
          <p>Apri il pulsante dell’email «Imposta la tua password del Pianerottolo»: porta qui con l’accesso già pronto.</p>
        )}
        <Link className="pulsante secondario" to="/studio/login">Vai all’accesso dello studio</Link>
      </main>
    );
  }

  async function salva(e: FormEvent) {
    e.preventDefault();
    if (invio === 'in-corso') return;
    const trovati = erroriPassword(nuova, ripetuta);
    setErrori(trovati);
    if (trovati.nuova) return campoNuova.current?.focus();
    if (trovati.ripetuta) return campoRipetuta.current?.focus();

    setInvio('in-corso');
    let esito: ReturnType<typeof esitoSalvataggio>;
    try {
      esito = esitoSalvataggio((await supabase.auth.updateUser({ password: nuova })).error);
    } catch {
      esito = 'rete';
    }
    if (esito === 'ok') return navigate('/studio', { replace: true });
    if (esito === 'link-scaduto') return setLinkRotto(true);
    setInvio(esito);
  }

  const descritto = (campo: keyof ErroriPassword, aiuto?: string) =>
    [aiuto, errori[campo] && `pw-${campo}-errore`].filter(Boolean).join(' ') || undefined;

  return (
    <main>
      <h1>Scegli la tua password</h1>
      <p>{email ? <>Entri nello studio come <strong>{email}</strong>. </> : null}La userai da ora in poi per entrare.</p>
      <form className="scheda" onSubmit={salva} noValidate aria-busy={invio === 'in-corso'}>
        <div className="campo">
          <label htmlFor="pw-nuova">Nuova password</label>
          <input
            ref={campoNuova}
            id="pw-nuova"
            type={mostra ? 'text' : 'password'}
            autoComplete="new-password"
            value={nuova}
            aria-invalid={errori.nuova ? true : undefined}
            aria-describedby={descritto('nuova', 'pw-aiuto')}
            onChange={(e) => {
              setNuova(e.target.value);
              setErrori({});
            }}
          />
          <p className="aiuto" id="pw-aiuto">Almeno {MIN_PASSWORD} caratteri. Una frase di qualche parola si ricorda meglio.</p>
          {errori.nuova && <p className="campo-errore" id="pw-nuova-errore">{errori.nuova}</p>}
        </div>
        <div className="campo">
          <label htmlFor="pw-ripetuta">Ripeti la password</label>
          <input
            ref={campoRipetuta}
            id="pw-ripetuta"
            type={mostra ? 'text' : 'password'}
            autoComplete="new-password"
            value={ripetuta}
            aria-invalid={errori.ripetuta ? true : undefined}
            aria-describedby={descritto('ripetuta')}
            onChange={(e) => {
              setRipetuta(e.target.value);
              setErrori({});
            }}
          />
          {errori.ripetuta && <p className="campo-errore" id="pw-ripetuta-errore">{errori.ripetuta}</p>}
        </div>
        <label className="opzione">
          <input type="checkbox" checked={mostra} onChange={(e) => setMostra(e.target.checked)} />
          Mostra le password
        </label>
        {invio !== 'no' && invio !== 'in-corso' && <p className="avviso errore" role="alert">{MESSAGGI[invio]}</p>}
        <button className="pulsante" disabled={invio === 'in-corso'}>{invio === 'in-corso' ? 'Salvo…' : 'Salva la password'}</button>
      </form>
    </main>
  );
}
