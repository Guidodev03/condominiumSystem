// Legge le chiavi del Supabase locale (`supabase status`) e scrive i file .env
// delle due app e dei test. Si rilancia con `npm run env` dopo ogni `supabase start`.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const status = JSON.parse(
  execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
);

// La CLI 3.x espone sia le chiavi JWT (ANON_KEY / SERVICE_ROLE_KEY) sia le nuove
// (PUBLISHABLE_KEY / SECRET_KEY): usiamo le prime se ci sono, altrimenti le seconde.
const url = status.API_URL;
const anon = status.ANON_KEY ?? status.PUBLISHABLE_KEY;
const service = status.SERVICE_ROLE_KEY ?? status.SECRET_KEY;
if (!url || !anon || !service) {
  console.error('Supabase non risponde: hai lanciato `npx supabase start`?');
  process.exit(1);
}

/**
 * Sovrascrive `valori`; aggiunge `predefiniti` solo se mancano, così un token
 * Telegram configurato a mano non viene mai cancellato.
 */
function scrivi(percorso, valori, predefiniti = {}) {
  const esistenti = existsSync(percorso)
    ? Object.fromEntries(
        readFileSync(percorso, 'utf8')
          .split('\n')
          .filter((riga) => riga.includes('=') && !riga.startsWith('#'))
          .map((riga) => [riga.slice(0, riga.indexOf('=')), riga.slice(riga.indexOf('=') + 1)]),
      )
    : {};
  const tutte = { ...predefiniti, ...esistenti, ...valori };
  writeFileSync(percorso, Object.entries(tutte).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
  console.log(`scritto ${percorso}`);
}

scrivi('apps/pianerottolo/.env.local', {
  VITE_SUPABASE_URL: url,
  VITE_SUPABASE_ANON_KEY: anon,
});

scrivi('apps/vetrina/.env', {
  SUPABASE_URL: url,
  SUPABASE_ANON_KEY: anon,
  SUPABASE_SERVICE_ROLE_KEY: service,
}, { TELEGRAM_BOT_TOKEN: '', TELEGRAM_CHAT_ID: '' });

scrivi('.env.test', {
  SUPABASE_URL: url,
  SUPABASE_ANON_KEY: anon,
  SUPABASE_SERVICE_ROLE_KEY: service,
});
