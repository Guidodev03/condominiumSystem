// Disegna un PDF pagina per pagina con pdf.js (build «legacy»: Chrome 125+, Safari 18+,
// più telefoni vecchi rispetto alla build moderna). Non usiamo il visore del browser
// perché su Android dentro un iframe non c'è e su iPhone mostra solo la prima pagina.
// pdf.js (~1,8 MB con il worker) si scarica solo la prima volta che si apre un documento.

export async function disegnaPDF(url: string, contenitore: HTMLElement): Promise<void> {
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const caricamento = pdfjs.getDocument({ url });
  try {
    const documento = await caricamento.promise;
    const nitidezza = window.devicePixelRatio || 1;
    for (let n = 1; n <= documento.numPages; n++) {
      // Se il pannello è stato chiuso a metà, smettiamo di disegnare.
      if (!contenitore.isConnected) return;
      const pagina = await documento.getPage(n);
      const larghezza = contenitore.clientWidth || 360;
      const scala = larghezza / pagina.getViewport({ scale: 1 }).width;
      const viewport = pagina.getViewport({ scale: scala * nitidezza });

      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = '100%';
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `Pagina ${n} di ${documento.numPages}`);
      contenitore.append(canvas);
      await pagina.render({ canvas, viewport }).promise;
    }
  } finally {
    await caricamento.destroy();
  }
}
