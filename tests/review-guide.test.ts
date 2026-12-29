import { expect, it } from 'vitest';
import { sizes, labels } from '../scripts/review/labels';
import { destinations, worksheetShots } from '../scripts/review/targets';
import { gallery } from '../scripts/review/gallery';
import { onlineIndex, schoolUrl } from '../scripts/review/online';
import { safari } from '../scripts/review/safari';
import { csv } from '../scripts/review/csv';
import { editions } from '../src/data/catalog';
import { packs } from '../src/data/packs';
import { allLessons, videoLessons } from '../src/data/studies';
import { academySets } from '../src/data/academy-sets';

function frames(n = 0) {
  const images = new Map<string, { width: number; height: number }>();
  for (const [width, height] of sizes)
    for (const key in labels) images.set('after/' + width + '/' + key + '.webp', { width, height });
  for (const [, key] of safari.slice(0, n))
    images.set('safari/1170-' + key + '.webp', { width: 1170, height: 2532 });
  return images;
}

it('Локальный обзор не зависит от симулятора и показывает только доступные кадры', () => {
  for (const n of [0, 1, safari.length]) {
    const files = frames(n);
    const html = gallery(files);
    expect(html.includes('id="safari"')).toBe(n > 0);
    expect(html.includes('href="#safari"')).toBe(n > 0);
    expect(html).not.toMatch(/(?:href|src)="https?:/);
    const urls = Array.from(html.matchAll(/href="([^"]+\.webp)"/g), (m) => m[1]);
    expect(urls).toHaveLength(files.size);
    expect(new Set(urls)).toEqual(new Set(files.keys()));
    for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) expect(html).toContain('id="' + id + '"');
  }
});

it('Обзор для скачивания показывает фотографии с диска и даёт прямые ссылки на занятия', () => {
  const html = gallery(frames(), true);
  expect(html).toContain('500 уроков');
  expect(html).toContain(packs.length + ' тетрадей по темам и уровням');
  expect(html).not.toMatch(/src="https?:|localhost|#safari|127\.0\.0\.1/);
  expect(html.match(/class="live"/g)).toHaveLength(Object.keys(labels).length * sizes.length);
  for (const path of ['catalog.csv', 'programs.csv', 'lessons.csv', 'review.html', 'videos.html'])
    expect(html).toContain('href="' + path + '"');
});

it('Каждый кадр ведёт к занятию и к тому же виду на двух других экранах', () => {
  const html = gallery(frames(), true);
  const ids = Object.keys(labels);
  expect(Object.keys(destinations).sort()).toEqual(ids.sort());
  const cards = Array.from(
    html.matchAll(/<article class="frame" id="shot-(\d+)-(\w+)">([\s\S]+?)<\/article>/g),
  );
  expect(cards).toHaveLength(ids.length * sizes.length);
  expect(new Set(cards.map(([, w, id]) => w + '-' + id)).size).toBe(cards.length);
  for (const [, width, id, card] of cards) {
    expect(card).toContain('href="after/' + width + '/' + id + '.webp"');
    expect(card).toContain('href="' + schoolUrl(destinations[id]).replaceAll('&', '&amp;') + '"');
    expect(card).toContain('<span aria-current="true">' + width + '</span>');
    for (const [w] of sizes)
      if (String(w) !== width) expect(card).toContain('href="#shot-' + w + '-' + id + '"');
  }
  expect(destinations.atlasCard).toContain('chapter=14&sheet=2');
  expect(destinations.firstClass).toContain('#workshop');
  expect(Object.keys(worksheetShots)).toHaveLength(13);
});

it('Каждому уроку, курсу и изданию соответствует строка с опубликованными адресами', () => {
  const tables = onlineIndex();
  const books = tables['catalog.csv'],
    lessons = tables['lessons.csv'],
    plans = tables['programs.csv'];
  for (const [table, n] of [
    [books, editions.length + packs.length],
    [lessons, allLessons.length],
    [plans, academySets.length],
  ] as const) {
    expect(table.startsWith('\uFEFF')).toBe(true);
    expect(table.trim().split('\r\n')).toHaveLength(n + 1);
    expect(table).not.toMatch(/localhost|127\.0\.0\.1|\/file"|undefined|\/private\//);
  }
  expect(books.match(/\/book\.pdf"/g)).toHaveLength(editions.length + packs.length);
  expect(books.match(/-audio\.zip"/g)).toHaveLength(editions.length);
  expect(books.match(/\.mp3"/g)).toHaveLength(editions.length);
  expect(lessons.match(/\/api\/studies\/\d+\.mp4"/g)).toHaveLength(videoLessons.length);
  for (const l of allLessons) expect(lessons).toContain(schoolUrl(l.href));
  expect(plans.match(/\/en\/programs\//g)).toHaveLength(academySets.length);
  expect(plans.match(/"[a-f0-9]{64}"/g)).toHaveLength(academySets.length);
  expect(plans.match(/\/courses-30-v2\//g)).toHaveLength(academySets.length - 4);
  expect(plans.match(/\/workbooks-3\//g)).toHaveLength(4);
});

it('Таблица экранирует кавычки, отклоняет формулы и строки разной ширины', () => {
  expect(csv([['Первая "фраза"; две\nстроки']])).toBe('\uFEFF"Первая ""фраза""; две строки"\r\n');
  for (const bad of [' =1', '@пример', '+5', '-28']) expect(() => csv([[bad]])).toThrow();
  expect(() => csv([['а'], ['б', 'в']])).toThrow();
  expect(() => schoolUrl('//example.invalid')).toThrow();
});
