/** Lo stesso minimo è in supabase/config.toml (minimum_password_length): lì lo controlla Auth. */
export const MIN_PASSWORD = 10;

export type ErroriPassword = { nuova?: string; ripetuta?: string };

/** Gli spazi fanno parte della password: niente trim. */
export function erroriPassword(nuova: string, ripetuta: string): ErroriPassword {
  if (nuova.length < MIN_PASSWORD) return { nuova: `La password deve avere almeno ${MIN_PASSWORD} caratteri.` };
  if (ripetuta !== nuova) return { ripetuta: 'Le due password non sono uguali.' };
  return {};
}

/**
 * Se il link dell'email non vale, Auth rimanda qui con l'errore dopo «#»:
 * `#error=access_denied&error_code=otp_expired&…` quando è scaduto o già usato.
 */
export function problemaLink(hash: string): 'scaduto' | 'non-valido' | null {
  const parti = new URLSearchParams(hash.replace(/^#/, ''));
  if (!parti.has('error')) return null;
  return parti.get('error_code') === 'otp_expired' ? 'scaduto' : 'non-valido';
}

export type EsitoSalvataggio = 'ok' | 'uguale' | 'debole' | 'link-scaduto' | 'rete';

/** La risposta di `supabase.auth.updateUser`, detta in poche parole. */
export function esitoSalvataggio(errore: { code?: string; status?: number } | null): EsitoSalvataggio {
  if (!errore) return 'ok';
  if (errore.code === 'same_password') return 'uguale';
  if (errore.code === 'weak_password') return 'debole';
  // L'accesso aperto dal link è scaduto (un'ora) o è stato chiuso.
  if (errore.status === 401 || errore.status === 403) return 'link-scaduto';
  return 'rete';
}
