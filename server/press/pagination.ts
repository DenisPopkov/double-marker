import { byTerm } from '../../src/school/atlas/directory';
import type { Work, Leaf } from './kit';
import type { Clip, ReaderPage } from '../../src/academy/model';

export type Page = {
  kind: 'cover' | 'contents' | 'lesson' | 'sheet' | 'quiz' | 'keys' | 'subject' | 'volumes';
  index: number;
  sub: number;
  title: string;
  sheet?: Leaf;
};
export const rev = (w: Work) =>
  Number(w.id.slice(1)) >= 49 && Number(w.id.slice(1)) <= 68
    ? 2
    : Number(w.id.slice(1)) >= 49
      ? 1
      : Number(w.id.slice(1)) >= 24 ||
          ['P08', 'P09', 'P10', 'P13', 'P14', 'P16', 'P17', 'P20', 'P21'].includes(w.id)
        ? 2
        : 3;
export const pad = (x: number) => String(x).padStart(2, '0');
export function paginate(w: Work) {
  const pages: Page[] = [];
  const add = (kind: Page['kind'], title: string, index = 0, sub = 0, sheet?: Leaf) =>
    pages.push({ kind, title, index, sub, sheet });
  const all = w.units.flatMap((u, index) => u.sheets.map((sheet, sub) => ({ sheet, sub, index })));
  function append(placement: Leaf['placement'], chapter?: number) {
    for (const { sheet, index, sub } of all)
      if (sheet.placement === placement && (chapter === undefined || index === chapter))
        add('sheet', sheet.title, index, sub, sheet);
  }
  add('cover', w.question);
  add('contents', 'Оглавление');
  append('opening');
  for (const [index, u] of w.units.entries()) {
    add('lesson', u.title, index);
    if (w.id !== 'P04') append(undefined, index);
  }
  if (w.id === 'P04') append(undefined);
  append('practice');
  const tasks = w.units.length * 2;
  // Distribute a short last row over the last two pages.
  const runs = (size: number, kind: 'quiz' | 'keys') => {
    const n = Math.ceil(tasks / size);
    for (let i = 0; i < n; i++) {
      const start = Math.ceil((i * tasks) / n),
        end = Math.ceil(((i + 1) * tasks) / n);
      add(kind, (kind === 'quiz' ? 'Задания ' : 'Ответы ') + pad(start + 1) + '–' + pad(end), start, end);
    }
  };
  runs(4, 'quiz');
  runs(6, 'keys');
  append('key');
  append('end');
  if (w.id === 'P100') {
    for (let from = 0; from < byTerm.length; from += 50) {
      const to = Math.min(byTerm.length, from + 50);
      add('subject', 'Слова ' + (from + 1) + '–' + to, from, to);
    }
    add('volumes', 'Книги и главы');
  }
  return pages;
}
export const starts = (pages: Page[]) => pages.flatMap((p, i) => (p.kind === 'lesson' ? [i + 1] : []));
export const offset = (w: Work, i: number, j: number) =>
  w.units[i].sheets.slice(0, j).reduce((n, s) => n + s.audio.length, 0);
export function audioIndex(w: Work) {
  const index: { code: string; caption: string; clip: Clip }[] = [];
  for (const [i, u] of w.units.entries()) {
    const add = (type: string, c: Clip) =>
      index.push({ code: pad(i + 1) + '-' + type, caption: c.label, clip: c });
    u.audio.forEach((c, k) => add('A' + pad(k + 1), c));
    u.sheets.forEach((s, j) => s.audio.forEach((c, k) => add('B' + pad(offset(w, i, j) + k + 1), c)));
    u.tasks.forEach(({ ear }, k) => {
      if (ear) add('Q' + pad(i * 2 + k + 1), ear);
    });
  }
  return index;
}

// Detailed page references are loaded in the reader.
export function readerPages(w: Work): ReaderPage[] {
  return paginate(w).map(({ kind, index, sub, title, sheet }) => {
    const chapter =
      kind === 'subject' || kind === 'volumes'
        ? 1
        : kind === 'quiz' || kind === 'keys'
          ? Math.floor(index / 2) + 1
          : index + 1;
    const task = kind === 'quiz' || kind === 'keys' ? (index % 2) + 1 : 0;
    const codes: string[] = [];
    if (kind === 'lesson') w.units[index].audio.forEach((_, k) => codes.push(pad(chapter) + '-A' + pad(k + 1)));
    if (sheet) {
      const first = offset(w, index, sub) + 1;
      sheet.audio.forEach((_, k) => codes.push(pad(chapter) + '-B' + pad(first + k)));
    }
    if (kind === 'quiz') {
      for (let q = index; q < sub; q++) {
        const unit = Math.floor(q / 2);
        if (w.units[unit].tasks[q % 2].ear) codes.push(pad(unit + 1) + '-Q' + pad(q + 1));
      }
    }
    return {
      title,
      chapter,
      ...(codes.length ? { codes } : {}),
      ...(kind === 'quiz' ? { questions: [index + 1, sub] as [number, number] } : {}),
      ...(kind === 'subject' || kind === 'volumes' || kind === 'cover' || kind === 'contents' || kind === 'keys'
        ? { printOnly: true }
        : {}),
      ...(task ? { task } : {}),
      ...(sheet ? { leaf: sub + 1 } : {}),
      ...(sheet?.journal ? { day: sheet.journal } : {}),
    };
  });
}
