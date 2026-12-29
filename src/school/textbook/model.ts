export type Hue = 'sun' | 'sea' | 'clay' | 'ink';
export const colors: Record<Hue, string> = {
  sun: 'Лимонный',
  sea: 'Голубой',
  clay: 'Коралловый',
  ink: 'Графитовый',
};
export type Page = { id: string; ref: string; note: string; title: string; done: boolean };
export type Textbook = { id: string; title: string; goal: string; color: Hue; updated: number; pages: Page[] };
export const address = '/school/textbook/';
export const prefix = 'dm.textbook.v1.';
export const limit = 64;
const token = /^[a-f0-9]{16}$/;
export function isVolumeKey(key: string) {
  return key.startsWith(prefix) && token.test(key.slice(prefix.length));
}
export function safeText(value: unknown, max: number): value is string {
  return (
    typeof value === 'string' &&
    value.length <= max &&
    !/[\ud800-\udfff]|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]|data:[^\s]*;base64,|-----BEGIN [^-]*PRIVATE KEY-----|https?:\/\/\S+(?:#|\?)[^\s]{14,}|[a-zA-Z0-9_-]{43,}|(?:password|token|пароль|секретный ключ)\s*[:=]/iu.test(
      value,
    )
  );
}
const object = (v: unknown, keys: string[]): v is Record<string, unknown> =>
  !!v &&
  typeof v === 'object' &&
  Object.getPrototypeOf(v) === Object.prototype &&
  Object.keys(v).length === keys.length &&
  keys.every((k) => Object.hasOwn(v, k));
export function sourceCode(s: unknown): s is string {
  return (
    typeof s === 'string' &&
    (/^(?:sound|guitars|hands|rhythm|notes|harmony|cables|amps|pedals|processors)-(?:0[1-9]|10)$/.test(s) ||
      /^practice-(?:10[1-9]|1[1-9]\d|[2-4]\d\d|500)$/.test(s) ||
      /^p(?:0[1-9]|[1-9]\d|100)\.[1-9]\d?(?:\.(?:q[12]|[1-9]\d?))?$/.test(s) ||
      /^stage\.[a-z]+-set\.[1-9]\d?$/.test(s) ||
      /^word\.[a-z0-9-]{1,55}$/.test(s))
  );
}
export function validTextbook(v: unknown, key?: string): v is Textbook {
  if (
    !object(v, ['id', 'title', 'goal', 'color', 'updated', 'pages']) ||
    typeof v.id !== 'string' ||
    !token.test(v.id) ||
    (key !== undefined && key !== prefix + v.id)
  )
    return false;
  if (
    !safeText(v.title, 80) ||
    !v.title.trim() ||
    !safeText(v.goal, 240) ||
    typeof v.color !== 'string' ||
    !Object.hasOwn(colors, v.color)
  )
    return false;
  if (typeof v.updated !== 'number' || !Number.isSafeInteger(v.updated) || v.updated < 1 || v.updated > 8.64e15)
    return false;
  if (!Array.isArray(v.pages) || v.pages.length > limit) return false;
  const ids = new Set<string>();
  for (const row of v.pages) {
    if (
      !object(row, ['id', 'ref', 'note', 'title', 'done']) ||
      typeof row.id !== 'string' ||
      !token.test(row.id) ||
      ids.has(row.id)
    )
      return false;
    if (!safeText(row.note, 1000) || !safeText(row.title, 96) || typeof row.done !== 'boolean') return false;
    if (row.ref === 'section') {
      if (row.done || !row.title.trim()) return false;
    } else if (!sourceCode(row.ref)) return false;
    ids.add(row.id);
  }
  return true;
}
export const uid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (v) => v.toString(16).padStart(2, '0')).join('');
export function pageOf(ref: string, title = ''): Page {
  return { id: uid(), ref, title, note: '', done: false };
}
export function makeBook(title: string, refs: string[] = [], goal = '', color: Hue = 'sun'): Textbook {
  return {
    id: uid(),
    title: title.trim(),
    goal,
    color,
    updated: Date.now(),
    pages: refs.map((ref) => pageOf(ref)),
  };
}
export const isLesson = (p: Page) => p.ref !== 'section';
export function progress(v: Textbook) {
  const list = v.pages.filter(isLesson);
  return { total: list.length, done: list.filter((p) => p.done).length, next: list.find((p) => !p.done)?.id };
}
export function movePage(items: Page[], from: number, to: number) {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) return items;
  const copy = items.slice();
  const [entry] = copy.splice(from, 1);
  copy.splice(to, 0, entry);
  return copy;
}
export const textFormat = 'double-marker/textbook-1';
export const bookBytes = 512 * 1024;
export function sendDraft(book: Textbook, notes = false) {
  if (!validTextbook(book)) throw Error('Проверьте название, комментарии и порядок материалов.');
  const copy = {
    ...book,
    pages: book.pages.map((p) => ({ ...p, ...(notes ? {} : { note: '', done: false }) })),
  };
  return JSON.stringify({ format: textFormat, book: copy }, null, 2);
}
export function receiveDraft(json: string, known: Set<string>) {
  if (new TextEncoder().encode(json).length > bookBytes) throw Error('Файл больше 512 КБ.');
  let input;
  try {
    input = JSON.parse(json.replace(/^\uFEFF/, ''));
  } catch {
    throw Error('Не удалось прочитать файл учебника.');
  }
  if (!object(input, ['format', 'book']) || input.format !== textFormat || !validTextbook(input.book))
    throw Error('Откройте JSON, сохранённый в разделе «Мой учебник».');
  const bad = input.book.pages.find((p) => isLesson(p) && !known.has(p.ref));
  if (bad) throw Error('Материала ' + bad.ref + ' нет в этой версии библиотеки. Книга не добавлена.');
  return { ...input.book, id: uid(), updated: Date.now() };
}
