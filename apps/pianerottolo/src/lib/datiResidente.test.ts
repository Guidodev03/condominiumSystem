import { describe, expect, test, vi } from 'vitest';

vi.mock('./supabase', () => ({ supabase: {} }));
import { fascicoloHTML } from './datiResidente';

const dati = {
  nome: 'Maria <b>Rossi</b>',
  codice: 'ROSSI01',
  palazzine: ['Condominio Via Milano 12'],
  idPalazzine: ['milano'],
  segnalazioni: [
    {
      descrizione: 'Perdita & <script>alert(1)</script>',
      palazzina: 'Condominio Via Milano 12',
      stato: 'aperta' as const,
      created_at: '2026-12-01T10:00:00Z',
      presa_in_carico_at: null,
      chiusa_at: null,
      foto: ['data:image/jpeg;base64,AAAA'],
    },
  ],
};

describe('fascicoloHTML', () => {
  test('contiene tutto quello che lo studio ha sulla persona, foto comprese', () => {
    const doc = new DOMParser().parseFromString(fascicoloHTML(dati), 'text/html');
    for (const pezzo of ['ROSSI01', 'Condominio Via Milano 12', 'Perdita &', 'Aperta']) expect(doc.body.textContent).toContain(pezzo);
    expect(doc.querySelector('img')!.getAttribute('src')).toBe('data:image/jpeg;base64,AAAA');
  });

  test('quello che ha scritto il residente resta testo, non diventa codice', () => {
    const doc = new DOMParser().parseFromString(fascicoloHTML(dati), 'text/html');
    expect(doc.querySelector('script, h1 b')).toBeNull();
  });

  test('senza segnalazioni lo dice', () => {
    expect(fascicoloHTML({ ...dati, segnalazioni: [] })).toContain('Nessuna segnalazione');
  });
});
