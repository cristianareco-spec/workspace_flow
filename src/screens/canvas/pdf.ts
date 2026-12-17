import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const cache = new Map<string, Promise<pdfjs.PDFDocumentProxy>>();

/** Abre (uma vez) o PDF guardado no endereço. */
export function loadPdf(url: string) {
  let p = cache.get(url);
  if (!p) {
    p = pdfjs.getDocument({ url }).promise;
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

export async function pdfPageCount(url: string) {
  return (await loadPdf(url)).numPages;
}

/** Desenha a página no canvas na largura pedida (em pixels de CSS). */
export async function renderPage(url: string, page: number, canvas: HTMLCanvasElement, width: number) {
  const doc = await loadPdf(url);
  const pg = await doc.getPage(Math.min(Math.max(1, page), doc.numPages));
  const base = pg.getViewport({ scale: 1 });
  const scale = width / base.width;
  const dpr = window.devicePixelRatio || 1;
  const vp = pg.getViewport({ scale: scale * dpr });
  canvas.width = Math.floor(vp.width);
  canvas.height = Math.floor(vp.height);
  canvas.style.width = `${Math.floor(vp.width / dpr)}px`;
  canvas.style.height = `${Math.floor(vp.height / dpr)}px`;
  await pg.render({ canvas, viewport: vp }).promise;
}
