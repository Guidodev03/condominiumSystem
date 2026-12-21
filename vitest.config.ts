import { defineConfig } from 'vitest/config';

// Un solo `npm test` per tutto il repository: test di integrazione su Supabase
// (cartella tests/) e test unitari delle due app.
export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      { test: { name: 'integrazione', include: ['tests/**/*.test.ts'], environment: 'node' } },
      { test: { name: 'vetrina', root: './apps/vetrina', include: ['src/**/*.test.ts'], environment: 'node' } },
      {
        extends: './apps/pianerottolo/vite.config.ts',
        test: { name: 'pwa', root: './apps/pianerottolo', include: ['src/**/*.test.{ts,tsx}'], environment: 'jsdom' },
      },
    ],
  },
});
