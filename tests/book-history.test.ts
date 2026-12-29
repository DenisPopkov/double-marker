import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { editions, sku } from '../src/data/catalog';
import { history, sources, calendar } from '../server/school/history';
import { simplify } from '../src/school/bookHistory';
import { secondPasses } from '../server/press/second-pass';
it('В журнале есть актуальное издание, конкретные правки и источник для каждой книги', () => {
  expect(history.map((x) => x.id)).toEqual(
    editions.map(sku).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))),
  );
  expect(history.filter((r) => r.date === '2026-12-28')).toHaveLength(88);
  expect(history.flatMap((r) => r.updates)).toHaveLength(288);
  expect([1, 2, 3].map((v) => history.filter((r) => r.version === v).length)).toEqual([32, 54, 14]);
  for (const r of history) {
    expect(r.updates.length).toBeGreaterThanOrEqual(2);
    expect(r.report).toContain(r.sha);
    expect(r.commit).toContain(r.sha);
    expect(calendar(r.date)).toMatch(/^(28|29) декабря 2026$/);
    const file = r.report.split('/docs/')[1];
    const doc = readFileSync('docs/' + file, 'utf8');
    expect(doc).toContain(r.code);
    for (const item of r.updates) {
      expect(item.from).toBeGreaterThan(0);
      expect(item.last).toBeGreaterThanOrEqual(item.from);
      expect(item.last).toBeLessThanOrEqual(r.chapters);
      expect(item.link).toBe(r.read + '?chapter=' + item.from);
      expect(item.text.length).toBeGreaterThan(30);
    }
  }
  for (const url of sources)
    expect(url).toMatch(
      /^https:\/\/github\.com\/DenisPopkov\/double-marker\/(?:blob\/[0-9a-f]{40}\/docs\/academy\/[a-z-]+\.md|commit\/[0-9a-f]{40})$/,
    );
});
it('Веб-дополнения и PDF для левшей появляются только у нужных книг', () => {
  expect(history.filter((v) => v.left)).toHaveLength(56);
  expect(history.flatMap((v) => v.sounds)).toHaveLength(1101);
  const more = history.flatMap((v) => v.extra);
  expect(more.map((x) => x.code).sort()).toEqual(Object.keys(secondPasses).sort());
  expect(new Set(more.map((v) => v.link)).size).toBe(117);
  expect(history.find((r) => r.id === 'p100')?.appendix).toMatch(/review-directory\.md$/);
});
it('Поиск понимает русскую букву в коде, ё и знаки альтерации', () => {
  expect(simplify('  Р07   ДВОЙНОЙ  СЧЁТ ')).toBe('p07 двойной счет');
  expect(simplify('F♯  B♭')).toBe('f# bb');
});
