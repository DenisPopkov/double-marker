import {recallKey,mergePlans,validPlans} from './recall/clock';
import {awardKey, joinMarks} from './achievements/marks';
import {
  fits,
  isRecord,
  kind,
  overlay,
  redact,
  validItem,
  validItems,
  withoutText,
  type SyncItems,
} from './sync-schema';

const format = 'double-marker/study-v1';
export type Choice = 'skip' | 'incoming' | 'merge';
export type Change = { key: string; local?: unknown; incoming: unknown; merge?: unknown };
export type Local = {
  items: SyncItems;
  raw: Record<string, string>;
  blocked: string[];
};
type ReadStore = Pick<Storage, 'getItem' | 'key' | 'length'>;
type Store = ReadStore & Pick<Storage, 'setItem' | 'removeItem'>;
export class SyncError extends Error {}

function decode(key: string, raw: string) {
  return ['goal', 'recent'].includes(kind(key)!) ? raw : JSON.parse(raw);
}
function encode(key: string, value: unknown) {
  return ['goal', 'recent'].includes(kind(key)!) ? String(value) : JSON.stringify(value);
}
export function collect(storage: ReadStore, text: boolean): Local {
  const data: Local = { items: {}, raw: {}, blocked: [] };
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key || !kind(key) || (!text && kind(key) === 'goal')) continue;
    const raw = storage.getItem(key);
    if (raw === null) continue;
    data.raw[key] = raw;
    try {
      let value: unknown = decode(key, raw);
      if (kind(key) === 'bookmark' && isRecord(value)) {
        const { score: _, ...progress } = value;
        value = progress;
      }
      if (!text) value = withoutText(key, value);
      if (value === undefined) continue;
      if (!validItem(key, value)) throw new Error();
      data.items[key] = value;
    } catch {
      // A corrupted or future-format record cannot be exported or overwritten.
      data.blocked.push(key);
    }
  }
  return data;
}
export function backup(items: SyncItems, includeText: boolean) {
  const visible = includeText ? items : redact(items);
  const result = { format, created: new Date().toISOString(), includeText, items: visible };
  if (!validItems(visible, includeText) || !fits(result))
    throw new SyncError('Копия не помещается в 4 МБ. Попробуйте без текста заметок.');
  return JSON.stringify(result);
}
export function unpack(text: string, includeText: boolean) {
  const bad = new SyncError('Файл не подходит. Выберите JSON прогресса «Двойной метки» объёмом до 4 МБ.');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw bad;
  }
  if (
    !isRecord(value) ||
    Object.keys(value).length !== 4 ||
    value.format !== format ||
    typeof value.created !== 'string' ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value.created) ||
    !Number.isFinite(Date.parse(value.created)) ||
    typeof value.includeText !== 'boolean' ||
    !validItems(value.items, value.includeText) ||
    !fits(value)
  )
    throw bad;
  return {
    items: includeText ? value.items : redact(value.items),
    updated: value.created,
    hasText: value.includeText,
  };
}
// Ignore object property order. Array order still matters in a practice log.
function stable(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (isRecord(value))
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + stable(value[k]))
        .join(',') +
      '}'
    );
  return JSON.stringify(value);
}
function combineLists(a: unknown[], b: unknown[]) {
  // Keep repeated attempts even when they share a date, duration and result.
  const count = new Map<string, number>();
  const merged = [...a];
  for (const item of a) count.set(stable(item), (count.get(stable(item)) || 0) + 1);
  for (const item of b) {
    const id = stable(item),
      left = count.get(id) || 0;
    if (left) count.set(id, left - 1);
    else merged.push(item);
  }
  return merged;
}
function combine(key: string, a: unknown, b: unknown): unknown {
  let merged: unknown;
  if (key === recallKey && validPlans(a) && validPlans(b)) merged = mergePlans(a, b);
  if (key === awardKey) merged = joinMarks(a, b);
 if(key==='dm.pathway.v1'&&isRecord(a)&&isRecord(b)&&isRecord(a.done)&&isRecord(b.done)&&isRecord(a.exams)&&isRecord(b.exams)){
 merged={active:a.active,done:{...b.done,...a.done},exams:{...b.exams,...a.exams}};
 }
  if(key==='dm.band.marks.v1'&&isRecord(a)&&isRecord(b)){
  const join=(field:string)=>[...new Set([...(a[field] as string[]),...(b[field] as string[])])];
  merged={stars:join('stars'),done:join('done')};
  }
  if (key === 'dm.workbooks.v1' && isRecord(a) && isRecord(b)) {
    if (Object.entries(a).some(([id, mark]) => b[id] && b[id] !== mark)) return;
    merged = { ...a, ...b };
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (['dm.unbox.v1','dm.shelf.v1', 'dm.school.saved.v1', 'dm.school.programs.v1', 'dm.lessons.v1'].includes(key))
      merged = [...new Set([...a, ...b])];
    if(key==='dm.ear.queue.v1')merged=combineLists(a,b).slice(-32);
    if(key==='dm.runway.v1'){
     const rows=new Map<string,{key:string;points:number;time:number}>();
     for(const rec of [...a,...b]){
      const old=rows.get(rec.key);
      if(!old||rec.points>old.points)rows.set(rec.key,rec)
     }
     merged=[...rows.values()].sort((x,y)=>x.time-y.time).slice(-160)
    }
    if (key === 'dm.practice.v1')
      merged = combineLists(a, b).sort(
        (x, y) => Number((y as { at: number }).at) - Number((x as { at: number }).at),
      );
    if (key === 'dm.school.run.v1')
      merged = combineLists(a, b)
        .sort((x, y) => (x as { at: number }).at - (y as { at: number }).at)
        .slice(-240);
    if (key === 'dm.school.log.v1')
      merged = combineLists(a, b).sort((x, y) =>
        String((x as { date: string }).date).localeCompare((y as { date: string }).date),
      );
  }
  if (
    key === 'dm.month.v1' &&
    isRecord(a) &&
    isRecord(b) &&
    a.instrument === b.instrument &&
    isRecord(a.done) &&
    isRecord(b.done) &&
    isRecord(a.checks) &&
    isRecord(b.checks)
  ) {
    const done = { ...a.done };
    for (const [day, date] of Object.entries(b.done)) {
      if (done[day] && done[day] !== date) return;
      done[day] = date;
    }
    const checks = { ...a.checks } as Record<string, number[]>;
    for (const [day, steps] of Object.entries(b.checks))
      checks[day] = [...new Set([...(checks[day] ?? []), ...(steps as number[])])];
    merged = { instrument: a.instrument, done, checks, day: Math.max(Number(a.day), Number(b.day)) };
  }
  if (merged !== undefined && validItem(key, merged)) return merged;
}
export function differences(local: Local, file: SyncItems) {
  const changes: Change[] = [];
  const keys = Object.keys(file).sort();
  for (const key of keys) {
    if (local.blocked.includes(key)) continue;
    const a = local.items[key],
      b = file[key];
    if (stable(a) === stable(b)) continue;
    const merge = combine(key, a, b);
    changes.push({ key, local: a, incoming: b, merge });
  }
  return changes.sort((a, b) => Number(conflict(b)) - Number(conflict(a)));
}
export const conflict = (row: Change) => row.local !== undefined && row.incoming !== undefined;
export function selected(row: Change, choices: Record<string, Choice>): Choice {
  if (choices[row.key]) return choices[row.key];
  return conflict(row) ? 'skip' : 'incoming';
}
export function prepare(changes: Change[], choices: Record<string, Choice>) {
  const result: SyncItems = {};
  for (const row of changes) {
    const choice = selected(row, choices);
    if (choice === 'incoming') result[row.key] = row.incoming;
    if (choice === 'merge' && row.merge !== undefined) result[row.key] = row.merge;
  }
  return result;
}
export function checkLocal(storage: ReadStore, local: Local, keys: string[]) {
  if (keys.some((key) => storage.getItem(key) !== (local.raw[key] ?? null))) {
    throw new SyncError('В этом браузере появились изменения. Сверьте записи ещё раз.');
  }
}
export function applyLocal(storage: Store, local: Local, pull: SyncItems) {
  if (!validItems(pull, true)) throw new SyncError('В копии обнаружены неизвестные данные.');
  const keys = Object.keys(pull);
  checkLocal(storage, local, keys);
  const next: Record<string, string> = {};
  for (const [key, input] of Object.entries(pull)) {
    if (local.blocked.includes(key)) throw new SyncError('Эту запись нужно проверить вручную.');
    const existing = local.raw[key] === undefined ? undefined : decode(key, local.raw[key]);
    let value = overlay(existing, key, input);
    if (kind(key) === 'bookmark' && isRecord(value)) value = { ...value, score: existing?.score ?? {} };
    next[key] = encode(key, value);
  }
  const applied: string[] = [];
  try {
    for (const [key, value] of Object.entries(next)) {
      storage.setItem(key, value);
      applied.push(key);
    }
  } catch {
    let restored = true;
    for (const key of applied.reverse()) {
      try {
        if (storage.getItem(key) !== next[key]) continue;
        if (local.raw[key] === undefined) storage.removeItem(key);
        else storage.setItem(key, local.raw[key]);
      } catch {
        restored = false;
      }
    }
    throw new SyncError(
      restored
        ? 'Недостаточно места в браузере. Локальные записи не изменились.'
        : 'Записи сохранились не полностью. Скачайте файл и повторите сверку.',
    );
  }
  return keys;
}
