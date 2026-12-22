import { defineConfig } from 'vitest/config';

// Un solo `npm test` per tutto il repository: test di integrazione su Supabase
// (cartella tests/) e test unitari delle due app.
export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      // Un file alla volta: i test usano lo stesso database. In parallelo, isolamento.test.ts cambiava
      // per un attimo un prezzo mentre vetrina.test.ts lo leggeva, e ogni tanto uno dei due falliva.
      { test: { name: 'integrazione', include: ['tests/**/*.test.ts'], environment: 'node', fileParallelism: false } },
      { test: { name: 'vetrina', root: './apps/vetrina', include: ['src/**/*.test.ts'], environment: 'node' } },
      {
        extends: './apps/pianerottolo/vite.config.ts',
        test: { name: 'pwa', root: './apps/pianerottolo', include: ['src/**/*.test.{ts,tsx}'], environment: 'jsdom' },
      },
    ],
  },
});
