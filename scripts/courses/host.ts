// Portable player. Only the included local files and the learning worker are used.
// file:// does not support fetching a neighbour module in every browser.
import { type Kit, route } from './manifest';
declare global {
  interface Window {
    coursePack: Kit;
    courseEngine?: string;
    courseTracks?: Record<string, string>;
  }
}
export const kit = window.coursePack;
export const current = decodeURIComponent(location.pathname.split('/').pop() || 'index.html').replace(
  /\.html$/,
  '',
);
export const publicBase = '.';
export const publicRelease = '.';
export const siteUrl = <T extends string | undefined | null>(s: T): T => (s ? route(kit, current, s) : s) as T;
export const localPath = (path: string) => path;
type Reply = { id: number; status: number; type: string; payload: string | ArrayBuffer };
let start: Promise<Worker> | undefined;
let counter = 0;
const pending = new Map<number, { accept: (r: Response) => void; fail: (e: Error) => void }>();
function script(path: string) {
  return new Promise<void>((resolve, reject) => {
    const el = document.createElement('script');
    el.onload = () => resolve();
    el.onerror = () => reject(Error('Не найден ' + path + '. Распакуйте архив целиком.'));
    el.src = path;
    document.head.appendChild(el);
  });
}
async function boot() {
  if (!window.courseEngine) await script('library.js');
  if (!window.courseEngine) throw Error('Не найден учебный модуль.');
  const link = URL.createObjectURL(new Blob([window.courseEngine], { type: 'text/javascript' }));
  const worker = new Worker(link, { name: 'Двойная метка · курс' });
  delete window.courseEngine;
  const release = () => URL.revokeObjectURL(link);
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    release();
    const job = pending.get(data.id);
    if (!job) return;
    let body = data.payload;
    job.accept(new Response(body, { status: data.status, headers: { 'Content-Type': data.type } }));
  };
  worker.onerror = () => {
    release();
    start = undefined;
    worker.terminate();
    for (const job of pending.values()) job.fail(Error('Не удалось запустить тренажёр в этом браузере.'));
  };
  return worker;
}
function binary(base64: string) {
  const raw = atob(base64),
    bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new Response(bytes);
}
let tracks: Promise<void> | undefined;
export async function studyFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const signal = options.signal;
  signal?.throwIfAborted();
  if (path.startsWith('data:') && path.includes(';base64,')) return binary(path.split(',')[1]);
  const session = path.match(/^\/api\/editions\/(p45|p46)\/tracks\.zip$/);
  if (session) {
    await (tracks ??= script('multitrack.js'));
    const raw = window.courseTracks?.[session[1]];
    if (!raw) throw Error('Распакуйте папку с дорожками целиком.');
    return binary(raw);
  }
  if (!path.startsWith('/api/')) throw Error('Этого файла нет в комплекте.');
  const worker = await (start ??= boot().catch((e) => {
    start = undefined;
    throw e;
  }));
  signal?.throwIfAborted();
  const response = await new Promise<Response>((ok, no) => {
    const id = ++counter;
    const clear = () => {
      pending.delete(id);
      signal?.removeEventListener('abort', abort);
    };
    const abort = () => {
      clear();
      no(new DOMException('Отменено', 'AbortError'));
    };
    pending.set(id, {
      accept: (r) => {
        clear();
        ok(r);
      },
      fail: (e) => {
        clear();
        no(e);
      },
    });
    signal?.addEventListener('abort', abort, { once: true });
    try {
      worker.postMessage({ id, path, method: options.method || 'GET', body: options.body });
    } catch (e) {
      clear();
      no(e);
    }
  });
  if (path === '/api/school/me' && response.ok) {
    const info = await response.json();
    const has = (b: { id: string }) => kit.books.some((x) => x.id === b.id);
    return Response.json({ ...info, books: info.books.filter(has) });
  }
  return response;
}
