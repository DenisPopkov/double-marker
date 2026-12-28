import { strict as a } from 'node:assert';
import { checkBook } from './manuscripts';
import type { Manuscript } from '../../server/press/series/author';
import { glob } from 'node:fs/promises';
import { basename } from 'node:path';
const ids = process.argv.slice(2).map((x) => x.toLowerCase());
if (!ids.length) for await (const s of glob('server/press/series/p[0-9]*.ts')) ids.push(basename(s, '.ts'));
const max = [
  140, 140, 120, 80, 160, 140, 160, 180, 120, 180, 140, 160, 140, 140, 100, 120, 160, 120, 180, 120, 100, 180,
  160, 140, 300, ...Array(52).fill(200) as number[],
];
for (const key of ids.sort()) {
  a(/^p(?:2[4-9]|[3-9]\d|100)$/.test(key));
  const { book, sample, exam }: Manuscript = (await import('../../server/press/series/' + key + '.ts')).default;
  a.equal(book.id, key.toUpperCase());
  const r = checkBook(book);
  a(r.pages <= max[Number(key.slice(1)) - 24], book.id + ' слишком много страниц ' + r.pages);
  a(sample.length > 50 && sample.length <= 430);
  a.equal(exam.checkpoints.length, 2);
  a.equal(exam.errors.length, 2);
  a.equal(exam.criteria.length, 3);
  a.equal(exam.steps.length, 3);
  a(
    exam.checkpoints[0].chapter < exam.checkpoints[1].chapter &&
      exam.checkpoints[1].chapter <= book.units.length,
  );
  a(
    book.units.every((u) => u.audio.length || u.sheets.some((s) => s.audio.length)),
    key + ' Главе нужен звуковой пример',
  );
  const sheets = book.units.flatMap((u) => u.sheets);
  for (const field of ['intro', 'walkthrough', 'ask', 'answer'] as const) {
    const unique = new Set(sheets.map((s) => s[field].trim())).size;
    a(unique >= sheets.length * 0.8, key + ' однообразные ' + field + ' ' + unique + '/' + sheets.length);
  }
  console.log(Object.values(r).join('  '));
}
