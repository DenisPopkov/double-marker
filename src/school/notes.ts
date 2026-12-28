import { isMark, paragraphKey } from './reader/ink';
import { readLocal, today } from './local';
import type { Note } from './notebook-model';
export const noteKey = (id: string, index: number) => 'dm.note.v1.' + id + '.' + index;
export function readNote(key: string): Note {
  const data = readLocal<Partial<Note>>(key, {});
  const highlights: Note['highlights'] = {};
  for (const [k, ranges] of Object.entries(data.highlights ?? {})) {
    if (!paragraphKey.test(k) || !Array.isArray(ranges)) continue;
    const clean: Note['highlights'][string] = [];
    for (const r of ranges.filter(isMark).sort((a, b) => a[0] - b[0])) {
      if (r[0] >= (clean.at(-1)?.[1] ?? 0)) clean.push(r);
      if (clean.length >= 50) break;
    }
    if (clean.length) highlights[k] = clean;
  }
  return {
    saved: data.saved === true,
    body: typeof data.body === 'string' ? data.body.slice(0, 3000) : '',
    homework: data.homework === true,
    pass: data.pass === true,
    checked: Array.isArray(data.checked)
      ? data.checked.filter((c) => Number.isInteger(c) && c >= 0 && c < 20)
      : [],
    highlights,
    updated: typeof data.updated === 'string' ? data.updated : today(),
  };
}
export function mergeMark(previous: [number, number][], added: [number, number]) {
  const output: [number, number][] = [];
  for (const [start, end] of [...previous, added].sort((a, b) => a[0] - b[0])) {
    const last = output.at(-1);
    if (last && last[1] >= start) last[1] = Math.max(last[1], end);
    else output.push([start, end]);
  }
  return output.slice(0, 50);
}
