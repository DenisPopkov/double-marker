import { describe, it, expect } from 'vitest';
import {
  inks,
  paint,
  inkOf,
  preferences,
  initial,
  preferencesKey,
  type RangeMark,
} from '../src/school/reader/ink';
import { validItem } from '../src/school/sync-schema';
import { backup, unpack } from '../src/school/sync-data';
import { filterPages, report, excerpts, type Annotated } from '../src/school/reader/archive';
import type { Chapter } from '../src/academy/model';
import { entries } from '../src/school/reader/edition-index';

const key = 'dm.note.v1.p04.1';
const entry: Annotated = {
  key,
  book: entries.find((b) => b.id === 'p04')!,
  href: '/read/intervaly/?chapter=1',
  index: 1,
  title: 'Задача',
  note: {
    body: 'Сначала медленно',
    saved: false,
    pass: false,
    homework: false,
    checked: [],
    updated: '2026-12-29',
    highlights: { intro: [[0, 4]], 's1-ask': [[0, 4, 'green']] },
  },
};
describe('Маркер и записи', () => {
  it('поддерживает старые жёлтые метки, частичное стирание и объединение одного цвета', () => {
    const prev: RangeMark[] = [
      [2, 17],
      [25, 30, 'rose'],
    ];
    expect(inkOf(prev[0])).toBe('yellow');
    const split = paint(prev, [5, 10], 'blue')!;
    expect(split).toEqual([
      [2, 5],
      [5, 10, 'blue'],
      [10, 17],
      [25, 30, 'rose'],
    ]);
    expect(paint(split, [4, 11], 'yellow')).toEqual(prev);
    expect(paint(split, [4, 26], null)).toEqual([
      [2, 4],
      [26, 30, 'rose'],
    ]);
    expect(prev).toEqual([
      [2, 17],
      [25, 30, 'rose'],
    ]);
    expect(
      paint(
        Array.from({ length: 50 }, (_, i) => [i * 5, i * 5 + 4]),
        [1, 2],
        'rose',
      ),
    ).toBeUndefined();
  });
  it('пометки сохраняются при переносе без личного текста', () => {
    const pref = { ...initial, theme: 'dark', size: 155, ink: 'green' };
    const snapshot = backup({ [key]: entry.note, [preferencesKey]: pref }, false);
    expect(snapshot).not.toContain(entry.note.body);
    const packed = unpack(snapshot, false);
    expect(packed.items[key]).toMatchObject({ highlights: entry.note.highlights });
    expect(packed.items[preferencesKey]).toEqual(pref);
    expect(unpack(backup({ [key]: entry.note }, true), true).items[key]).toEqual(entry.note);
    for (const invalid of [
      { intro: [[0, 7, 'white']] },
      { 's-7-ask': [[0, 4]] },
      { topic: [[0, 3]] },
      {
        action: [
          [1, 7],
          [6, 8, 'green'],
        ],
      },
    ])
      expect(validItem(key, { ...entry.note, highlights: invalid })).toBeFalsy();
    expect(preferences({ theme: '__proto__', leading: 0, ink: null, size: 4000 })).toEqual(initial);
  });
  it('доступ к точному месту на листе практики и поиск с учётом цвета', () => {
    const chapter = {
      unit: { prose: ['Соль на шестой струне', 'Пение'], sheets: [{ ask: 'Спой фразу' }] },
    } as unknown as Chapter;
    const extracts = excerpts(entry, chapter);
    expect(extracts.map((x) => x.text)).toEqual(['Соль', 'Спой']);
    const query = { book: 'p04', q: 'спой   медленно', filter: 'green', sort: 'book' } as const;
    const all = [{ ...entry, extracts }];
    const selected = filterPages(all, query);
    expect(selected).toHaveLength(1);
    const file = report(selected, 'https://example.org');
    expect(file).toContain('https://example.org/read/intervaly/?chapter=1&sheet=1#ink-s1-ask-0');
    expect(file).toContain(inks.green);
    expect(file).not.toContain('Соль');
    expect(filterPages(all, { ...query, filter: 'yellow' })).toHaveLength(0);
  });
});
