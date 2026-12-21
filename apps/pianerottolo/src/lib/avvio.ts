/**
 * L'indirizzo con cui si è aperta l'app, letto prima di tutto il resto (main.tsx lo importa per primo).
 * Serve a «Imposta la password»: Supabase legge e toglie il frammento `#…` del link dell'email
 * appena parte, e se il link è scaduto la pagina deve ancora poterlo dire.
 */
export const hashAllAvvio = window.location.hash;
