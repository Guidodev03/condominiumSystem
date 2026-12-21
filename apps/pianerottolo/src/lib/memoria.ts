import type { Profilo } from './accesso';
import type { Palazzina } from './documenti';

/**
 * Quello che il telefono ricorda del residente, per aprire l'app e segnalare un guasto
 * anche già senza rete (V2). Serve solo a disegnare le schermate: cosa si può leggere
 * o scrivere lo decide sempre il database (RLS).
 * Profilo e palazzine stanno insieme, così non si mescolano mai quelli di due persone.
 */
const CHIAVE = 'pianerottolo-residente';
type Ricordo = { profilo: Profilo; palazzine: Palazzina[] | null };

function leggi(): Ricordo | null {
  try {
    const r = JSON.parse(localStorage.getItem(CHIAVE) ?? 'null');
    return r?.profilo?.user_id ? r : null;
  } catch {
    return null;
  }
}

function scrivi(r: Ricordo) {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify(r));
  } catch {
    // Memoria piena o bloccata: con la rete l'app funziona lo stesso.
  }
}

export const profiloSalvato = (): Profilo | null => leggi()?.profilo ?? null;
export const palazzineSalvate = (): Palazzina[] | null => leggi()?.palazzine ?? null;

/** Solo i residenti: lo studio lavora con la rete, e magari da un computer condiviso. */
export function salvaProfilo(profilo: Profilo) {
  if (profilo.ruolo !== 'residente') return dimentica();
  const prima = leggi();
  scrivi({ profilo, palazzine: prima?.profilo.user_id === profilo.user_id ? prima.palazzine : null });
}

/** Senza un residente salvato non fa niente (è lo studio, che vede tutte le palazzine). */
export function salvaPalazzine(palazzine: Palazzina[]) {
  const r = leggi();
  if (r) scrivi({ ...r, palazzine });
}

export function dimentica() {
  try {
    localStorage.removeItem(CHIAVE);
  } catch {
    // Memoria bloccata: non c'era niente da togliere.
  }
}
