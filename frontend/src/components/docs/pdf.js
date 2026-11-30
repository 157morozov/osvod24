import { getDocument, GlobalWorkerOptions, PDFWorker } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

/** Кэш загруженных документов: превью в списке и просмотрщик используют один и тот же PDF. */
const cache = new Map();
let worker = null; // один воркер на все документы

export function loadPdf(url) {
  if (!cache.has(url)) {
    worker ??= new PDFWorker();
    const task = getDocument({ url, worker, isEvalSupported: false });
    const promise = task.promise.catch((err) => {
      cache.delete(url);
      throw err;
    });
    cache.set(url, promise);
  }
  return cache.get(url);
}
