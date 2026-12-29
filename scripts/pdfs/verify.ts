import { byTerm, byBook, code } from '../../src/school/atlas/directory';
import { chapterLinks } from '../../src/school/atlas/links';
import { checkFreeText } from '../content-check';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { resolve, sep } from 'node:path';
import { paginate, offset, pad } from '../../server/press/pagination';
import { note, pitch, type Figure } from '../../src/academy/model';
import type { Work } from '../../server/press/kit';
import { workbookArtText } from './workbook-art';
import {
  type Pack,
  workbookRevision,
  workbookStart,
  workbookPages,
  workbookTocPages,
} from '../../src/data/packs';
import { studyFor } from '../../server/workshops';

// Check the actual selectable text, independently of the renderer. A matching
// title, file size or page count alone does not catch a stale lesson or key.
// Ignore line wraps and punctuation but keep musical accidentals and digits.
const letters = (s: string) =>
  s
    .normalize('NFC')
    .toLocaleLowerCase('ru-RU')
    .replace(/[^\p{L}\p{N}♭♯]+/gu, '');
async function textOf(bytes: Uint8Array, work?: Work, pack?: Pack, label?: string) {
  const job = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: false,
    standardFontDataUrl: resolve('node_modules/pdfjs-dist/standard_fonts') + sep,
    stopAtErrors: true,
    verbosity: 0,
  });
  try {
    const doc = await job.promise;
    const pages: string[] = [];
    const refs = new Map<number, number>(),
      links = new Map<number, number[]>();
    const plan = work ? paginate(work) : [];
    const contents = pack ? workbookTocPages(pack.items.length) : 0;
    const perIndex = pack ? Math.ceil(pack.items.length / contents) : 0;
    const addresses = new Map<string, number>();
    const targets = new Map<number, string[]>();
    if (pack) {
      addresses.set('index-1', 2);
      targets.set(1, ['index-1']);
      for (let k = 0; k < contents; k++) {
        const neighbors: string[] = [];
        if (k) neighbors.push('index-' + k);
        if (k + 1 < contents) neighbors.push('index-' + (k + 2));
        addresses.set('index-' + (k + 1), k + 2);
        targets.set(k + 2, neighbors);
      }
      for (const [i] of pack.items.entries()) {
        const start = workbookStart(pack.items.length, i);
        const idx = 1 + Math.floor(i / perIndex);
        const group = ['lesson-', 'case-', 'project-'].map((prefix) => prefix + (i + 1));
        targets.get(idx + 1)!.push(group[0]);
        for (const [j, tag] of group.entries()) {
          addresses.set(tag, start + j);
          targets.set(start + j, ['index-' + idx, ...group.filter((s) => s !== tag)]);
        }
      }
    }
    const toc = work ? await doc.getOutline() : null;
    const bookmarks = toc?.[0]?.items;
    // pdfjs-dist 6 returns a Map in the legacy worker and a record in its type declarations.
    const tags = work ? await doc.getMarkInfo() : null;
    if (
      work &&
      (bookmarks?.length !== doc.numPages || !(tags instanceof Map ? tags.get('Marked') : tags?.Marked))
    )
      throw Error('Нет полного набора закладок или структуры · ' + work.id);
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const text = content.items.map((x) => ('str' in x ? x.str : '')).join(' ');
      checkFreeText(text, (label || work?.id || pack?.id || 'PDF') + ' · с. ' + n);
      pages.push(letters(text));
      if (pack) {
        const where = pack.id + ' / ' + n;
        if (!page.ref) throw Error('Нет номера страницы тетради ' + where);
        refs.set(n, page.ref.num);
        const annotations = await page.getAnnotations();
        if (annotations.some((a) => a.subtype !== 'Link' || a.url || !addresses.has(a.dest)))
          throw Error('Посторонняя ссылка в тетради ' + where);
        const links = new Set(annotations.map((a) => a.dest));
        const want = targets.get(n);
        if (!want || want.length !== links.size || want.some((l) => !links.has(l)))
          throw Error('Неверные переходы ' + where + ' / ' + JSON.stringify([...links]));
      }
      if (work) {
        const where = work.id + ' / ' + n;
        if (!page.ref) throw Error('Нет ссылки на страницу ' + where);
        refs.set(n, page.ref.num);
        const entry = bookmarks![n - 1];
        const dest = entry?.dest;
        if (
          !Array.isArray(dest) ||
          dest[0]?.num !== page.ref.num ||
          (n > 1 && letters(entry.title) !== letters(plan[n - 1]?.title || ''))
        )
          throw Error('Закладка ведёт на другую страницу · ' + where + ' · ' + entry?.title);
        const annotations = await page.getAnnotations();
        const targets = annotations.map((a) => {
          if (a.subtype !== 'Link' || a.url || typeof a.dest !== 'string' || !/^p[1-9][0-9]*$/.test(a.dest))
            throw Error('Посторонняя ссылка ' + where);
          return Number(a.dest.slice(1));
        });
        if (!targets.length || (n > 2 && !targets.includes(2)))
          throw Error('Не вернуться к оглавлению · ' + where);
        links.set(n, targets);
      }
      page.cleanup();
    }
    if (work) {
      for (const target of new Set([...links.values()].flat())) {
        const actual = await doc.getDestination('p' + target);
        if (!actual || !refs.has(target) || actual[0]?.num !== refs.get(target))
          throw Error('Ошибка ссылки · ' + work.id + ' / ' + target);
      }
      for (const [i, p] of plan.entries()) {
        const expected = links.get(i + 1)!;
        const require = (to: number) => {
          if (!expected.includes(to)) throw Error('Нет перехода · ' + work.id + ' / ' + (i + 1) + ' → ' + to);
        };
        if (work.id === 'P100') {
          if (p.kind === 'contents' || p.kind === 'subject' || p.kind === 'volumes') {
            for (const [t, node] of plan.entries())
              if (
                node.kind === 'volumes' ||
                (node.kind === 'subject' && (p.kind !== 'contents' || node.index === 0))
              )
                require(t + 1);
          }
          if (p.kind === 'subject' || p.kind === 'volumes') {
            const subjects = p.kind === 'subject' ? byTerm.slice(p.index, p.sub) : byBook;
            for (const item of subjects)
              require(plan.findIndex((pg) => pg.kind === 'lesson' && pg.index === item.chapter - 1) + 1);
          }
        }
        if (p.kind === 'contents') for (const [k, x] of plan.entries()) if (x.kind === 'lesson') require(k + 1);
        if (p.kind === 'keys' || p.kind === 'quiz') {
          for (let q = p.index; q < p.sub; q++) {
            require(
              plan.findIndex(
                (x) => x.kind === (p.kind === 'keys' ? 'quiz' : 'keys') && x.index <= q && q < x.sub,
              ) + 1,
            );
          }
        }
        if (work.id === 'P20' && p.sheet?.placement === 'end' && p.sheet.figure.kind === 'table')
          for (const row of p.sheet.figure.rows)
            for (const values of row.slice(1))
              if (values !== '—') for (const number of values.split(', ')) require(Number(number));
        if ((work.id === 'P20' || work.id === 'P21') && p.kind === 'lesson')
          for (const [page, leaf] of plan.entries())
            if (leaf.kind === 'sheet' && leaf.index === p.index) require(page + 1);
        if (p.kind === 'sheet') require(plan.findIndex((x) => x.kind === 'lesson' && x.index === p.index) + 1);
      }
    }
    if (pack)
      for (const [tag, num] of addresses) {
        const dest = await doc.getDestination(tag);
        if (!dest || dest[0]?.num !== refs.get(num))
          throw Error('Ошибка ссылки ' + pack.id + ' / ' + tag + ' / ' + num);
      }
    return pages;
  } finally {
    await job.destroy();
  }
}
function checkPage(id: string, pages: string[], n: number, fields: string[]) {
  const page = pages[n - 1];
  for (const text of fields) {
    const expected = letters(text);
    if (!expected || !page?.includes(expected))
      throw Error(
        'Печатный текст расходится с источником · ' + id + ' · стр. ' + n + ' · ' + text.slice(0, 120),
      );
  }
  return fields.length;
}
function diagramText(f: Figure, blank = false) {
  const fields = [f.name];
  if (f.kind === 'table') fields.push(...f.cols, ...f.rows.flatMap((r) => (blank ? r.slice(0, 1) : r)));
  if (f.kind === 'table' && f.drawing && !blank) fields.push(...f.drawing.labels.map(([, , label]) => label));
  if (f.kind === 'grips') fields.push(...f.chords.flatMap((c) => [c.name, c.shape, c.tones]));
  if (f.kind === 'wheel' && !blank) fields.push(...f.keys);
  if (f.kind === 'map' && !blank) fields.push(...f.points.map(([s, t]) => note(pitch(s, t, f.tuning))));
  return fields.filter((s) => letters(s).length > 0);
}
function tracks(chapter: number, key: string, start: number, n: number) {
  if (!n) return [];
  return [pad(chapter) + '-' + key + pad(start), ...(n === 1 ? [] : [key + pad(start + n - 1)])];
}
export async function verifyEdition(work: Work, title: string, bytes: Uint8Array) {
  const pages = await textOf(bytes, work);
  const verify = (n: number, values: string[]) => checkPage(work.id, pages, n, values);
  const plan = paginate(work);
  if (plan.length !== pages.length) throw Error('Сбилась нумерация ' + work.id);
  const questions = work.units.flatMap((u) => u.tasks);
  let count = 0;
  for (const [k, p] of plan.entries()) {
    const u = work.units[p.index],
      n = k + 1;
    if (work.id === 'P100' && p.kind === 'lesson')
      count += verify(
        n,
        chapterLinks(p.index + 1).flatMap((x) => [
          x.id + ' · гл. ' + pad(x.chapter) + ' · с. ' + x.page,
          x.name,
        ]),
      );
    if (p.kind === 'subject')
      count += verify(
        n,
        byTerm.slice(p.index, p.sub).map((x) => x.term),
      );
    if (p.kind === 'volumes')
      count += verify(
        n,
        byBook.map((x) => code(x.volume) + ' · гл. ' + pad(x.lesson)),
      );
    if (p.kind === 'cover') count += verify(n, [title, work.question, work.goal, work.requires]);
    if (p.kind === 'contents') count += verify(n, ['Оглавление', ...work.units.map((x) => x.title)]);
    if (p.kind === 'lesson')
      count += verify(n, [
        u.title,
        ...u.prose,
        u.example,
        u.tryIt,
        ...diagramText(u.figure),
        ...tracks(p.index + 1, 'A', 1, u.audio.length),
      ]);
    if (p.kind === 'sheet') {
      const s = p.sheet!;
      count += verify(n, [
        s.title,
        s.intro,
        s.walkthrough,
        s.ask,
        s.answer,
        ...diagramText(s.figure, s.blank),
        ...(s.second ? diagramText(s.second) : []),
        ...tracks(p.index + 1, 'B', offset(work, p.index, p.sub) + 1, s.audio.length),
      ]);
    }
    if (p.kind === 'keys' || p.kind === 'quiz')
      for (const [j, q] of questions.slice(p.index, p.sub).entries())
        count += verify(
          n,
          p.kind === 'keys'
            ? [q.correct, q.why]
            : [
                q.ask,
                ...q.choices,
                ...(q.ear ? tracks(Math.floor((p.index + j) / 2) + 1, 'Q', p.index + j + 1, 1) : []),
              ],
        );
  }
  return count;
}
export async function verifyWorkbook(pack: Pack, bytes: Uint8Array, left = false) {
  const pages = await textOf(bytes, undefined, pack);
  if (pages.length !== workbookPages(pack)) throw Error('Число страниц ' + pack.id);
  const verify = (n: number, values: string[]) => checkPage(pack.id, pages, n, values);
  let count = verify(1, [
    pack.title,
    pack.description,
    'Ред. ' + workbookRevision,
    ...(left ? ['Для левшей'] : []),
  ]);
  const perIndex = Math.ceil(pack.items.length / workbookTocPages(pack.items.length));
  for (const [i, l] of pack.items.entries()) {
    const n = workbookStart(pack.items.length, i);
    const f = studyFor(l.id, left);
    count += verify(2 + Math.floor(i / perIndex), [l.title]);
    count += verify(n, [
      '1 из 3',
      l.title,
      l.lead,
      ...l.body,
      ...workbookArtText(l.id),
      ...l.steps,
      l.question,
      l.answer,
      l.mistake,
    ]);
    count += verify(n + 1, ['2 из 3', f.title, f.premise, ...f.cases.flat(), ...f.table.flat(), f.point]);
    count += verify(n + 2, [
      '3 из 3',
      f.project,
      f.setup,
      ...f.actions,
      f.ask,
      ...f.options.map((v, i) => 'АБВ'[i] + v),
      'Ответ ' + 'АБВ'[f.key] + '. ' + f.why,
      f.follow,
    ]);
  }
  return count;
}

// Supplements share the same visibility rules as the books. Use the actual
// PDF bytes, since a new page may have been produced from an old template.
export async function verifySupplement(bytes: Uint8Array, filename: string) {
  return (await textOf(bytes, undefined, undefined, filename)).length;
}
