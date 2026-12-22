import { afterEach, describe, expect, test, vi } from 'vitest';

const catena = vi.hoisted(() => ({ insert: vi.fn(), select: vi.fn(), single: vi.fn() }));
const supabase = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('./supabase', () => ({ supabase }));

import { creaPalazzina } from './palazzine';

function risponde(risposta: { data: unknown; error: unknown }) {
  supabase.from.mockReturnValue(catena);
  catena.insert.mockReturnValue(catena);
  catena.select.mockReturnValue(catena);
  catena.single.mockResolvedValue(risposta);
}
afterEach(() => vi.resetAllMocks());

describe('creaPalazzina', () => {
  test('salva nome e indirizzo e restituisce la palazzina nuova', async () => {
    risponde({ data: { id: 'p9', nome: 'Condominio Via Roma 5' }, error: null });
    expect(await creaPalazzina('Condominio Via Roma 5', 'Via Roma 5, Brescia')).toEqual({ id: 'p9', nome: 'Condominio Via Roma 5' });
    expect(supabase.from).toHaveBeenCalledWith('palazzine');
    expect(catena.insert).toHaveBeenCalledWith({ nome: 'Condominio Via Roma 5', indirizzo: 'Via Roma 5, Brescia' });
  });

  test('un nome già usato non è un errore di rete: lo dice', async () => {
    risponde({ data: null, error: { code: '23505' } });
    expect(await creaPalazzina('Condominio Via Milano 12', 'Via Milano 12')).toBe('nome-usato');
  });

  test('ogni altro errore arriva a chi chiama', async () => {
    risponde({ data: null, error: { message: 'Failed to fetch' } });
    await expect(creaPalazzina('Condominio Via Roma 5', 'Via Roma 5')).rejects.toBeTruthy();
  });
});
