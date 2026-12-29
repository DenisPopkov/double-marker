import { gunzipSync } from 'fflate';
import { decodePackage, groupFor, version, type Package } from './packages';
import type { Result, Query } from './router';

type RequestData = { id: number; path: string; method: string; body?: string };
const files = new Map<string, Promise<Package>>();
const moduleUrl = (file: string) => new URL(file, import.meta.url).href;
async function download(name: string): Promise<Package> {
  const url = moduleUrl('./study/' + name + '.bin');
  const res = await fetch(url, { credentials: 'omit', redirect: 'error', mode: 'same-origin' });
  if (!res.ok) throw Error('Нет данных издания');
  const bytes = new Uint8Array(await res.arrayBuffer());
  const body = decodePackage(new TextDecoder().decode(gunzipSync(bytes)));
  if (body.v !== version || body.name !== name || !body.pages) throw Error('Другая версия книги');
  return body;
}
function load(name: string) {
  let task = files.get(name);
  if (!task) {
    task = download(name).catch((e) => {
      if (files.get(name) === task) files.delete(name);
      throw e;
    });
  }
  files.delete(name);
  files.set(name, task);
  if (files.size > 5) files.delete(files.keys().next().value!);
  return task;
}

async function serve({ path, method, body }: RequestData): Promise<Result> {
  const url = new URL(path, location.origin);
  if (url.origin !== location.origin) throw Error('Неверный адрес');
  const query: Query = { url, method, body };
  const group = groupFor(query);
  if (group) {
    try {
      const file = group.name ? load(group.name) : undefined;
      if (group.action) {
        const [code, source] = await Promise.all([
          import(moduleUrl('./school-practice.js')) as Promise<typeof import('./practice')>,
          file,
        ]);
        const reply = await code.practice(query, source);
        if (
          reply.status === 404 &&
          (url.pathname === '/api/school/coach' || url.pathname === '/api/school/find')
        )
          throw Error('Проверьте версию помощника');
        return reply;
      }
      const content = await file;
      if (content && Object.hasOwn(content.pages, url.pathname)) {
        return { status: 200, type: 'application/json', value: content.pages[url.pathname] };
      }
    } catch {
      // A partial deployment or a damaged package must not lock the reader out.
    }
  }
  const full: typeof import('./full') = await import(moduleUrl('./school-full.js'));
  return full.handle(query);
}
self.onmessage = ({ data }: MessageEvent<RequestData>) => {
  void serve(data)
    .then(({ status, type, value }) => {
      const payload = value instanceof Uint8Array ? new Uint8Array(value).buffer : JSON.stringify(value);
      self.postMessage(
        { id: data.id, status, type, payload },
        { transfer: typeof payload === 'string' ? [] : [payload] },
      );
    })
    .catch(() => {
      self.postMessage({
        id: data.id,
        status: 500,
        type: 'application/json',
        payload: JSON.stringify({ code: 'worker', error: 'Не удалось подготовить упражнение.' }),
      });
    });
};
