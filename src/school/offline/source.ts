import { workbookRevision } from '../../data/workbook-layout';
import {editionFile,leftFiles} from '../orientation/editions';
import {siteUrl,studyFetch} from '../../lib/host';
import { api } from '../../lib/api';
import type { Entry as Example } from '../practice/model';

type IndexEntry = { id: string; title: string; kind: 'book' | 'workbook' };
export type Edition = { book: string; title: string; version: number; practice: boolean };
export type Choice = { title: string; part: string; url: string; kind: 'pdf' | 'wav' };
export async function available(signal: AbortSignal): Promise<Edition[]> {
  const list = await api<IndexEntry[]>('/api/editions', undefined, signal);
  return list.map(({ id, title, kind }) => ({
    book: id,
    title,
    version: kind === 'workbook' ? workbookRevision : 1,
    practice: kind === 'book',
  }));
}
export function choices(book: Edition,left=false): Choice[] {
  const id = book.book;
  const sided=!!leftFiles(id)&&left;
  const items: Choice[] = [
    {
      part: sided?'book-left':'book',
      kind: 'pdf',
      title: sided?'Электронное издание для левшей':'Электронное издание',
      url: editionFile(id,sided),
    },
  ];
  if (book.practice)
    items.push(
      {
        part: 'notebook',
        kind: 'pdf',
        title: 'Тетрадь для практики',
        url: '/api/editions/' + id + '/notebook.pdf',
      },
      { part: sided?'print-left':'print', kind: 'pdf', title: sided?'Для печати · для левшей':'Версия для печати', url: editionFile(id,sided,true) },
    );
  return items;
}
export function sound(id: string, entry: Example): Choice {
  return {
    part: 'clip-' + entry.chapter + '-' + entry.key,
    kind: 'wav',
    title: entry.code + ' · ' + entry.title,
    url: '/api/editions/' + id + '/chapters/' + entry.chapter + '/audio/' + entry.key + '.wav',
  };
}
export async function copy(item: Choice, signal: AbortSignal) {
  const reply = await studyFetch(item.url, {
    credentials: 'omit',
    mode: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    signal,
  });
  if (!reply.ok) throw Error('Не удалось получить файл. Проверьте соединение и повторите попытку.');
  const bytes = await reply.arrayBuffer();
  const magic = String.fromCharCode(...new Uint8Array(bytes, 0, Math.min(4, bytes.byteLength)));
  if (magic !== (item.kind === 'pdf' ? '%PDF' : 'RIFF')) throw Error('Ответ сервера не содержит нужный файл.');
  return bytes;
}
export function size(bytes: number) {
  return (
    new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(
      bytes < 1048576 ? bytes / 1024 : bytes / 1048576,
    ) + (bytes < 1048576 ? ' КБ' : ' МБ')
  );
}
export const appHome = siteUrl('/school/offline/');
export function compatible() {
  return (
    window.isSecureContext &&
    !!crypto.subtle &&
    'indexedDB' in window &&
    'serviceWorker' in navigator &&
    'caches' in window
  );
}
export async function loaded() {
  if (!compatible()) return false;
  const reg = await navigator.serviceWorker.getRegistration(appHome);
  if (!reg?.active || reg.scope !== new URL(appHome, location.origin).href) return false;
  for (const k of await caches.keys())
    if (k.startsWith('dm-public-offline-') && (await (await caches.open(k)).match(appHome))) return true;
  return false;
}
export async function prepare() {
  const registration = await navigator.serviceWorker.register(appHome + 'sw.js', {
    scope: appHome,
    updateViaCache: 'none',
  });
  if (!registration.active || registration.installing || registration.waiting) {
    const current = registration.installing || registration.waiting;
    if (current)
      await new Promise<void>((yes, no) => {
        const stop = () => {
          clearTimeout(timeout);
          current.removeEventListener('statechange', status);
        };
        const status = () => {
          if (current.state === 'activated') {
            stop();
            yes();
          } else if (current.state === 'redundant') {
            stop();
            no(Error('Не удалось сохранить приложение. Проверьте свободное место и сеть.'));
          }
        };
        const timeout = setTimeout(() => {
          stop();
          no(Error('Истекло время ожидания. Проверьте сеть и повторите попытку.'));
        }, 90000);
        current.addEventListener('statechange', status);
        status();
      });
  }
  if (!(await loaded())) throw Error('Не получилось проверить запуск. Попробуйте открыть страницу снова.');
}
export async function removeShell() {
  const reg = await navigator.serviceWorker.getRegistration(appHome);
  if (reg && reg.scope === new URL(appHome, location.origin).href) await reg.unregister();
  for (const name of await caches.keys()) if (name.startsWith('dm-public-offline-')) await caches.delete(name);
}
