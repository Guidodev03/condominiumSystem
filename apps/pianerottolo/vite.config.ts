import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Una versione nuova si installa da sola alla riapertura: nessuno deve
      // "aggiornare l'app" (V1, V8).
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Il Pianerottolo',
        short_name: 'Pianerottolo',
        description: 'I documenti della tua palazzina e le segnalazioni dei guasti.',
        lang: 'it',
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#1f4e3d',
        icons: [
          { src: 'icona-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icona-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icona-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // La "scatola" dell'app (HTML, JS, CSS, icone) resta sul telefono:
        // si apre anche in garage senza rete. I dati invece arrivano sempre da Supabase.
        globPatterns: ['**/*.{js,css,html,png,svg}'],
        navigateFallback: '/index.html',
        // pdf.js (~1,8 MB) non entra nella scatola iniziale: chi non apre mai un
        // documento non lo scarica. Al primo documento aperto resta in cache.
        // Stessa idea per l'area studio (LayoutStudio + studio.css, ~44 KB): il telefono
        // di un residente non la scarica mai; lo studio la mette in cache al primo ingresso.
        globIgnores: ['**/assets/pdf*', '**/assets/LayoutStudio-*'],
        runtimeCaching: [
          {
            // nomi con hash: un file con lo stesso nome non cambia mai, CacheFirst è sicuro
            urlPattern: ({ url }) => /\/assets\/(LayoutStudio-[^/]*\.(js|css)|inter-[^/]*\.woff2)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'studio', expiration: { maxEntries: 12 } },
          },
          {
            urlPattern: ({ url }) => /\/assets\/pdf[^/]*\.m?js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'pdfjs', expiration: { maxEntries: 6 } },
          },
        ],
      },
    }),
  ],
});
