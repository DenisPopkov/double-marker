import { schoolFiles, workbookFiles, workbookProgram } from './material-releases';
import { releaseAudio } from '../school/reader/listening';
/** Keep learner data in the same portable, root-relative format on both editions. */
export const publicBase = import.meta.env?.PUBLIC_PAGES_BASE || '';
export const publicRelease = import.meta.env?.PUBLIC_RELEASE || schoolFiles;
const downloads: Record<string, string> = {
  'books.zip': 'Books',
  'complete-a.zip': 'Complete-A',
  'complete-b.zip': 'Complete-B',
  'notebooks.zip': 'Notebooks',
  'workbooks.zip': 'Workbooks',
  'studies.zip': 'Studies',
};
export function mapSiteUrl(
  url: string,
  base: string,
  release: string,
  volumes = release,
  studies = release,
  workbooks = release === schoolFiles ? workbookFiles : release,
) {
  if (!base || !url?.startsWith('/') || url.startsWith('//') || url.startsWith(base + '/')) return url;
  const voice = /^\/api\/editions\/(p(?:0[1-9]|[1-9]\d|100))\/speech\.mp3$/.exec(url);
  if (voice) return releaseAudio + '/' + voice[1] + '.mp3';
  const match = /^\/api\/editions\/([\w-]+)\/(file|audio\.zip)$/.exec(url);
  if (match)
    return match[2] === 'file'
      ? base + '/api/editions/' + match[1] + '/book.pdf'
      : release + '/' + match[1] + '-audio.zip';
  const archive = /^\/api\/downloads\/([a-z-]+\.zip)$/.exec(url);
  if (archive && Object.hasOwn(downloads, archive[1])) {
    const root =
      archive[1] === 'workbooks.zip'
        ? workbooks
        : archive[1] === 'studies.zip'
          ? studies
          : archive[1].startsWith('complete-')
            ? volumes
            : release;
    return root + '/DoubleMarker-' + downloads[archive[1]] + '.zip';
  }
  const plan = /^\/api\/school\/programs\/([a-z-]+)\/files\.zip$/.exec(url);
  if (plan) return (workbookProgram(plan[1]) ? workbooks : release) + '/DoubleMarker-' + plan[1] + '.zip';
  if (url === '/samples/P04.pdf') return base + '/api/editions/p04/book.pdf';
  return base + url;
}
export function siteUrl<T extends string | undefined | null>(url: T): T {
  return (
    url
      ? mapSiteUrl(
          url,
          publicBase,
          publicRelease,
          import.meta.env?.PUBLIC_VOLUMES,
          import.meta.env?.PUBLIC_STUDIES,
          import.meta.env?.PUBLIC_WORKBOOKS,
        )
      : url
  ) as T;
}
export function localPath(path: string) {
  return publicBase && path.startsWith(publicBase + '/') ? path.slice(publicBase.length) : path;
}

type Reply = { id: number; status: number; type: string; payload: string | ArrayBuffer };
const waiting = new Map<number, { ok: (value: Response) => void; fail: (reason: Error) => void }>();
let engine: Worker | undefined,
  serial = 0;
function school() {
  if (engine) return engine;
  const worker = new Worker(siteUrl('/school-engine.js'), { type: 'module', name: 'Двойная метка' });
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    const job = waiting.get(data.id);
    if (job)
      job.ok(new Response(data.payload, { status: data.status, headers: { 'content-type': data.type } }));
  };
  worker.onerror = () => {
    worker.terminate();
    if (engine === worker) engine = undefined;
    for (const job of waiting.values()) job.fail(Error('Не удалось открыть учебный модуль.'));
  };
  engine = worker;
  return worker;
}
export function studyFetch(path: string, options: RequestInit = {}): Promise<Response> {
  if (!publicBase) return fetch(path, options);
  if (
    !path.startsWith('/api/') ||
    /\.(pdf|mp4|zip)$|\/file$|^\/api\/school\/(sample|doctor)\/.*\.wav$/.test(path)
  )
    return fetch(siteUrl(path), options);
  return new Promise((resolve, reject) => {
    const signal = options.signal;
    const worker = school();
    const id = ++serial;
    const abort = () => {
      clear();
      reject(new DOMException('Загрузка отменена', 'AbortError'));
    };
    const clear = () => {
      waiting.delete(id);
      signal?.removeEventListener('abort', abort);
    };
    if (signal?.aborted) return abort();
    signal?.addEventListener('abort', abort, { once: true });
    waiting.set(id, {
      ok: (v) => {
        clear();
        resolve(v);
      },
      fail: (e) => {
        clear();
        reject(e);
      },
    });
    worker.postMessage({ id, path, method: options.method || 'GET', body: options.body });
  });
}
