// A vault is a deliberate local copy of already-downloadable material.
// No API response, session cookie, ticket URL, raw key or passphrase is cached.
export type Entry = {
  id: string;
  book: string;
  title: string;
  part: string;
  version: number;
  kind: 'pdf' | 'wav';
  bytes: number;
  time: number;
  page?: number;
};
type Packet = { iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer };
type Header = { id: string; salt: Uint8Array<ArrayBuffer>; proof: Packet };
export type Shelf = { id: string; key: CryptoKey };
const storeName = 'dm.offline.files.v1';
const text = new TextEncoder(),
  reader = new TextDecoder();
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const rid = () => Array.from(random(16), (n) => n.toString(16).padStart(2, '0')).join('');
function open() {
  return new Promise<IDBDatabase>((yes, no) => {
    const request = indexedDB.open(storeName, 1);
    request.onupgradeneeded = () => {
      for (const name of ['header', 'index', 'files']) request.result.createObjectStore(name);
    };
    request.onsuccess = () => yes(request.result);
    request.onerror = () => no(request.error);
    request.onblocked = () => no(Error('Закройте вторую вкладку библиотеки.'));
  });
}
async function work<T>(mode: IDBTransactionMode, run: (tx: IDBTransaction) => IDBRequest<T>, s?: Shelf) {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(['header', 'index', 'files'], mode);
      let req: IDBRequest<T>;
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () =>
        reject(
          Error(
            tx.error?.name === 'QuotaExceededError'
              ? 'Недостаточно места на устройстве. Удалите лишние копии.'
              : 'Полка изменилась или браузер запретил запись. Откройте её снова.',
          ),
        );
      if (s) {
        const header = tx.objectStore('header').get('profile');
        header.onsuccess = () => {
          if (!header.result || header.result.id !== s.id) {
            tx.abort();
            return;
          }
          req = run(tx);
        };
      } else req = run(tx);
    });
  } finally {
    db.close();
  }
}
async function keyFor(password: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', text.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', iterations: 600000, hash: 'SHA-256', salt },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
async function seal(s: Shelf, path: string, bytes: ArrayBuffer): Promise<Packet> {
  const iv = random(12);
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: text.encode(s.id + '/' + path) },
    s.key,
    bytes,
  );
  return { iv, data };
}
async function read(s: Shelf, path: string, item: Packet) {
  return crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: item.iv, additionalData: text.encode(s.id + '/' + path) },
    s.key,
    item.data,
  );
}
const profile = () => work<Header | undefined>('readonly', (tx) => tx.objectStore('header').get('profile'));
export async function exists() {
  return !!(await profile());
}
export async function create(password: string) {
  if (password.trim().length < 10 || password.length > 200)
    throw Error('Придумайте пароль длиной от 10 до 200 символов.');
  const salt = random(16),
    s = { id: rid(), key: await keyFor(password, salt) };
  const proof = await seal(s, 'check', text.encode('dm.shelf.v1').buffer);
  await work('readwrite', (tx) => tx.objectStore('header').add({ id: s.id, salt, proof }, 'profile'));
  return s;
}
export async function unlock(password: string) {
  const h = await profile();
  if (!h) throw Error('Копии удалены. Создайте полку заново.');
  const s = { id: h.id, key: await keyFor(password, h.salt) };
  try {
    if (reader.decode(await read(s, 'check', h.proof)) !== 'dm.shelf.v1') throw Error();
    return s;
  } catch {
    throw Error('Пароль не подошёл. Проверьте раскладку и регистр.');
  }
}
export async function files(s: Shelf) {
  const items = await work<{ id: string; meta: Packet }[]>(
    'readonly',
    (tx) => tx.objectStore('index').getAll(),
    s,
  );
  const out = await Promise.all(
    items.map(async ({ id, meta }) => {
      const data = JSON.parse(reader.decode(await read(s, 'meta/' + id, meta))) as Entry;
      if (id !== data.id) throw Error('Не удалось прочитать список.');
      return data;
    }),
  );
  return out.sort((a, b) => b.time - a.time);
}
export async function put(
  s: Shelf,
  information: Omit<Entry, 'id' | 'time' | 'bytes'>,
  bytes: ArrayBuffer,
  id = rid(),
) {
  const row: Entry = { ...information, id, bytes: bytes.byteLength, time: Date.now() };
  const [meta, payload] = await Promise.all([
    seal(s, 'meta/' + id, text.encode(JSON.stringify(row)).buffer),
    seal(s, 'body/' + id, bytes),
  ]);
  await work(
    'readwrite',
    (tx) => {
      tx.objectStore('files').put(payload, id);
      return tx.objectStore('index').put({ id, meta }, id);
    },
    s,
  );
  return row;
}
export async function bookmark(s: Shelf, row: Entry, page: number) {
  const meta = await seal(s, 'meta/' + row.id, text.encode(JSON.stringify({ ...row, page })).buffer);
  await work(
    'readwrite',
    (tx) => {
      const req = tx.objectStore('index').get(row.id);
      req.onsuccess = () => {
        if (req.result) tx.objectStore('index').put({ id: row.id, meta }, row.id);
      };
      return req;
    },
    s,
  );
}
export async function content(s: Shelf, id: string) {
  const record = await work<Packet | undefined>('readonly', (tx) => tx.objectStore('files').get(id), s);
  if (!record) throw Error('Файл уже удалён.');
  return read(s, 'body/' + id, record);
}
export function discard(s: Shelf, id: string) {
  return work(
    'readwrite',
    (tx) => {
      tx.objectStore('files').delete(id);
      return tx.objectStore('index').delete(id);
    },
    s,
  );
}
export function erase() {
  return work('readwrite', (tx) => {
    tx.objectStore('files').clear();
    tx.objectStore('index').clear();
    return tx.objectStore('header').clear();
  });
}
