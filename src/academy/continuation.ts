// Keep reading positions and selected answer indexes local to this device.
export type Bookmark = {
  chapter: number;
  task: number;
  sheet?: number;
  form?: number;
  score: Record<string, number>;
  done: number[];
  scroll: number;
  panel: string;
  finished?: boolean;
};
const key = (id: string) => 'dm.edition.v1.' + id;
export function bookmark(id: string, chapters = 100): Bookmark {
  try {
    const value = JSON.parse(localStorage.getItem(key(id)) || 'null');
    if (value && Number.isInteger(value.chapter) && value.chapter >= 1 && value.chapter <= chapters) {
      const answers = Object.fromEntries(
        Object.entries(value.score || {}).filter(
          ([k, v]) =>
            /^[1-9]\d?-[12]$/.test(k) &&
            Number(k.split('-')[0]) <= chapters &&
            typeof v === 'number' &&
            v >= 0 &&
            v < 3,
        ),
      ) as Record<string, number>;
      return {
        chapter: value.chapter,
        sheet: Number.isInteger(value.sheet) && value.sheet > 0 ? value.sheet : 1,
        form: id === 'p20' && [1, 2, 3].includes(value.form) ? value.form : undefined,
        task: value.task === 2 ? 2 : 1,
        score: answers,
        done: Array.isArray(value.done)
          ? Array.from(
              new Set<number>(
                value.done.filter((v: number) => Number.isInteger(v) && v > 0 && v <= chapters * 2),
              ),
            )
          : [],
        scroll: Number.isFinite(value.scroll) ? value.scroll : 0,
        panel: ['practice', 'task'].includes(value.panel) ? value.panel : 'read',
        finished: value.finished === true && value.chapter === chapters,
      };
    }
  } catch {
    /* Reading still works without storage. */
  }
  return { chapter: 1, task: 1, score: {}, done: [], scroll: 0, panel: 'read' };
}
export function saveMark(id: string, position: Bookmark) {
  try {
    localStorage.setItem(key(id), JSON.stringify(position));
    return true;
  } catch {
    return false;
  }
}
export function began(id: string, chapters = 100) {
  try {
    const value = JSON.parse(localStorage.getItem(key(id)) || 'null');
    return Boolean(value && Number.isInteger(value.chapter) && value.chapter >= 1 && value.chapter <= chapters);
  } catch {
    return false;
  }
}
