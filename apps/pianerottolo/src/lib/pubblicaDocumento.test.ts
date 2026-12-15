import { afterEach, describe, expect, test, vi } from 'vitest';

const upload = vi.fn();
const upsert = vi.fn();
vi.mock('./supabase', () => ({
  supabase: {
    storage: { from: () => ({ upload: (...a: unknown[]) => upload(...a) }) },
    from: () => ({ upsert: (...a: unknown[]) => upsert(...a) }),
  },
}));

import { controllaPDF, controllaModulo, MAX_PDF, percorsoDocumento, pubblicaDocumento } from './pubblicaDocumento';

afterEach(() => vi.resetAllMocks());

const pdf = (testo = '%PDF-1.4 prova', nome = 'verbale.pdf') => new File([testo], nome, { type: 'application/pdf' });
const modulo = { palazzina_id: 'p1', tipo: 'verbale' as const, titolo: 'Verbale 2026', data_assemblea: '2026-04-15' };

test('percorsoDocumento: {palazzina}/{documento}.pdf, perché la RLS legge il primo pezzo', () => {
  expect(percorsoDocumento('p1', 'd1')).toBe('p1/d1.pdf');
});

describe('controllaModulo', () => {
  test('modulo completo → nessun errore', () => {
    expect(controllaModulo(modulo, '2026-12-14')).toEqual({});
  });
  test('modulo vuoto → un errore per ogni campo', () => {
    const errori = controllaModulo({ palazzina_id: '', tipo: 'verbale', titolo: '  ', data_assemblea: '' }, '2026-12-14');
    expect(Object.keys(errori).sort()).toEqual(['data_assemblea', 'palazzina_id', 'titolo']);
  });
  test('assemblea di oggi va bene, di domani no (nasconderebbe ai residenti tutte quelle vere)', () => {
    expect(controllaModulo({ ...modulo, data_assemblea: '2026-12-14' }, '2026-12-14')).toEqual({});
    expect(controllaModulo({ ...modulo, data_assemblea: '2026-12-15' }, '2026-12-14')).toHaveProperty('data_assemblea');
  });
});

describe('controllaPDF: guarda il contenuto, non il nome', () => {
  test('un PDF vero → nessun errore', async () => expect(await controllaPDF(pdf())).toBeNull());
  test('un Word rinominato .pdf → errore', async () => expect(await controllaPDF(pdf('PK documento word'))).toMatch(/non è un PDF/));
  test('più di 50 MB → errore', async () => {
    const enorme = pdf();
    Object.defineProperty(enorme, 'size', { value: MAX_PDF + 1 });
    expect(await controllaPDF(enorme)).toMatch(/50 MB/);
  });
});

describe('pubblicaDocumento', () => {
  test('prima carica il file, poi scrive la riga', async () => {
    const ordine: string[] = [];
    upload.mockImplementation(async () => (ordine.push('file'), { error: null }));
    upsert.mockImplementation(async () => (ordine.push('riga'), { error: null }));
    await pubblicaDocumento('d1', modulo, pdf());
    expect(ordine).toEqual(['file', 'riga']);
    expect(upload).toHaveBeenCalledWith('p1/d1.pdf', expect.any(File), { contentType: 'application/pdf', upsert: false });
    expect(upsert).toHaveBeenCalledWith({ id: 'd1', ...modulo, storage_path: 'p1/d1.pdf' });
  });
  test('se il file non arriva non scrive la riga: i residenti vedrebbero un documento che non si apre', async () => {
    upload.mockResolvedValue({ error: { message: 'Failed to fetch' } });
    await expect(pubblicaDocumento('d1', modulo, pdf())).rejects.toBeTruthy();
    expect(upsert).not.toHaveBeenCalled();
  });
  test('secondo tentativo con il file già arrivato (409) → scrive la riga', async () => {
    upload.mockResolvedValue({ error: { statusCode: '409', message: 'The resource already exists' } });
    upsert.mockResolvedValue({ error: null });
    await pubblicaDocumento('d1', modulo, pdf());
    expect(upsert).toHaveBeenCalledOnce();
  });
});
