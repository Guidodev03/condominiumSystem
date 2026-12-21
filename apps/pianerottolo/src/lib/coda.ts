import { openDB, type IDBPDatabase } from 'idb';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Coda delle segnalazioni (R2, V2). Il residente preme «Invia» anche in garage senza rete:
 * la segnalazione si salva PRIMA sul telefono (IndexedDB) e parte quando c'è rete.
 *
 * Perché non si creano doppioni né si perdono foto:
 * - gli id (segnalazione e foto) li genera il telefono una volta sola, in `accoda`;
 * - ogni passo riuscito si segna subito in IndexedDB (`creata`, `inviata`);
 * - se un passo era già riuscito ma la risposta si è persa, il server lo riconosce
 *   dall'id e non fa niente (`ignoreDuplicates`, storage 409).
 */

export type FotoInCoda = { id: string; blob: Blob; inviata: boolean };
export type SegnalazioneInCoda = {
  id: string;
  palazzina_id: string;
  descrizione: string;
  foto: FotoInCoda[];
  creata: boolean;
};

export class CodaNonDisponibile extends Error {
  constructor(causa?: unknown) {
    super('Il telefono non riesce a salvare la segnalazione', { cause: causa });
    this.name = 'CodaNonDisponibile';
  }
}
export class SegnalazioneNonValida extends Error {
  name = 'SegnalazioneNonValida';
}

export const MAX_FOTO = 6;
export const MAX_DESCRIZIONE = 280;
const STORE = 'segnalazioni';

// Chi vuole sapere che è arrivato qualcosa in coda (il giro di sincronizzazione).
const inAscolto = new Set<() => void>();

async function apriCoda(): Promise<IDBPDatabase> {
  try {
    return await openDB('pianerottolo-coda', 1, {
      upgrade(db) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      },
    });
  } catch (e) {
    // Navigazione privata, spazio finito o browser senza IndexedDB.
    throw new CodaNonDisponibile(e);
  }
}

async function salva(voce: SegnalazioneInCoda) {
  const db = await apriCoda();
  try {
    await db.put(STORE, voce);
  } finally {
    db.close();
  }
}

export async function accoda(s: { palazzina_id: string; descrizione: string; foto: Blob[] }): Promise<SegnalazioneInCoda> {
  const descrizione = s.descrizione.trim();
  if (s.foto.length < 1 || s.foto.length > MAX_FOTO) throw new SegnalazioneNonValida(`Da 1 a ${MAX_FOTO} foto`);
  if (descrizione.length < 1 || descrizione.length > MAX_DESCRIZIONE) {
    throw new SegnalazioneNonValida(`La descrizione va da 1 a ${MAX_DESCRIZIONE} caratteri`);
  }
  const voce: SegnalazioneInCoda = {
    id: crypto.randomUUID(),
    palazzina_id: s.palazzina_id,
    descrizione,
    foto: s.foto.map((blob) => ({ id: crypto.randomUUID(), blob, inviata: false })),
    creata: false,
  };
  try {
    await salva(voce);
  } catch (e) {
    throw e instanceof CodaNonDisponibile ? e : new CodaNonDisponibile(e);
  }
  inAscolto.forEach((avvisa) => avvisa()); // si prova a inviare subito
  return voce;
}

export async function elencoCoda(): Promise<SegnalazioneInCoda[]> {
  const db = await apriCoda();
  try {
    return await db.getAll(STORE);
  } finally {
    db.close();
  }
}

async function togli(id: string) {
  const db = await apriCoda();
  try {
    await db.delete(STORE, id);
  } finally {
    db.close();
  }
}

/** Solo per i test e per il logout. */
export async function svuotaCoda() {
  const db = await apriCoda();
  try {
    await db.clear(STORE);
  } finally {
    db.close();
  }
}

const giaPresente = (e: { statusCode?: string; message?: string }) =>
  e.statusCode === '409' || /already exists/i.test(e.message ?? '');

export const percorsoFoto = (v: SegnalazioneInCoda, f: FotoInCoda) => `${v.palazzina_id}/${v.id}/${f.id}.jpg`;

/**
 * Prova a inviare tutto quello che c'è in coda. Al primo errore si ferma
 * (di solito è la rete): riproverà la prossima volta, ripartendo da dove era arrivata.
 */
export async function sincronizza(client: SupabaseClient): Promise<{ inviate: number; inAttesa: number }> {
  let inviate = 0;
  const { data } = await client.auth.getSession();
  const autore = data.session?.user.id;

  if (autore) {
    try {
      for (const voce of await elencoCoda()) {
        // 1. La segnalazione. Il residente non può modificarla (RLS), quindi un
        //    upsert normale fallirebbe al secondo tentativo: con ignoreDuplicates
        //    diventa «inserisci, e se esiste già non fare niente».
        if (!voce.creata) {
          const { error } = await client
            .from('segnalazioni')
            .upsert(
              { id: voce.id, palazzina_id: voce.palazzina_id, autore, descrizione: voce.descrizione },
              { onConflict: 'id', ignoreDuplicates: true },
            );
          if (error) throw error;
          voce.creata = true;
          await salva(voce);
        }

        // 2. Le foto, una alla volta: ognuna riuscita resta segnata anche se la rete cade dopo.
        for (const f of voce.foto) {
          if (f.inviata) continue;
          const path = percorsoFoto(voce, f);
          const caricata = await client.storage
            .from('foto')
            .upload(path, f.blob, { upsert: false, contentType: f.blob.type || 'image/jpeg' });
          if (caricata.error && !giaPresente(caricata.error as { statusCode?: string })) throw caricata.error;

          const { error } = await client
            .from('segnalazione_foto')
            .upsert({ id: f.id, segnalazione_id: voce.id, storage_path: path }, { onConflict: 'id', ignoreDuplicates: true });
          if (error) throw error;
          f.inviata = true;
          inviate++;
          await salva(voce);
        }

        // 3. Tutto confermato dal server: solo ora si toglie dal telefono.
        await togli(voce.id);
      }
    } catch {
      // Niente: quello che manca resta in coda.
    }
  }

  const inAttesa = (await elencoCoda()).reduce((n, v) => n + v.foto.filter((f) => !f.inviata).length, 0);
  return { inviate, inAttesa };
}

/**
 * Niente Background Sync (Safari non lo supporta): si riprova all'avvio,
 * quando torna la rete, appena si accoda qualcosa e ogni 15 secondi.
 * Restituisce la funzione per fermarsi.
 */
export function avviaSincronizzazione(client: SupabaseClient): () => void {
  let inCorso = false;
  const prova = async () => {
    if (inCorso) return; // due giri insieme caricherebbero le stesse foto due volte
    inCorso = true;
    try {
      await sincronizza(client);
    } catch {
      // es. IndexedDB non disponibile: lo mostra la UI quando si accoda.
    } finally {
      inCorso = false;
    }
  };

  prova();
  window.addEventListener('online', prova);
  inAscolto.add(prova);
  const timer = setInterval(prova, 15_000);
  return () => {
    window.removeEventListener('online', prova);
    inAscolto.delete(prova);
    clearInterval(timer);
  };
}
