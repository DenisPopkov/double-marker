import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { works } from '../../server/press/index';
import { entries } from '../../src/school/reader/edition-index';
import { ordinal, spoken } from './pronounce';

const finish = (line: string) => (/[.?!…]$/.test(line) ? line : line + '.');
export function library() {
  return Object.values(works).map((work) => {
    const id = work.id.toLowerCase();
    const item = entries.find((e) => e.id === id)!;
    const chapters = work.units.map((u, k) => {
      if (u.title !== item.chapters[k] || u.prose.length !== 2) throw Error(id + ' ' + k);
      const key = id.slice(1) + '.' + (k + 1);
      const name =
        (k === 0 ? finish(item.title) + ' ' : '') + 'Глава ' + ordinal(k + 1) + '. ' + finish(u.title);
      return [name, ...u.prose, 'Пример. ' + u.example, 'Попробуйте. ' + u.tryIt].map((line) =>
        finish(spoken(line, key)),
      );
    });
    const source = createHash('sha256').update(JSON.stringify(chapters)).digest('hex');
    return { id, title: item.title, titles: item.chapters, chapters, source };
  });
}

if (process.argv[1]?.endsWith('catalog.ts')) {
  const dir = process.argv[2] || '.work/voice';
  mkdirSync(dir, { recursive: true });
  const books = library();
  const text = JSON.stringify(books);
  if (/undefined|NaN/.test(text)) throw Error('Некорректная расшифровка');
  writeFileSync(join(dir, 'catalog.json'), text);
  console.log(
    books.length,
    'книг,',
    books.flatMap((b) => b.chapters).length,
    'глав,',
    books.flatMap((b) => b.chapters.flat()).length,
    'фрагментов',
  );
}
