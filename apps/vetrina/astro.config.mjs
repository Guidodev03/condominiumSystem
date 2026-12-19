import { defineConfig, envField } from 'astro/config';
import node from '@astrojs/node';

const segreto = (opzioni = {}) => envField.string({ context: 'server', access: 'secret', ...opzioni });

export default defineConfig({
  // Ogni visita legge i prezzi dal database: quello che Marelli salva è subito online.
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  server: { port: 4321 },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'always' }, // una richiesta in meno con la rete della fiera
  env: {
    // `secret` + `server`: Astro rifiuta di compilare se una di queste finisce nel codice del browser.
    schema: {
      SUPABASE_URL: segreto(),
      SUPABASE_ANON_KEY: segreto(),
      SUPABASE_SERVICE_ROLE_KEY: segreto(),
      TELEGRAM_BOT_TOKEN: segreto({ optional: true }),
      TELEGRAM_CHAT_ID: segreto({ optional: true }),
    },
  },
});
