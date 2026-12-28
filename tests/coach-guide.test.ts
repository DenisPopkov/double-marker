import { expect, it } from 'vitest';
import { strict as assert } from 'node:assert';
import { works } from '../server/press';
import { paginate } from '../server/press/pagination';
import { answer } from '../server/school/coach';
import plain from '../server/school/plain.json' with { type: 'json' };
import { doctorCases } from '../server/school/doctor-data';
import { issueReading, monthReading, chapterRef, lessonChapter } from '../server/school/coach-reading';
import { month } from '../server/school/month';
import { prompts } from '../src/school/coach/types';
import { allLessons } from '../src/data/studies';
import { parts, normalizeRecall, scramble, earRound } from '../src/school/coach/drills';
import { note } from '../src/academy/model';
it('Объяснения и упражнения согласованы с каждой главой и страницей', () => {
  const seen = new Set<string>();
  const positions = [new Set<number>(), new Set<number>(), new Set<number>()];
  for (const w of works) {
    const book = w.id.toLowerCase(),
      pages = paginate(w);
    const summaries = plain[book as keyof typeof plain];
    assert(summaries, w.id);
    expect(Object.keys(summaries), w.id).toEqual(w.units.map((u) => u.title));
    for (const [i, u] of w.units.entries()) {
      const chapter = i + 1;
      const id = w.id + ' ' + chapter;
      const { card } = answer('Объясни проще', { book, chapter });
      const g = card?.guide;
      assert(g, id);
      assert(g.name === u.title && g.book === book && g.chapter === chapter, id);
      assert(g.page === pages.findIndex((p) => p.kind === 'lesson' && p.index === i) + 1, id);
      assert(g.paper.endsWith('?view=print&paper=' + g.page) && g.href === card.href, id);
      assert(g.detail === u.prose[1] && g.example === u.example && g.pitches.length > 0, id);
      assert(!/correct|walkthrough|"tasks"|"choices"/.test(JSON.stringify(g)), id);
      const text = parts(g.marked);
      assert(/^[^\[\]]*\[[^\[\]]{1,64}\][^\[\]]*[.!?]$/.test(g.marked), id);
      assert(
        text.plain.length >= 45 &&
          text.plain.length < 365 &&
          !seen.has(text.plain) &&
          !u.prose.includes(text.plain),
        id,
      );
      assert(normalizeRecall(text.word).length > 0 && text.word === text.word.trim(), id);
      seen.add(text.plain);
      const mix = scramble(g.marked, 1);
      assert(mix.target.join(' ') === mix.sentence && mix.pool.some((e, k) => e.label !== mix.target[k]), id);
      assert(
        mix.pool.every((e) => e.label === mix.target[e.id]),
        id,
      );
      for (let level = 0; level < 3; level++) {
        for (let r = 0; r < 12; r++) {
          const challenge = earRound(g, level, r);
          const { choices, points } = challenge;
          assert(g.pitches.includes(points[0]) && points.every((n) => n >= 24 && n <= 97), id);
          assert(new Set(choices).size === choices.length && choices.includes(challenge.answer), id);
          const diff: number = points[1] - points[0];
          assert(
            challenge.answer ===
              (level === 0
                ? diff === 0
                  ? 'Та же высота'
                  : diff > 0
                    ? 'Выше'
                    : 'Ниже'
                : level === 1
                  ? String(Math.abs(diff))
                  : note(points[1])),
            id,
          );
          positions[level].add(choices.indexOf(challenge.answer));
        }
      }
    }
  }
  expect(positions.map((s) => s.size)).toEqual([3, 3, 4]);
  expect(seen.size).toBe(1858);
}, 30000);
it('У каждого урока, дня и случая есть адрес печатной главы', () => {
  expect(allLessons).toHaveLength(500);
  expect(monthReading).toHaveLength(month.length);
  expect(Object.keys(issueReading).sort()).toEqual(doctorCases.map((c) => c.id).sort());
  for (const value of [...monthReading, ...Object.values(issueReading)]) {
    expect(answer('Объясни простыми словами', chapterRef(value)).card?.guide?.page, value).toBeGreaterThan(0);
  }
  for (const l of allLessons) {
    const scope = lessonChapter(l.id);
    assert(scope, l.id);
    expect(answer('Дай ещё упражнение', scope).card?.guide?.page, l.id).toBeGreaterThan(0);
  }
  for (const q of prompts) expect(answer(q).card?.guide?.page, q).toBeGreaterThan(0);
  expect(answer('Педаль молчит').card?.guide?.book).toBe('p85');
  expect(answer('Путаю цифры в табах').card?.guide?.page).toBeGreaterThan(0);
  expect(answer('Что такое звук?').card?.guide).toMatchObject({ book: 'p49', chapter: 2 });
  expect(answer('Р42, глава 3').card?.guide).toMatchObject({ book: 'p42', chapter: 3 });
  expect(answer('объясни проще P100 главу 33').card?.guide).toMatchObject({ book: 'p100', chapter: 33 });
  expect(answer('Р100 с. 196').card?.paper).toContain('paper=196');
  expect(answer('P01 глава 9').card).toBeUndefined();
  expect(answer('Как сварить суп?', { book: 'p02', chapter: 1 })).toEqual({ also: [] });
});
it('Повтор по памяти учитывает буквы, знаки альтерации и числа', () => {
  for (const [a, b] of [
    ['Ёлка!', 'елка'],
    [' «четыре» ', '4'],
    ['ФА–ДИЕЗ', 'фа-диез'],
    ['A♯', 'a#'],
    ['B♭', 'bb'],
    ['0,8', '0.8'],
  ])
    expect(normalizeRecall(a)).toBe(normalizeRecall(b));
  expect(normalizeRecall('A♯')).not.toBe(normalizeRecall('A'));
});
