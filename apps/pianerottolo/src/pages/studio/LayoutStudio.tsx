import './studio.css'; // prima delle pagine: a parità di peso vince lo stile della pagina
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { FileText, Globe, LogOut, Menu, PhoneIncoming, TriangleAlert, Users, X, type LucideIcon } from 'lucide-react';
import { Toaster } from 'sonner';
import '@fontsource-variable/inter';
import type { Profilo } from '../../lib/accesso';
import { supabase } from '../../lib/supabase';

// Le pagine dello studio escono da qui per stare nello stesso chunk (vedi App.tsx).
export { default as Segnalazioni } from './Segnalazioni';
export { default as DocumentiStudio } from './DocumentiStudio';
export { default as Residenti } from './Residenti';
export { default as Richieste } from './Richieste';
export { default as PaginaPubblica } from './PaginaPubblica';

type Voce = { a: string; testo: string; Icona: LucideIcon; soloTitolare?: boolean };

const VOCI: Voce[] = [
  { a: '/studio/segnalazioni', testo: 'Segnalazioni', Icona: TriangleAlert },
  { a: '/studio/documenti', testo: 'Documenti', Icona: FileText },
  { a: '/studio/residenti', testo: 'Residenti', Icona: Users },
  { a: '/studio/richieste', testo: 'Richieste di prova', Icona: PhoneIncoming },
  // Nasconderla è solo chiarezza: chi non è titolare viene comunque fermato dalla RLS (task 2).
  { a: '/studio/pagina-pubblica', testo: 'Pagina pubblica', Icona: Globe, soloTitolare: true },
];

/**
 * Cornice dell'area studio: menu a sinistra su computer; sul telefono il menu è un
 * pannello laterale (drawer) che si apre con il pulsante hamburger «Menu».
 * Questo file e studio.css vengono caricati solo da chi entra in /studio.
 */
export default function LayoutStudio({ profilo }: { profilo: Profilo }) {
  const voci = VOCI.filter((v) => !v.soloTitolare || profilo.ruolo === 'titolare');
  const [aperto, setAperto] = useState(false);
  const pulsante = useRef<HTMLButtonElement>(null);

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
        <ul>
          {voci.map(({ a, testo, Icona }) => (
            <li key={a}>
              <NavLink to={a} onClick={() => setAperto(false)}>
                <Icona aria-hidden="true" size={20} strokeWidth={1.75} />
                <span>{testo}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {aperto && <div className="studio-velo" aria-hidden="true" onClick={() => setAperto(false)} />}

      <div className="studio-utente">
        <span className="studio-avatar" aria-hidden="true">
          {profilo.nome.charAt(0)}
        </span>
        <span className="studio-nome">{profilo.nome}</span>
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
