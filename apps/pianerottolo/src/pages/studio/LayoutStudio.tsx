import './studio.css'; // prima delle pagine: a parità di peso vince lo stile della pagina
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { FileText, Globe, LayoutDashboard, LogOut, Menu, PhoneIncoming, TriangleAlert, UserCog, Users, X, type LucideIcon } from 'lucide-react';
import { Toaster } from 'sonner';
import '@fontsource-variable/inter';
import type { Profilo } from '../../lib/accesso';
import { contaAperte, SEGNALAZIONI_CAMBIATE } from '../../lib/studio';
import { eliminaFotoInLista } from '../../lib/pulizia';
import { supabase } from '../../lib/supabase';

// Le pagine dello studio escono da qui per stare nello stesso chunk (vedi App.tsx).
export { default as Panoramica } from './Panoramica';
export { default as Segnalazioni } from './Segnalazioni';
export { default as DocumentiStudio } from './DocumentiStudio';
export { default as Residenti } from './Residenti';
export { default as Richieste } from './Richieste';
export { default as PaginaPubblica } from './PaginaPubblica';
export { default as Dipendenti } from './Dipendenti';

const SEGNALAZIONI = '/studio/segnalazioni';
type Voce = { a: string; testo: string; Icona: LucideIcon; soloTitolare?: boolean };

const SEZIONI: { id: string; nome: string; voci: Voce[] }[] = [
  {
    id: 'menu-palazzine',
    nome: 'Palazzine',
    voci: [
      { a: '/studio/panoramica', testo: 'Panoramica', Icona: LayoutDashboard },
      { a: SEGNALAZIONI, testo: 'Segnalazioni', Icona: TriangleAlert },
      { a: '/studio/documenti', testo: 'Documenti', Icona: FileText },
      { a: '/studio/residenti', testo: 'Residenti', Icona: Users },
    ],
  },
  {
    id: 'menu-colleghi',
    nome: 'Colleghi',
    voci: [
      { a: '/studio/richieste', testo: 'Richieste di prova', Icona: PhoneIncoming },
      // Nasconderla è solo chiarezza: chi non è titolare viene comunque fermato dalla RLS (task 2).
      { a: '/studio/pagina-pubblica', testo: 'Pagina pubblica', Icona: Globe, soloTitolare: true },
    ],
  },
  {
    // «Colleghi» sono gli altri amministratori (i possibili clienti); qui ci sono le persone di questo studio.
    id: 'menu-persone',
    nome: 'Studio',
    voci: [{ a: '/studio/dipendenti', testo: 'Dipendenti', Icona: UserCog, soloTitolare: true }],
  },
];

const OGNI_MINUTO = 60_000;

/** Guasti da prendere in carico. Se il conteggio non arriva il numero non c'è: il menu non si ferma. */
function useAperte() {
  const [aperte, setAperte] = useState(0);
  useEffect(() => {
    let attivo = true;
    const conta = () => contaAperte().then((n) => attivo && setAperte(n), () => attivo && setAperte(0));
    conta();
    const timer = setInterval(conta, OGNI_MINUTO);
    window.addEventListener('focus', conta);
    window.addEventListener(SEGNALAZIONI_CAMBIATE, conta);
    return () => {
      attivo = false;
      clearInterval(timer);
      window.removeEventListener('focus', conta);
      window.removeEventListener(SEGNALAZIONI_CAMBIATE, conta);
    };
  }, []);
  return aperte;
}

/**
 * Cornice dell'area studio: menu a sinistra e utente in alto su computer; sul telefono il menu è un
 * pannello laterale (drawer) che si apre con il pulsante hamburger «Menu».
 * Questo file e studio.css vengono caricati solo da chi entra in /studio.
 */
export default function LayoutStudio({ profilo }: { profilo: Profilo }) {
  const aperte = useAperte();
  const [aperto, setAperto] = useState(false);
  const pulsante = useRef<HTMLButtonElement>(null);
  // Una sezione senza voci per questo ruolo non mostra nemmeno il titolo.
  const sezioni = SEZIONI.map((s) => ({ ...s, voci: s.voci.filter((v) => !v.soloTitolare || profilo.ruolo === 'titolare') })).filter(
    (s) => s.voci.length > 0,
  );

  // Se non riesce non è un problema di chi sta lavorando: si riprova alla prossima apertura.
  useEffect(() => void eliminaFotoInLista().catch(() => {}), []);

  // Esc chiude il pannello e rimette il focus sul pulsante, così chi usa la tastiera non si perde.
  useEffect(() => {
    if (!aperto) return;
    const suTasto = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAperto(false);
      pulsante.current?.focus();
    };
    document.addEventListener('keydown', suTasto);
    return () => document.removeEventListener('keydown', suTasto);
  }, [aperto]);

  return (
    <div className="studio">
      <p className="studio-marchio">
        Il Pianerottolo <span>Studio</span>
      </p>

      {/* Visibile solo sul telefono (vedi studio.css). */}
      <button
        ref={pulsante}
        type="button"
        className="studio-hamburger"
        aria-expanded={aperto}
        aria-controls="menu-studio"
        onClick={() => setAperto((a) => !a)}
      >
        {aperto ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}
        <span>Menu</span>
      </button>

      <nav id="menu-studio" className="studio-menu" aria-label="Menu dello studio" data-aperto={aperto}>
        {sezioni.map((s) => (
          <div key={s.id}>
            <p id={s.id}>{s.nome}</p>
            <ul aria-labelledby={s.id}>
              {s.voci.map(({ a, testo, Icona }) => (
                <li key={a}>
                  <NavLink to={a} onClick={() => setAperto(false)}>
                    <Icona aria-hidden="true" size={20} strokeWidth={1.75} />
                    <span>{testo}</span>
                    {/* Lo spazio sta fuori dallo span: dentro, il lettore di schermo direbbe «Segnalazioni3». */}
                    {a === SEGNALAZIONI && aperte > 0 && (
                      <>
                        {' '}
                        <span className="studio-conto">
                          {aperte} <span className="nascosto">da prendere in carico</span>
                        </span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {aperto && <div className="studio-velo" aria-hidden="true" onClick={() => setAperto(false)} />}

      <div className="studio-utente">
        <span className="studio-avatar" aria-hidden="true">
          {profilo.nome.charAt(0)}
        </span>
        <span className="studio-nome">
          {profilo.nome}
          <small>{profilo.ruolo === 'titolare' ? 'Titolare' : 'Dipendente'}</small>
        </span>
        <button type="button" onClick={() => supabase.auth.signOut()}>
          <LogOut aria-hidden="true" size={18} strokeWidth={1.75} />
          <span>Esci</span>
        </button>
      </div>

      <main className="studio-contenuto">
        <Outlet />
      </main>

      <Toaster position="top-right" containerAriaLabel="Notifiche" richColors closeButton />
    </div>
  );
}
