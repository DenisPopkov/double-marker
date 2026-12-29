import {changedLessons} from '../school/recall/clock';
export const progressKey = 'dm.lessons.v1';
export const lastKey = 'dm.recent.v1';
export function readProgress(): Set<string> {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(progressKey) || '[]');
    if (Array.isArray(items)) return new Set(items.filter((id): id is string => typeof id === 'string'));
  } catch {
    /* Storage can be disabled. Reading still works. */
  }
  return new Set();
}
export function saveProgress(done: Set<string>) {
  try {
    const before = readProgress();
    localStorage.setItem(progressKey, JSON.stringify([...done]));
    changedLessons(before, done);
    return true;
  } catch {
    return false;
  }
}
export function recent() {
  try {
    return localStorage.getItem(lastKey);
  } catch {
    return null;
  }
}
// Lesson marks are shared by all workbooks, reading positions belong to the
// edition the student actually opened. A level and a topic can overlap.
export const workbookKey = 'dm.workbooks.v1';
const lessonName = /^(sound|guitars|hands|rhythm|notes|harmony|cables|amps|pedals|processors)-(?:0[1-9]|10)$/;
export function workbookFor(id: string, via?: string) {
  const topic = lessonName.exec(id)?.[1];
  if (!topic) return;
  return via && /^level-[0-3]$/.test(via) ? via : topic;
}
export function workbookPositions(): Record<string, string> {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(workbookKey) || '{}');
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return {};
    return Object.fromEntries(
      Object.entries(data).filter(([key, id]) => typeof id === 'string' && workbookFor(id, key) === key),
    );
  } catch {
    return {};
  }
}
export function remember(id: string, via?: string) {
  try {
    const legacy = !localStorage.getItem(workbookKey);
    localStorage.setItem(lastKey, via && via !== 'all' ? id + ':' + via : id);
    const workbook = workbookFor(id, via);
    if (workbook) {
      const positions = workbookPositions();
      if (legacy)
        for (const completed of readProgress()) {
          const group = workbookFor(completed);
          if (group) positions[group] = completed;
        }
      if (legacy || positions[workbook] !== id)
        localStorage.setItem(workbookKey, JSON.stringify({ ...positions, [workbook]: id }));
    }
  } catch {
    /* Keep the page usable in private mode. */
  }
}

export type Order = { key: string; ids: string[] };

// A stale or manually edited bookmark is never used as a URL. Both fields
// must match the catalogue generated at build time.
export function continuation(last: string | null, done: Set<string>, entries: string[], orders: Order[]) {
  if (!last) return null;
  const [id, via] = last.split(':');
  if (!entries.includes(id)) return null;
  const flow = orders.find((order) => order.key === via && order.ids.includes(id));
  function firstUnfinished(ids: string[]) {
    const index = ids.indexOf(id);
    return [...ids.slice(index), ...ids.slice(0, index)].find((key) => !done.has(key));
  }
  const inFlow = flow && firstUnfinished(flow.ids);
  const next = inFlow || firstUnfinished(entries);
  const selected = next || id;
  return {
    id: selected,
    via: inFlow || !next ? flow?.key : undefined,
    repeat: !next,
  };
}
