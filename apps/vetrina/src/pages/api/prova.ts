import type { APIRoute } from 'astro';
import { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } from 'astro:env/server';
import { servizio } from '../../lib/supabase';
import { notificaTelegram } from '../../lib/telegram';
import { validaRichiesta } from '../../lib/prova';

const CAMPI = ['nome', 'studio', 'n_condomini', 'telefono'];

export const POST: APIRoute = async ({ request, locals, redirect, rewrite }) => {
  // Se il modulo va rimostrato, la richiesta passa a index.astro: leggiamo una copia.
  const form = await request.clone().formData().catch(() => new FormData());
  const valori = Object.fromEntries(CAMPI.map((c) => [c, String(form.get(c) ?? '')]));

  const esito = validaRichiesta(form);
  if (!esito.ok) {
    locals.prova = { valori, errori: esito.errori };
    return rewrite('/');
  }

  // Prima si salva, poi si avvisa: se Telegram non risponde la richiesta non si perde.
  const { data, error } = await servizio.from('richieste_prova').insert(esito.dati).select('id').single();
  if (error) {
    console.error('richiesta di prova non salvata:', error.message);
    locals.prova = { valori, errori: {}, nonSalvata: true };
    return rewrite('/');
  }

  const notifica = await notificaTelegram(esito.dati, { token: TELEGRAM_BOT_TOKEN, chatId: TELEGRAM_CHAT_ID });
  if (notifica !== 'inviata') console.warn(`notifica Telegram: ${notifica} (la richiesta è salvata)`);
  const { error: nonSegnata } = await servizio
    .from('richieste_prova')
    .update(
      notifica === 'inviata'
        ? { notificata_at: new Date().toISOString() }
        : { errore_notifica: notifica === 'errore' ? 'invio non riuscito' : 'non configurata' },
    )
    .eq('id', data.id);
  if (nonSegnata) console.error('esito della notifica non salvato:', nonSegnata.message);

  return redirect('/grazie', 303);
};

/** Chi ricarica o apre l'indirizzo a mano torna alla pagina. */
export const GET: APIRoute = ({ redirect }) => redirect('/');
