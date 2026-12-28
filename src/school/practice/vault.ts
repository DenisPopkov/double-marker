import type { Wave } from './recording';

export type Take = {
  id: string;
  label: string;
  origin: string;
  time: number;
  rate: number;
  frames: number;
  shift: number;
};
export type SavedTake = Take & { samples: Float32Array };
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('dm.audio.takes.v1', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('metadata', { keyPath: 'id' });
      req.result.createObjectStore('waves', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Error('Другая вкладка занята.'));
  });
}
async function action<T>(mode: IDBTransactionMode, run: (tx: IDBTransaction) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(['metadata', 'waves'], mode);
      const req = run(tx);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error ?? Error('Ошибка локального хранилища'));
    });
  } finally {
    db.close();
  }
}
export async function listTakes(): Promise<Take[]> {
  const items: Take[] = await action('readonly', (tx) => tx.objectStore('metadata').getAll());
  return items
    .filter(
      (m) =>
        m &&
        typeof m.id === 'string' &&
        typeof m.label === 'string' &&
        typeof m.time === 'number' &&
        typeof m.origin === 'string' &&
        Number.isFinite(m.rate) &&
        Number.isFinite(m.frames),
    )
    .sort((a, b) => b.time - a.time);
}
export async function loadTake(id: string): Promise<SavedTake> {
  const take: SavedTake = await action('readonly', (tx) => tx.objectStore('waves').get(id));
  if (
    !(take?.samples instanceof Float32Array) ||
    take.samples.length !== take.frames ||
    take.rate < 8000 ||
    take.rate > 384000 ||
    !Number.isFinite(take.shift)
  )
    throw Error('Запись уже удалена или повреждена.');
  return take;
}
export async function saveTake(wave: Wave, label: string, origin: string, shift = 0) {
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) =>
    v.toString(16).padStart(8, '0'),
  ).join('');
  const info: Take = {
    id,
    rate: wave.rate,
    frames: wave.samples.length,
    label: label.trim().slice(0, 100) || 'Моя запись',
    time: Date.now(),
    origin,
    shift,
  };
  await action('readwrite', (tx) => {
    tx.objectStore('waves').add({ ...info, samples: wave.samples });
    return tx.objectStore('metadata').add(info);
  });
  return info;
}
export async function eraseTake(id: string) {
  await action('readwrite', (tx) => {
    tx.objectStore('waves').delete(id);
    return tx.objectStore('metadata').delete(id);
  });
}
