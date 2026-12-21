import { describe, expect, test } from 'vitest';
import { ultimaAssemblea, type Documento } from './documenti';

const doc = (id: string, palazzina_id: string, data_assemblea: string, tipo: Documento['tipo'] = 'verbale'): Documento => ({
  id,
  palazzina_id,
  tipo,
  titolo: `Documento ${id}`,
  data_assemblea,
  storage_path: `${palazzina_id}/${id}.pdf`,
});

describe('ultimaAssemblea: solo i documenti dell’ultima assemblea di ogni palazzina', () => {
  test('con due assemblee nella stessa palazzina tiene solo la più recente', () => {
    const risultato = ultimaAssemblea([
      doc('vecchio', 'milano', '2025-04-10'),
      doc('nuovo', 'milano', '2026-04-15'),
    ]);
    expect(risultato.get('milano')?.map((d) => d.id)).toEqual(['nuovo']);
  });

  test('con due palazzine restituisce due voci', () => {
    const risultato = ultimaAssemblea([
      doc('m1', 'milano', '2026-04-15'),
      doc('g1', 'gramsci', '2026-03-01'),
    ]);
    expect([...risultato.keys()].sort()).toEqual(['gramsci', 'milano']);
  });

  test('il verbale viene prima del preventivo', () => {
    const risultato = ultimaAssemblea([
      doc('prev', 'milano', '2026-04-15', 'preventivo'),
      doc('verb', 'milano', '2026-04-15', 'verbale'),
    ]);
    expect(risultato.get('milano')?.map((d) => d.id)).toEqual(['verb', 'prev']);
  });

  test('lista vuota → Map vuota', () => {
    expect(ultimaAssemblea([]).size).toBe(0);
  });
});
