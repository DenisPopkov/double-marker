import {studyFetch} from '../../lib/host';
import { rate } from '../band/render';
import { channel, controls, type Channel } from '../band/mixer';
import { audioBuffer, type Wave } from '../practice/recording';
import { defaultPiece, dump, parseDraft, type Draft } from './model';
import { beats } from '../band/spec';
export type Edit = { name: string; offset: number; off: number[]; flip: boolean };
export type Layer = { wave: Wave; label: string };
export type Source = 'own' | 'p45' | 'p46';
export type Session = {
  source: Source;
  draft: Draft;
  layers: Layer[];
  rows: Channel[];
  edits: Edit[];
  volume: number;
  before?: { rows: Channel[]; volume: number; edits: Edit[] };
  steps: number[];
  memo: string;
};
export type Backing = { names: string[]; waves: Wave[]; help: string };
export const lessons = {
  p45: {
    title: 'Два движения навстречу',
    names: ['LOW', 'HIGH', 'CLICK', 'REF'],
    guide:
      'Разведите партии по сторонам, прослушайте их вместе. Сверьте начало и конец с REF. В итоговом миксе выключите CLICK и REF.',
  },
  p46: {
    title: 'Переулок',
    names: ['LOW', 'GRID', 'OFF', 'LEAD_T01', 'LEAD_T02', 'SEND', 'CLICK', 'REF'],
    guide:
      'В партии T01 отыщите дефект в пятом такте. Подставьте вместо тактов 5 и 6 вторую запись. Сравните переходы со стереосуммой REF, здесь она сведена в моно.',
  },
};
export const edit = (): Edit => ({ name: '', offset: 0, off: [], flip: false });
export function initial(draft = defaultPiece(), source: Source = 'own'): Session {
  const count = source === 'own' ? 4 : lessons[source].names.length;
  const rows = controls(count);
  if (source !== 'own')
    lessons[source].names.forEach((name, i) => {
      rows[i] = { ...channel(i), gain: 0.63, mute: ['CLICK', 'REF', 'LEAD_T02', 'SEND'].includes(name) };
    });
  return {
    source,
    draft,
    rows,
    steps: [],
    memo: '',
    volume: 0.82,
    layers: [],
    edits: Array.from({ length: count }, edit),
  };
}
export function timing(s: Session) {
  const meter = s.source === 'own' ? s.draft.meter : '4/4',
    bpm = s.source === 'own' ? s.draft.bpm : 80;
  const count = s.source === 'own' ? s.draft.bars.length : 9;
  const length = (beats[meter] * 15) / bpm;
  return { meter, bpm, count, length, duration: count * length };
}
export function label(s: Session) {
  return s.source === 'own' ? s.draft.title : lessons[s.source].title;
}
export function append(s: Session, layer: Layer, offset = 0) {
  if (s.rows.length >= 12) throw Error('Доступно до 12 дорожек. Удалите одну из своих записей.');
  return {
    ...s,
    before: undefined,
    layers: [...s.layers, layer],
    edits: [...s.edits, { ...edit(), offset }],
    rows: [...s.rows, channel(s.rows.length)],
  };
}
export function drop(s: Session, i: number) {
  const j = i - (s.rows.length - s.layers.length);
  if (j < 0 || j >= s.layers.length) throw Error('Нельзя удалить часть аранжировки.');
  return {
    ...s,
    before: undefined,
    layers: s.layers.filter((_, k) => k !== j),
    edits: s.edits.filter((_, k) => k !== i),
    rows: s.rows.filter((_, k) => k !== i),
  };
}
export function remember(s: Session) {
  return { ...s, before: { rows: s.rows, edits: s.edits, volume: s.volume } };
}
export function compare(s: Session): Session {
  return s.before ? { ...remember(s), ...s.before } : s;
}
export function spliceTakes(s: Session) {
  if (s.source !== 'p46') throw Error('Нужна сессия P46.');
  return {
    ...s,
    edits: s.edits.map((e, i) =>
      i === 3 ? { ...e, off: [4, 5] } : i === 4 ? { ...e, off: [0, 1, 2, 3, 6, 7, 8] } : e,
    ),
    rows: s.rows.map((r, i) => ({ ...r, solo: false, mute: i >= 6 || (i === 5 && r.mute) })),
  };
}
export function place(wave: Wave, e: Edit, seconds: number, count: number) {
  const n = Math.round(rate * seconds);
  if (wave.rate !== rate) throw Error('Неверная частота сессии.');
  if (!e.offset && !e.off.length && !e.flip && wave.samples.length === n) return wave;
  const samples = new Float32Array(n),
    offset = Math.round((e.offset * rate) / 1000);
  const fade = Math.round(rate * 0.004);
  for (let b = 0; b < count; b++) {
    if (e.off.includes(b)) continue;
    const start = Math.max(offset, Math.round((n * b) / count)),
      stop = Math.min(offset + wave.samples.length, Math.round((n * (b + 1)) / count));
    const left = b === 0 || start === offset || e.off.includes(b - 1);
    const right = b === count - 1 || stop === offset + wave.samples.length || e.off.includes(b + 1);
    const dir = e.flip ? -1 : 1;
    for (let i = Math.max(0, start); i < Math.min(n, stop); i++) {
      samples[i] =
        wave.samples[i - offset] *
        dir *
        Math.min(1, left ? (i - start) / fade : 1, right ? (stop - 1 - i) / fade : 1);
    }
  }
  return { samples, rate };
}
export async function convert(wave: Wave) {
  if (wave.rate === rate) return wave;
  const frames = Math.max(1, Math.round((wave.samples.length * rate) / wave.rate));
  const off = new OfflineAudioContext(1, frames, rate);
  const source = off.createBufferSource();
  source.buffer = audioBuffer(off, wave);
  source.connect(off.destination);
  source.start();
  const output = await off.startRendering();
  return { rate, samples: output.getChannelData(0).slice() };
}
export async function fetchParts(id: Exclude<Source, 'own'>, signal: AbortSignal): Promise<Backing> {
  const res = await studyFetch('/api/editions/' + id + '/tracks.zip', {
    mode: 'same-origin',
    credentials: 'omit',
    cache: 'no-store',
    signal,
  });
  if (!res.ok) throw Error('Не удалось открыть мультитрек. Проверьте соединение и повторите попытку.');
  const { unzipSync, strFromU8 } = await import('fflate');
  const zip = unzipSync(new Uint8Array(await res.arrayBuffer()), {
    filter: (file) => file.originalSize <= 3000000 && /^(?:[A-Z0-9_]+\.wav|README\.txt)$/.test(file.name),
  });
  signal.throwIfAborted();
  const names = lessons[id].names;
  const ctx = new OfflineAudioContext(1, 1, rate);
  const waves = await Promise.all(
    names.map(async (name) => {
      const data = zip[name + '.wav'];
      if (!data) throw Error('В сессии не хватает дорожки.');
      const buffer = await ctx.decodeAudioData(data.slice().buffer);
      if (buffer.length !== rate * 27) throw Error('Проверьте длительность сессии.');
      const samples = buffer.getChannelData(0).slice();
      if (buffer.numberOfChannels === 2) {
        const right = buffer.getChannelData(1);
        for (let j = 0; j < samples.length; j++) samples[j] = (samples[j] + right[j]) * 0.5;
      }
      return { rate, samples };
    }),
  );
  signal.throwIfAborted();
  return { names, waves, help: strFromU8(zip['README.txt']) };
}
function open() {
  return new Promise<IDBDatabase>((yes, no) => {
    const req = indexedDB.open('dm.studio.versions.v1', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('list', { keyPath: 'id' });
      req.result.createObjectStore('data', { keyPath: 'id' });
    };
    req.onsuccess = () => yes(req.result);
    req.onerror = () => no(req.error);
    req.onblocked = () => no(Error('База занята другой вкладкой.'));
  });
}
async function dbCall<T>(mode: IDBTransactionMode, request: (x: IDBTransaction) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(['list', 'data'], mode);
      const req = request(tx);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(Error('Не удалось сохранить работу. Проверьте свободное место.'));
    });
  } finally {
    db.close();
  }
}
export type Version = { id: string; time: number; source: Source; title: string; parts: number };
export async function saves(): Promise<Version[]> {
  const rows = await dbCall<Version[]>('readonly', (tx) => tx.objectStore('list').getAll());
  return rows.sort((a, b) => b.time - a.time);
}
export async function save(s: Session) {
  const time = Date.now(),
    id = time + '-' + crypto.getRandomValues(new Uint32Array(1))[0];
  const info: Version = { id, time, title: label(s), source: s.source, parts: s.rows.length };
  const draft = parseDraft(dump(s.draft));
  // Keep recorded takes and controls locally. Fetch the backing tracks when reopening the session.
  await dbCall('readwrite', (tx) => {
    tx.objectStore('list').add(info);
    return tx.objectStore('data').add({ id, session: { ...s, draft } });
  });
  return info;
}
export async function load(id: string) {
  const row = await dbCall<{ session: Session } | undefined>('readonly', (tx) =>
    tx.objectStore('data').get(id),
  );
  if (!row) throw Error('Эту версию уже удалили.');
  const s = row.session;
  parseDraft(dump(s.draft));
  if (
    !['own', 'p45', 'p46'].includes(s.source) ||
    s.rows.length !== s.edits.length ||
    s.layers.length + initial(s.draft, s.source).rows.length !== s.rows.length ||
    s.rows.length > 12 ||
    s.layers.some((l) => l.wave.rate !== rate || !(l.wave.samples instanceof Float32Array))
  )
    throw Error('Версия повреждена.');
  return s;
}
export async function remove(id: string) {
  await dbCall('readwrite', (tx) => {
    tx.objectStore('data').delete(id);
    return tx.objectStore('list').delete(id);
  });
}
