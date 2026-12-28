import { useEffect, useRef, useState } from 'react';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { download } from '../practice/recording';
import type { Entry } from './library';
export type FileView = { item: Entry; data: ArrayBuffer };
export function Reader({
  file,
  close,
  mark,
}: {
  file: FileView;
  close: () => void;
  mark: (page: number) => void;
}) {
  const { item, data } = file;
  const panel = useRef<HTMLDivElement>(null);
  const [url, point] = useState(''),
    [page, go] = useState(item.page ?? 1),
    [zoom, resize] = useState(100);
  const [doc, open] = useState<PDFDocumentProxy>(),
    [error, fail] = useState(''),
    [drawn, draw] = useState(0),
    [text, transcript] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    panel.current?.focus();
    const cancel = new AbortController();
    const buffer = new Blob([data], { type: item.kind === 'pdf' ? 'application/pdf' : 'audio/wav' });
    const u = URL.createObjectURL(buffer);
    point(u);
    let done: (() => void) | undefined;
    if (item.kind === 'pdf')
      void (async () => {
        try {
          const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs');
          if (cancel.signal.aborted) return;
          pdf.GlobalWorkerOptions.workerSrc = worker;
          const request = pdf.getDocument({
            data: data.slice(0),
            useWasm: false,
            useWorkerFetch: false,
            isOffscreenCanvasSupported: false,
          });
          done = () => {
            void request.destroy();
          };
          const doc = await request.promise;
          if (!cancel.signal.aborted) open(doc);
        } catch {
          if (!cancel.signal.aborted)
            fail('Не удалось показать PDF в браузере. Скачайте файл и откройте его в приложении для чтения.');
        }
      })();
    return () => {
      cancel.abort();
      done?.();
      URL.revokeObjectURL(u);
    };
  }, [file]);
  useEffect(() => {
    if (!doc || !canvas.current) return;
    let stopped = false,
      task: RenderTask | undefined;
    const node = canvas.current;
    draw(0);
    transcript('');
    fail('');
    void (async () => {
      try {
        const current = await doc.getPage(page);
        if (stopped) return;
        const base = current.getViewport({ scale: 1 });
        const viewport = current.getViewport({ scale: Math.min(2200, (1450 * zoom) / 100) / base.width });
        node.width = Math.round(viewport.width);
        node.height = Math.round(viewport.height);
        task = current.render({ canvas: node, viewport });
        await task.promise;
        if (stopped) return;
        draw(page);
        const t = await current.getTextContent();
        if (!stopped)
          transcript(t.items.map((x) => ('str' in x ? x.str + (x.hasEOL ? '\n' : ' ') : '')).join(''));
      } catch {
        if (!stopped) fail('Страница не загрузилась. Измените масштаб или скачайте PDF.');
      }
    })();
    return () => {
      stopped = true;
      task?.cancel();
    };
  }, [doc, page, zoom]);
  function turn(n: number) {
    go(Math.max(1, Math.min(doc?.numPages ?? 1, n)));
  }
  return (
    <div tabIndex={-1} className="of-view" ref={panel}>
      <div className="dm-row">
        <div>
          <p className="dm-tag">Копия на устройстве</p>
          <h2>{item.title}</h2>
        </div>
        <div className="dm-options">
          <button
            onClick={() =>
              download(
                new Blob([data], { type: item.kind === 'pdf' ? 'application/pdf' : 'audio/wav' }),
                item.book + '-' + item.part + '.' + item.kind,
              )
            }
          >
            Скачать {item.kind.toUpperCase()}
          </button>
          <button onClick={close}>Закрыть файл</button>
        </div>
      </div>
      {error && (
        <p className="dm-fault" role="alert">
          {error}
        </p>
      )}
      {item.kind === 'wav' ? (
        <audio controls aria-label="Запись с устройства" src={url || undefined} />
      ) : (
        <>
          {doc && (
            <div className="dm-options of-pages">
              <button disabled={page <= 1} onClick={() => turn(page - 1)}>
                ← Назад
              </button>
              <label>
                Страница
                <select value={page} onChange={(e) => turn(+e.currentTarget.value)}>
                  {Array.from({ length: doc.numPages }, (_, i) => (
                    <option key={i}>{i + 1}</option>
                  ))}
                </select>
                из {doc.numPages}
              </label>
              <button disabled={page >= doc.numPages} onClick={() => turn(page + 1)}>
                Далее →
              </button>
              <button disabled={zoom <= 75} aria-label="Уменьшить" onClick={() => resize(zoom - 25)}>
                −
              </button>
              <output>{zoom}%</output>
              <button disabled={zoom >= 225} aria-label="Увеличить" onClick={() => resize(zoom + 25)}>
                +
              </button>
              <button onClick={() => mark(page)}>Сохранить страницу</button>
            </div>
          )}
          {!!text && (
            <details>
              <summary>Текст страницы</summary>
              <p>{text}</p>
            </details>
          )}
          {!drawn && !error && <p role="status">Открываем PDF…</p>}
          <div className="of-sheet" tabIndex={0} role="region" aria-label="Страница документа">
            <canvas
              ref={canvas}
              data-page={drawn}
              style={{ width: zoom + '%', visibility: drawn ? 'visible' : 'hidden' }}
              role="img"
              aria-label={item.title + ' · страница ' + page}
            />
          </div>
        </>
      )}
    </div>
  );
}
