import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { siteUrl } from '../../lib/host';

// Each reader has its own document. Keep a single download across page turns.
const cache = new Map<string, Promise<PDFDocumentProxy>>();
function bookFile(id: string) {
  const saved = cache.get(id);
  if (saved) return saved;
  const doc = import('pdfjs-dist/legacy/build/pdf.mjs')
    .then((pdf) => {
      pdf.GlobalWorkerOptions.workerSrc = siteUrl(workerUrl);
      return pdf.getDocument({
        url: siteUrl('/api/editions/' + id + '/file'),
        useWasm: false,
        useWorkerFetch: false,
        isOffscreenCanvasSupported: false,
      }).promise;
    })
    .catch((error) => {
      cache.delete(id);
      throw error;
    });
  cache.set(id, doc);
  return doc;
}
export function PdfLeaf({ id, n, title }: { id: string; n: number; title: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [retry, again] = useState(0);
  const [state, set] = useState<'loading' | 'ready' | 'failed'>('loading');
  useEffect(() => {
    const canvas = ref.current!;
    let closed = false,
      task: RenderTask | undefined;
    set('loading');
    void (async () => {
      const file = await bookFile(id);
      if (closed) return;
      const leaf = await file.getPage(n);
      if (closed) return;
      const viewport = leaf.getViewport({ scale: 1450 / leaf.getViewport({ scale: 1 }).width });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      task = leaf.render({ canvas, viewport });
      await task.promise;
      if (!closed) set('ready');
    })().catch(() => {
      if (!closed) set('failed');
    });
    return () => {
      closed = true;
      task?.cancel();
    };
  }, [id, n, retry]);
  return (
    <>
      <canvas
        className="dm-paper"
        style={{ display: state === 'ready' ? 'block' : 'none' }}
        ref={ref}
        role="img"
        aria-label={'Стр. ' + n + '. ' + title}
      />
      {state !== 'ready' && (
        <div className="dm-end" role="status">
          {state === 'failed' ? (
            <>
              Не удалось открыть страницу.{' '}
              <button type="button" onClick={() => again((x) => x + 1)}>
                Повторить
              </button>
              <a href={'/api/editions/' + id + '/file'}>Скачать PDF</a>
            </>
          ) : (
            <>Открываем страницу {n}…</>
          )}
        </div>
      )}
    </>
  );
}
