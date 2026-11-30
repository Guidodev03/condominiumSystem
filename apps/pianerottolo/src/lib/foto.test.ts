import { afterEach, describe, expect, test, vi } from 'vitest';
import { comprimiFoto } from './foto';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Finti createImageBitmap + OffscreenCanvas: jsdom non sa decodificare immagini. */
function finghiDecoder(larghezza: number, altezza: number) {
  const tele: { width: number; height: number; opzioni?: ImageEncodeOptions }[] = [];
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: larghezza, height: altezza, close: () => {} })));
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      constructor(
        public width: number,
        public height: number,
      ) {}
      getContext() {
        return { drawImage: () => {} };
      }
      async convertToBlob(opzioni: ImageEncodeOptions) {
        tele.push({ width: this.width, height: this.height, opzioni });
        return new Blob(['compressa'], { type: 'image/jpeg' });
      }
    },
  );
  return tele;
}

describe('comprimiFoto', () => {
  test('foto orizzontale 4000×3000 → lato lungo 1600, JPEG qualità 0,7', async () => {
    const tele = finghiDecoder(4000, 3000);
    const risultato = await comprimiFoto(new Blob(['originale'], { type: 'image/jpeg' }));
    expect(tele).toEqual([{ width: 1600, height: 1200, opzioni: { type: 'image/jpeg', quality: 0.7 } }]);
    expect(risultato.type).toBe('image/jpeg');
  });

  test('foto verticale 3000×4000 → 1200×1600', async () => {
    const tele = finghiDecoder(3000, 4000);
    await comprimiFoto(new Blob(['originale']));
    expect(tele[0]).toMatchObject({ width: 1200, height: 1600 });
  });

  test('una foto già piccola non viene ingrandita', async () => {
    const tele = finghiDecoder(800, 600);
    await comprimiFoto(new Blob(['originale']));
    expect(tele[0]).toMatchObject({ width: 800, height: 600 });
  });

  test('blob non decodificabile (es. HEIC) → restituisce l’originale, senza errori', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => Promise.reject(new DOMException('formato', 'InvalidStateError'))));
    const originale = new Blob(['heic'], { type: 'image/heic' });
    await expect(comprimiFoto(originale)).resolves.toBe(originale);
  });
});
