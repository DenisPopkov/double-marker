import type { Answer, Chapter } from '../../academy/model';
import { api } from '../../lib/api';
import { siteUrl } from '../../lib/host';
import { mp3For, savedKey as wordsKey } from '../glossary/model';
import { favorites } from '../profile';
import { readNote, noteKey } from '../notes';
import { readLocal } from '../local';
import type { Batch, Gloss, Index, Row, ShortLesson } from './catalog';
import { address, isLesson, type Textbook, type Page } from './model';

export type Material = {
  page: Page;
  row: Row;
  chapter?: Chapter;
  lesson?: ShortLesson;
  word?: Gloss;
  answer?: Answer;
  solution?: { answer: string; extra?: Answer['extra'] };
  media?: { url: string; label: string; type: 'audio' | 'video' };
};
export type Passage = { page: Page; body?: Material };
export async function batch<T>(name: string, signal: AbortSignal) {
  if (!/^(?:catalog|(?:words|lessons)-\d+)$/.test(name)) throw Error('Неизвестная часть каталога.');
  const r = await fetch(siteUrl(address + name + '.json'), {
    credentials: 'omit',
    mode: 'same-origin',
    redirect: 'error',
    signal,
  });
  if (!r.ok) throw Error('Не удалось загрузить материалы.');
  return (await r.json()) as T;
}
export function liked(index: Index) {
  const set = new Set(favorites());
  for (const b of index.books)
    b.units.forEach((_, i) => {
      const key = noteKey(b.id, i + 1);
      const n = readNote(key);
      if (n.saved || n.body || Object.values(n.highlights).some((l) => l.length)) set.add(b.id + '.' + (i + 1));
    });
  const words = readLocal<unknown>(wordsKey, []);
  if (Array.isArray(words)) for (const w of words) if (typeof w === 'string') set.add('word.' + w);
  return set;
}
const media = (url: string, label: string, type: 'audio' | 'video' = 'audio') => ({ url, label, type });
export function sample(chapter: Chapter, row: Row) {
  const { sheets, tasks, audio } = chapter.unit;
  const base = '/api/editions/' + chapter.id + '/chapters/' + chapter.index + '/audio/';
  if (row.quiz) {
    if (tasks[row.quiz - 1]?.ear) return media(base + 'q' + row.quiz + '.wav', 'Запись к вопросу');
    return;
  }
  if (row.leaf) {
    const leaf = sheets[row.leaf - 1];
    if (!leaf?.audio.length) return;
    const k = sheets.slice(0, row.leaf - 1).reduce((sum, leaf) => sum + leaf.audio.length, 0) + 1;
    return media(base + 'b' + k + '.wav', 'Первая запись к листу');
  }
  if (audio.length) return media(base + '1.wav', audio[0].label);
}
export async function prepareVolume(
  book: Textbook,
  map: Map<string, Row>,
  keys: boolean,
  signal: AbortSignal,
  onReady: (n: number) => void,
) {
  const texts = new Map<string, Promise<Batch>>();
  const chapters = new Map<string, Promise<Chapter>>();
  async function material(page: Page): Promise<Passage> {
    if (!isLesson(page)) return { page };
    const row = map.get(page.ref);
    if (!row) throw Error('Материал ' + page.ref + ' не найден. Проверьте список.');
    const body: Material = { page, row };
    if (row.batch) {
      if (!texts.has(row.batch)) texts.set(row.batch, batch<Batch>(row.batch, signal));
      const content = await texts.get(row.batch)!;
      if (row.kind === 'lesson') {
        const item = content.lessons.find((l) => l.id === row.ref);
        if (!item) throw Error('Нет урока ' + row.ref);
        body.lesson = item;
        if (item.video) body.media = media(item.video, 'Видеопример', 'video');
      } else {
        const word = content.words.find((w) => 'word.' + w.id === row.ref);
        if (!word) throw Error('Нет термина ' + row.ref);
        body.word = word;
        body.media = media(mp3For(word.id), 'Озвученное определение');
      }
    } else {
      const url = ('/api/editions/' + row.book + '/chapters/' + row.chapter) as `/api/${string}`;
      if (!chapters.has(url)) chapters.set(url, api<Chapter>(url, undefined, signal));
      const chapter = await chapters.get(url)!;
      body.chapter = chapter;
      body.media = sample(chapter, row);
      if (keys && row.quiz)
        body.answer = await api<Answer>(
          (url + '/answers/' + row.quiz) as `/api/${string}`,
          { reveal: true },
          signal,
        );
      if (keys && row.leaf)
        body.solution = await api<NonNullable<Material['solution']>>(
          (url + '/sheets/' + row.leaf + '/check') as `/api/${string}`,
          {},
          signal,
        );
    }
    return { body, page };
  }
  const result: Passage[] = [];
  const unique = new Map<string, Promise<Passage>>();
  let next = 0,
    done = 0;
  async function run() {
    while (next < book.pages.length && !signal.aborted) {
      const index = next++;
      const page = book.pages[index];
      if (!unique.has(page.ref)) unique.set(page.ref, material(page));
      const { body } = await unique.get(page.ref)!;
      result[index] = body ? { page, body: { ...body, page } } : { page };
      if (!signal.aborted) onReady(++done);
    }
  }
  await Promise.all([run(), run(), run()]);
  if (signal.aborted) throw new DOMException('Отменено', 'AbortError');
  return result;
}
