import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { works } from '../../server/press';
import { audioIndex, paginate } from '../../server/press/pagination';
import { secondPasses } from '../../server/press/second-pass';

// A candidate list for an editor. Identical instructions for controlled A/B
// tests are meaningful, so a high score alone never deletes or rewrites text.
type Part = {
  key: string;
  book: string;
  number: number;
  kind: 'chapter' | 'sheet' | 'question';
  words: Set<string>;
  clips: string[];
};
const parts: Part[] = [];
const pad = (x: number) => String(x).padStart(2, '0');
const counts = works.map((work) => {
  const book = work.id.toLowerCase();
  let sheets = 0,
    questions = 0;
  for (const [index, u] of work.units.entries()) {
    const number = index + 1;
    function add(kind: Part['kind'], suffix: string, text: string[], clips: string[] = []) {
      const key = book + '.' + number + suffix;
      const tokens =
        text
          .join(' ')
          .normalize('NFC')
          .toLowerCase()
          .replaceAll('ё', 'е')
          .match(/[\p{L}\p{N}♯♭#]+/gu) ?? [];
      const words = new Set(tokens.slice(4).map((_, j) => tokens.slice(j, j + 5).join(' ')));
      parts.push({ key, book, number, kind, words, clips });
    }
    add('chapter', '', [...u.prose, u.example, u.tryIt]);
    let offset = 0;
    for (const [k, s] of u.sheets.entries()) {
      add(
        'sheet',
        '.s' + (k + 1),
        [s.intro, s.walkthrough, s.ask, s.answer],
        s.audio.map(() => pad(number) + '-B' + pad(++offset) + '.wav'),
      );
      sheets++;
    }
    for (const [k, q] of u.tasks.entries()) {
      add(
        'question',
        '.q' + (k + 1),
        [q.ask, q.why],
        q.ear ? [pad(number) + '-Q' + pad(index * 2 + k + 1) + '.wav'] : [],
      );
      questions++;
    }
  }
  return {
    book,
    chapters: work.units.length,
    pages: paginate(work).length,
    sheets,
    questions,
    audio: audioIndex(work).length,
  };
});
for (const group of [counts.slice(0, 48), counts]) {
  const keys = ['chapters', 'pages', 'sheets', 'questions', 'audio'] as const;
  console.log(
    group.length,
    'книг',
    Object.fromEntries(keys.map((k) => [k, group.reduce((sum, v) => sum + v[k], 0)])),
  );
}

const inverted = new Map<string, number[]>(),
  matches: { a: Part; b: Part; score: number }[] = [];
for (const [index, a] of parts.entries()) {
  const overlap = new Map<number, number>();
  for (const word of a.words) {
    const ids = inverted.get(word) ?? [];
    for (const j of ids) overlap.set(j, (overlap.get(j) ?? 0) + 1);
    ids.push(index);
    inverted.set(word, ids);
  }
  for (const [j, common] of overlap) {
    const b = parts[j];
    const score = common / (a.words.size + b.words.size - common);
    if (score >= 0.38) matches.push({ a, b, score });
  }
}
const earlier = matches.filter(({ a, b }) => [a, b].some((x) => Number(x.book.slice(1)) <= 48));
const chapter = matches.filter(({ a, b }) => a.kind === 'chapter' || b.kind === 'chapter');
const closest = matches.filter((m) => m.score >= 0.8);
const keys = new Set(closest.flatMap(({ a, b }) => [a.key, b.key]));
console.log('Пары с коэффициентом от 0,38 при участии первых 48 книг', earlier.length);
console.log('Пары с текстом главы от 0,38', chapter.length);
console.log('От 0,80 во всей библиотеке', closest.length, 'пар,', keys.size, 'разных заданий');
const missing = [...keys].filter((k) => !secondPasses[k]);
console.log('Без дополнительного опыта', missing);
if (process.argv.includes('--list')) {
  for (const { a, b, score } of [...earlier, ...chapter, ...closest])
    console.log(a.key, b.key, score.toFixed(4));
}
if (process.argv.includes('--zip')) {
  const clips = new Map<string, Uint8Array>();
  const target = parts.filter((row) => keys.has(row.key));
  for (const book of new Set(target.map((r) => r.book))) {
    const names = new Set(target.filter((r) => r.book === book).flatMap((r) => r.clips));
    const data = unzipSync(readFileSync('private/audio/' + book + '.zip'), {
      filter: (x) => names.has(x.name),
    });
    for (const name of names) {
      assert(data[name], book + ' ' + name);
      clips.set(book + '/' + name, data[name]);
    }
  }
  const same = closest.filter(
    ({ a, b }) =>
      a.clips.length &&
      a.clips.length === b.clips.length &&
      a.clips.every(
        (name, i) =>
          Buffer.compare(clips.get(a.book + '/' + name)!, clips.get(b.book + '/' + b.clips[i])!) === 0,
      ),
  );
  console.log(
    'Сверено файлов WAV',
    clips.size,
    'Пар с одинаковым звуком',
    same.map((m) => [m.a.key, m.b.key]),
  );
}
if (missing.length || earlier.length || chapter.length) process.exitCode = 1;
