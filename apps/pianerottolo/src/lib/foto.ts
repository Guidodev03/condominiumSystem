/** Il telefono non sa leggere questa foto (es. HEIC su Android). */
export class FotoNonLeggibile extends Error {}

/**
 * Riduce una foto del telefono (spesso 4–8 MB) a lato lungo 1600 px, JPEG 0,7:
 * circa 300 KB, abbastanza per vedere un tubo rotto, leggera da inviare in garage.
 *
 * Ridisegnarla toglie anche i dati nascosti, come la posizione GPS. Per questo, se il browser
 * non sa decodificarla, lancia FotoNonLeggibile: l'originale non parte mai, e chi chiama lo dice.
 */
export async function comprimiFoto(file: Blob, maxLato = 1600, qualita = 0.7): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scala = Math.min(1, maxLato / Math.max(bitmap.width, bitmap.height));
    const larghezza = Math.round(bitmap.width * scala);
    const altezza = Math.round(bitmap.height * scala);
    try {
      return await disegnaJPEG(bitmap, larghezza, altezza, qualita);
    } finally {
      bitmap.close();
    }
  } catch {
    throw new FotoNonLeggibile();
  }
}

async function disegnaJPEG(bitmap: ImageBitmap, larghezza: number, altezza: number, qualita: number): Promise<Blob> {
  if (typeof OffscreenCanvas !== 'undefined') {
    const tela = new OffscreenCanvas(larghezza, altezza);
    tela.getContext('2d')!.drawImage(bitmap, 0, 0, larghezza, altezza);
    return tela.convertToBlob({ type: 'image/jpeg', quality: qualita });
  }
  // Safari vecchi: niente OffscreenCanvas, si usa un <canvas> normale.
  const tela = document.createElement('canvas');
  tela.width = larghezza;
  tela.height = altezza;
  tela.getContext('2d')!.drawImage(bitmap, 0, 0, larghezza, altezza);
  return new Promise((ok, ko) => tela.toBlob((b) => (b ? ok(b) : ko(new Error('toBlob'))), 'image/jpeg', qualita));
}
