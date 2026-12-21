import { useEffect, useState } from 'react';
import { caricaProfilo, type Profilo } from './accesso';
import { profiloSalvato } from './memoria';
import { supabase } from './supabase';

/**
 * Chi è entrato (residente, dipendente, titolare), aggiornato a ogni login/logout.
 * Parte dal profilo salvato sul telefono: senza rete la risposta può tardare anche 30 secondi.
 */
export function useProfilo(): { profilo: Profilo | null; caricamento: boolean } {
  const [profilo, setProfilo] = useState<Profilo | null>(profiloSalvato);
  const [caricamento, setCaricamento] = useState(profilo === null);

  useEffect(() => {
    let attivo = true;
    let ultima = 0;
    const aggiorna = async () => {
      const questa = ++ultima;
      const p = await caricaProfilo();
      if (!attivo || questa !== ultima) return; // ne è partita una più nuova
      setProfilo(p);
      setCaricamento(false);
    };
    aggiorna();
    window.addEventListener('online', aggiorna);
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_IN' || evento === 'SIGNED_OUT') setTimeout(aggiorna, 0);
    });
    return () => {
      attivo = false;
      window.removeEventListener('online', aggiorna);
      data.subscription.unsubscribe();
    };
  }, []);

  return { profilo, caricamento };
}
