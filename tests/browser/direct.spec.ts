import { expect, test } from '@playwright/test';
import { editions, sku } from '../../src/data/catalog';
import { bookPath, readPath } from '../../src/data/presentation';
import { earPacket } from '../../src/data/ear-packet';
import { monthFile } from '../../src/data/month-book';
import { lessons } from '../../src/data/lessons';
import { packs, packPath, packFlow } from '../../src/data/packs';
import { academySets, setLink } from '../../src/data/academy-sets';

test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

test('Без JavaScript · 100 книг и 14 тетрадей со ссылками на чтение и полный PDF', async ({
  page,
  context,
}) => {
  test.setTimeout(200_000);
  const items = [
    ...editions.map((book) => ({
      id: sku(book),
      title: book.title,
      path: bookPath(book),
      read: readPath(book),
    })),
    ...packs.map((pack) => ({
      id: pack.id,
      title: pack.title,
      path: packPath(pack),
      read: pack.items[0].href + '?via=' + packFlow(pack),
    })),
  ];
  expect(items).toHaveLength(114);
  const unexpected: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (!['http:', 'https:'].includes(url.protocol)) return;
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.pathname.startsWith('/api/'))
      unexpected.push(url.href);
  });
  for (const item of items) {
    const { id, path, read, title } = item;
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    expect(response?.request().redirectedFrom(), path).toBeNull();
    await expect(page.locator('main h1'), path).toHaveText(title);
    await expect(page.locator('main a[href="' + read + '"]:visible').first(), path).toBeVisible();
    const pdf = page.locator('main a[data-pdf]').first();
    await expect(pdf, path).toBeVisible();
    await expect(pdf, path).toHaveAttribute('href', '/api/editions/' + id + '/file');
    await expect(pdf, path).toHaveAttribute('download', /.*/);
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 865 });
      // With JavaScript disabled Firefox can load all fonts while promises in the page stay pending.
      await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loaded');
      const failures = await page.evaluate(() => {
        const right = document.documentElement.clientWidth;
        const failures = document.documentElement.scrollWidth > right + 1 ? ['документ'] : [];
        for (const el of document.querySelectorAll<HTMLElement>(
          'main :is(h1,h2,.lead,a[data-pdf],a[data-continue])',
        )) {
          const rect = el.getBoundingClientRect();
          if (!rect.width) continue;
          if (
            rect.left < -1 ||
            rect.right > right + 1 ||
            (el.clientWidth && el.scrollWidth > el.clientWidth + 2)
          )
            failures.push(el.tagName + ' ' + el.className);
        }
        return failures;
      });
      expect(failures, path + ' ' + width).toEqual([]);
    }
  }
  expect(unexpected).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});

test('Без JavaScript · у каждой читалки доступен полный PDF, 100 уроков из тетрадей и ответы на странице', async ({
  page,
  context,
}) => {
  test.setTimeout(210_000);
  for (const b of editions) {
    const res = await page.goto(readPath(b));
    expect(res?.status(), b.id).toBe(200);
    await expect(page.locator('article h1')).toHaveText(b.title);
    await expect(
      page.locator('article a[download][href="/api/editions/' + sku(b) + '/file"]').first(),
    ).toBeVisible();
  }
  expect(lessons.length).toBe(100);
  for (const lesson of lessons) {
    const res = await page.goto(lesson.href);
    expect(res?.status(), lesson.href).toBe(200);
    const article = page.locator('article[data-study="' + lesson.id + '"]');
    await expect(article.locator('h1')).toHaveText(lesson.title);
    await article.locator('.quiz summary').click();
    const answer = article.locator('.quiz details p');
    await expect(answer).toBeVisible();
    await expect(answer).toHaveText(lesson.answer);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      lesson.href,
    ).toBeLessThanOrEqual(1);
  }
  expect(await context.cookies()).toEqual([]);
});

test('Без JavaScript · оглавления всех программ и файлы для занятий', async ({ page }) => {
  for (const plan of academySets) {
    const res = await page.goto(setLink(plan.id));
    expect(res?.status(), plan.id).toBe(200);
    await expect(page.locator('main h1')).toHaveText(plan.title);
    const stages = page.locator('#program details');
    await stages.last().locator('summary').click();
    await expect(stages.last().locator('a[href^="/read/"]')).toBeVisible();
    await expect(stages.last().locator('.pr-pass')).toBeVisible();
    await expect(page.locator('[data-toggle-stage]:visible')).toHaveCount(0);
    await expect(page.locator('[data-title-ref] a[download]:visible')).toHaveCount(plan.parts.length);
  }
  await page.goto('/downloads/');
  const files = page.locator('main a[download]:visible');
  for (const [href, action] of [
    [monthFile, 'Скачать тетрадь первого месяца'],
    [earPacket.file, 'Скачать проверку на слух с записями'],
  ]) {
    const link = page.locator('main a[download][href="' + href + '"]');
    await expect(link).toBeVisible();
    await expect(link).toHaveAccessibleName((await link.innerText()).trim() + ' · ' + action);
  }
  const choices = page.locator('#files li');
  await expect(choices).toHaveCount(5);
  for (const row of await choices.all()) {
    const button = row.getByRole('link');
    const title = await row.locator('h3').innerText();
    await expect(button).toHaveAccessibleName('Скачать «' + title + '» · ' + (await button.innerText()).trim());
  }
  const hrefs = await files.evaluateAll((nodes) => nodes.map((a) => a.getAttribute('href')).sort());
  expect(hrefs).toEqual([
    ...['books.zip', 'complete.zip', 'notebooks.zip', 'practice.pdf', 'studies.zip', 'workbooks.zip'].map(
      (name) => '/api/downloads/' + name,
    ),
    monthFile,
    earPacket.file,
  ]);
});
