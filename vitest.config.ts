import { defineConfig } from 'vitest/config';

// Un solo `npm test` per tutto il repository: test di integrazione su Supabase
// (cartella tests/) e test unitari delle due app.
export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      { test: { name: 'integrazione', include: ['tests/**/*.test.ts'], environment: 'node' } },
    ],
  },
});
