import { test, expect } from '@playwright/test';
import { download } from './download';
import { packs, levelPacks, topicPacks } from '../../src/data/packs';
import { lessons } from '../../src/data/lessons';
import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';

// Count the page dictionaries in our generated PDFs, independently of any
// page totals advertised on the site or supplied to the ZIP generator.
function pageCount(bytes: Uint8Array) {
  const pdf = Buffer.from(bytes).toString('latin1');
  expect(pdf.slice(0, 5)).toBe('%PDF-');
  expect(pdf.trimEnd().slice(-5)).toBe('%%EOF');
  return pdf.match(/\/Type\s*\/Page\b/g)?.length ?? 0;
}

test('Тетради — 10 тем, 4 уровня, история переходов и восстановление вкладки', async ({ page }) => {
  await page.goto('/packs/');
  const visible = page.locator('[data-list]:visible article');
  const levels = page.locator('[data-shelf=levels]');
  await expect(visible).toHaveCount(10);
  await expect(visible.locator('h2')).toHaveText(topicPacks.map((p) => p.title));
  await levels.click();
  await expect(page).toHaveURL(/\/packs\/\?view=levels$/);
  await expect(levels).toHaveAttribute('aria-current', 'true');
  await expect(visible).toHaveCount(4);
  await expect(visible.locator('h2')).toHaveText(levelPacks.map((p) => p.title));
  await page.goBack();
  await expect(visible).toHaveCount(10);
  await page.goForward();
  await page.reload();
  await expect(visible).toHaveCount(4);
  await visible.first().locator('a').first().click();
  await expect(page).toHaveURL(/\/packs\/level-0\/$/);
  await page.locator('main .back').click();
  await expect(levels).toHaveAttribute('aria-current', 'true');
});

test('14 тетрадей · порядок уроков и полные PDF', async ({ page }) => {
  test.setTimeout(120_000);
  expect(packs).toHaveLength(14);
  const all = { topic: new Set<string>(), level: new Set<string>() };
  for (const pack of packs) {
    await test.step(pack.number + ' ' + pack.title, async () => {
      await page.goto('/packs/' + pack.id + '/');
      await expect(page.locator('main h1')).toHaveText(pack.title);
      const expected = lessons.filter((l) =>
        pack.kind === 'topic' ? l.topic.id === pack.id : l.level === pack.level,
      );
      const via = pack.kind === 'topic' ? 'pack-' + pack.id : pack.id;
      const links = await page
        .locator('#contents [data-entry] a')
        .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')));
      expect(links).toEqual(expected.map((l) => l.href + '?via=' + via));
      await expect(page.locator('[data-entry] strong')).toHaveText(expected.map((l) => l.title));
      for (const lesson of expected) {
        expect(all[pack.kind].has(lesson.id), lesson.id).toBe(false);
        all[pack.kind].add(lesson.id);
      }
      const pdf = page.locator('main a[data-pdf]').first();
      await expect(pdf).toHaveAttribute('href', '/api/editions/' + pack.id + '/file');
      const bytes = await download(pdf, 'pdf');
      const pages = 1 + Math.ceil(expected.length / 21) + 3 * expected.length;
      expect(pageCount(bytes)).toBe(pages);
      expect(bytes.equals(await readFile('private/workbooks/' + pack.id + '.pdf'))).toBe(true);
      await expect(page.locator('#preview a[download]')).toHaveAttribute(
        'href',
        '/api/editions/' + pack.id + '/file',
      );
    });
  }
  expect(all.topic.size).toBe(100);
  expect(all.level.size).toBe(100);
});

test('Переходы внутри тетради по уровню пересекают границу тем, сохраняя прогресс', async ({ page }) => {
  const advanced = lessons.filter((l) => l.level === 3);
  const edge = advanced.findIndex((l, i) => i > 0 && advanced[i - 1].topic.id !== l.topic.id);
  expect(edge).toBeGreaterThan(0);
  await page.goto('/packs/level-3/');
  await page.locator('[data-play]').click();
  await expect(page.locator('[data-origin]')).toHaveAttribute('href', '/packs/level-3/');
  await expect(page.locator('[data-prev-lesson]')).toHaveAttribute('href', '/packs/level-3/');
  await page.locator('[data-mark]').click();
  await page.locator('[data-origin]').click();
  await expect(page.locator('[data-syllabus] progress')).toHaveJSProperty('value', 1);
  await expect(page.locator('[data-play]')).toContainText('Продолжить');
  await page.locator('[data-play]').click();
  await expect(page.locator('[data-study]')).toHaveAttribute('data-study', advanced[1].id);
  await page.locator('[data-origin]').click();
  await page
    .locator('[data-entry] a')
    .nth(edge - 1)
    .click();
  await page.locator('[data-next-lesson]').click();
  await expect(page).toHaveURL(advanced[edge].href + '?via=level-3');
  await expect(page.locator('[data-toc][aria-current=page]')).toHaveAttribute('data-toc', advanced[edge].id);
  await page.locator('[data-prev-lesson]').click();
  await expect(page).toHaveURL(advanced[edge - 1].href + '?via=level-3');
  await page.locator('[data-origin]').click();
  await page.locator('[data-entry] a').last().click();
  await expect(page.locator('[data-study]')).toHaveAttribute('data-study', advanced.at(-1)!.id);
  await expect(page.locator('[data-next-lesson]')).toHaveAttribute('href', '/packs/level-3/');
  await page.locator('[data-next-lesson]').click();
  await expect(page).toHaveURL(/\/packs\/level-3\/$/);
  await page.goto('/packs/cables/');
  await page.locator('[data-play]').click();
  await expect(page.locator('[data-origin]')).toHaveAttribute('href', '/packs/cables/');
  await page.locator('[data-next-lesson]').click();
  await expect(page).toHaveURL(/\/lessons\/cables-02\/\?via=pack-cables$/);
});

test('Архив 14 тетрадей · по 100 разных занятий в каждом варианте оглавления, все 600 ссылок ведут к нужным страницам', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/downloads/');
  const archive = unzipSync(
    await download(page.locator('main a[href="/api/downloads/workbooks.zip"]').first(), 'zip'),
  );
  const entries = Object.keys(archive);
  expect(entries).toHaveLength(15);
  const html = Buffer.from(archive['index.html']).toString('utf-8');
  // Parse in an inert document. Scripts in an offline index never run here.
  const cards = await page.evaluate((markup) => {
    const doc = new DOMParser().parseFromString(markup, 'text/html');
    return [...doc.querySelectorAll<HTMLElement>('article[data-number]')].map((card) => ({
      group: card.dataset.kind,
      title: card.querySelector('h2')?.textContent,
      file: card.querySelector('a.pdf')?.getAttribute('href'),
      rows: [...card.querySelectorAll<HTMLElement>('li[data-id]')].map((row) => ({
        id: row.dataset.id,
        title: row.querySelector('h3')?.textContent,
        links: [...row.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
      })),
    }));
  }, html);
  expect(cards).toHaveLength(packs.length);
  const required = lessons.map((l) => l.id).sort();
  for (const group of ['topic', 'level'])
    expect(
      cards
        .filter((c) => c.group === group)
        .flatMap((c) => c.rows.map((r) => r.id))
        .sort(),
    ).toEqual(required);
  for (const [i, pack] of packs.entries()) {
    const card = cards[i];
    expect(card.title).toBe(pack.title);
    expect(card.file).toMatch(/^workbooks\/[TU]\d{2}-[a-z0-9-]+\.pdf$/);
    const pdf = archive[card.file!];
    expect(pdf, pack.id).toBeDefined();
    expect(Buffer.from(pdf).equals(await readFile('private/workbooks/' + pack.id + '.pdf'))).toBe(true);
    const offset = 2 + Math.ceil(pack.items.length / 21);
    expect(pageCount(pdf)).toBe(offset - 1 + 3 * pack.items.length);
    expect(card.rows).toEqual(
      pack.items.map((lesson, j) => ({
        id: lesson.id,
        title: lesson.title,
        links: [0, 1, 2].map((k) => card.file + '#page=' + (offset + j * 3 + k)),
      })),
    );
  }
});
