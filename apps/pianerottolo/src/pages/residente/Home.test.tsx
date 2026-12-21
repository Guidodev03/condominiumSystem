import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const caricaPalazzineMie = vi.fn();
vi.mock('../../lib/supabase', () => ({ supabase: {} }));
vi.mock('../../lib/coda', async (originale) => ({
  ...(await originale<typeof import('../../lib/coda')>()),
  avviaSincronizzazione: () => () => {},
}));
vi.mock('../../lib/segnalazioni', async (originale) => ({
  ...(await originale<typeof import('../../lib/segnalazioni')>()),
  caricaPalazzineMie: () => caricaPalazzineMie(),
}));
import HomeResidente from './Home';

afterEach(cleanup);

test('aprendo l’app si preparano le palazzine: «Segnala» deve funzionare in garage anche la prima volta', () => {
  caricaPalazzineMie.mockResolvedValue([]);
  render(
    <MemoryRouter>
      <HomeResidente profilo={{ user_id: 'u1', codice: 'ROSSI01', nome: 'Maria Rossi', ruolo: 'residente' }} />
    </MemoryRouter>,
  );
  expect(caricaPalazzineMie).toHaveBeenCalledTimes(1);
});
