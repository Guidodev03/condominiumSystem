import { useEffect, useState } from 'react';
import { caricaProfilo, type Profilo } from './accesso';
import { supabase } from './supabase';

/** Chi è entrato (residente, dipendente, titolare), aggiornato a ogni login/logout. */
export function useProfilo(): { profilo: Profilo | null; caricamento: boolean } {
  const [profilo, setProfilo] = useState<Profilo | null>(null);
  const [caricamento, setCaricamento] = useState(true);

  useEffect(() => {
    let attivo = true;
    const aggiorna = () =>
      caricaProfilo().then((p) => {
        if (!attivo) return;
        setProfilo(p);
        setCaricamento(false);
      });
    aggiorna();
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_IN' || evento === 'SIGNED_OUT') setTimeout(aggiorna, 0);
    });
    return () => {
      attivo = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return { profilo, caricamento };
}
