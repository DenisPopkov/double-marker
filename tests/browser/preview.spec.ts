import { test, expect } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { editions, sku } from '../../src/data/catalog';
import { packs, workbookPages } from '../../src/data/packs';
import { bookPath, readPath } from '../../src/data/presentation';
import { stat } from 'node:fs/promises';
import { bookshelf } from '../../src/data/shelf';

test('Один разворот по клавиатуре. Увеличение, задание и полный PDF', async ({ page }) => {
  await page.goto('/packs/sound/');
  const sample = page.locator('#preview');
  await page.locator('main a[href="#preview"]:visible').first().click();
  await expect(page).toHaveURL(/\/packs\/sound\/#preview$/);
  await expect(sample.locator('[data-sheet]:visible')).toHaveCount(2);
  const pages = sample.locator('[data-pager] output');
  await expect(pages).toHaveText('1–2 / 2');
  await expect(sample.locator('[data-pager] [data-forward]')).toBeDisabled();
  await expect(sample.locator('[data-sheet="1"] img')).toHaveAttribute(
    'alt',
    packs.find((p) => p.id === 'sound')!.items[0].title,
  );
  await sample.locator('[data-sheet="0"]').press('Enter');
  const large = sample.getByRole('dialog');
  await expect(large).toBeVisible();
  await expect(large.locator('output')).toHaveText('1 / 2');
  await expect(large.locator('[data-close]')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(large.locator('img')).toHaveAttribute('src', /\/previews\/sound\/2\.webp$/);
  await expect(large.locator('[data-forward]')).toBeDisabled();
  const zoom = large.locator('[data-scale]');
  await zoom.click();
  await expect(zoom).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(large).toHaveCount(0);
  await expect(sample.locator('[data-pager] [data-back]')).toBeDisabled();
  await expect(pages).toHaveText('1–2 / 2');
  const link = sample.locator('a[download]');
  await expect(link).toHaveAttribute('href', '/api/editions/sound/file');
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  const bytes: Buffer[] = [];
  for await (const part of await download.createReadStream()) bytes.push(Buffer.from(part));
  const pdf = await PDFDocument.load(Buffer.concat(bytes));
  expect(pdf.getPageCount()).toBe(workbookPages(packs.find((p) => p.id === 'sound')!));
  await download.delete();
});

test.describe('На телефоне', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  test('По одному листу, доступная навигация, увеличение и переход к оглавлению', async ({ page }) => {
    await page.goto('/packs/level-0/');
    await expect(page.locator('main a[data-pdf]').first()).toHaveAttribute(
      'href',
      '/api/editions/level-0/file',
    );
    await page.locator('main a.art').tap();
    const nav = page.locator('[data-pager]');
    await expect(nav).toBeInViewport();
    await expect(page.locator('[data-sheet]:visible')).toHaveCount(1);
    for (let n = 2; n <= 2; n++) {
      await nav.locator('[data-forward]').tap();
      await expect(nav.locator('output')).toHaveText(n + ' / 2');
    }
    await expect(nav.locator('[data-forward]')).toBeDisabled();
    await nav.locator('[data-expand]').tap();
    const popup = page.locator('dialog[data-zoom]');
    await expect(popup).toBeVisible();
    await popup.locator('[data-back]').tap();
    await popup.locator('[data-close]').tap();
    await expect(nav.locator('output')).toHaveText('1 / 2');
    await page.locator('#contents').evaluate((el) => el.scrollIntoView());
    await expect(page.locator('#contents [data-entry] a').first()).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });
});

test('Узкий экран · название, переход к первому уроку и полное оглавление тетради', async ({ page }) => {
  const item = packs.find((p) => p.id === 'notes')!;
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto('/packs/notes/');
  await expect(page.locator('main h1')).toHaveText(item.title);
  expect(await page.title()).toContain(item.title);
  await expect(page.locator('main [data-entry] a')).toHaveCount(10);
  await expect(page.locator('[data-play]').first()).toHaveAttribute(
    'href',
    /\/lessons\/notes-01\/\?via=pack-notes$/,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.goto('/packs/');
  await expect(page.locator('a[href="/packs/notes/"] h2')).toHaveText(item.title);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Сравнение показывает пересечения без двойного счёта и восстанавливает выбор из ссылки', async ({
  page,
}) => {
  await page.goto('/packs/?left=sound&right=level-0#compare');
  const select = page.locator('#compare select');
  const summary = page.locator('[data-findings]');
  await expect(select.first()).toHaveValue('sound');
  await expect(select.last()).toHaveValue('level-0');
  await expect(summary).toContainText('Общих занятий — 8.');
  await expect(summary).toContainText('44 урока');
  await select.last().selectOption('hands');
  await expect(summary).toContainText('Общих занятий нет.');
  await expect(summary).toContainText('20 уроков');
  await expect(page).toHaveURL(/left=sound&right=hands#compare$/);
  await page.reload();
  await expect(select.last()).toHaveValue('hands');
  await expect(select.first().locator('option')).toHaveCount(packs.length);
  await expect(page.locator('#compare [data-link]').last()).toHaveAttribute('href', '/packs/hands/');
});

test('Каталог · 110 изданий, разворот и прямые ссылки на каждую из 100 полных книг', async ({ page }) => {
  test.setTimeout(140_000);
  await page.goto('/books/');
  await expect(page.locator('#roadmap,[data-plan]')).toHaveCount(0);
  const cards = page.locator('[data-entry-book]');
  await expect(cards).toHaveCount(110);
  const inventory = await cards.evaluateAll((elements) =>
    elements.map((el) => ({
      id: el.getAttribute('data-edition'),
      read: el.querySelector('a[data-continue]')?.getAttribute('href'),
      pdf: el.querySelector('a[download]')?.getAttribute('href'),
    })),
  );
  expect(inventory).toEqual(
    bookshelf.map(({ id, read }) => ({ id, read, pdf: '/api/editions/' + id + '/file' })),
  );
  for (const book of editions) {
    await page.goto(bookPath(book));
    const id = sku(book);
    const url = '/api/editions/' + id + '/file';
    await expect(page.locator('main a[data-pdf]').first()).toHaveAttribute('href', url);
    await expect(page.locator('main a[data-continue="' + id + '"]').first()).toHaveAttribute(
      'href',
      readPath(book),
    );
    await page.locator('[data-browse]').first().click();
    await expect(page.locator('[data-side-sample]')).toBeVisible();
    await expect(page.locator('[data-sheet]')).toHaveCount(2);
    const chapters = page.locator('#contents ol li a');
    await expect(chapters).toHaveText(book.contents);
    const links = await chapters.evaluateAll((items) => items.map((a) => a.getAttribute('href')));
    expect(links, book.title).toEqual(book.contents.map((_, i) => readPath(book) + '?chapter=' + (i + 1)));
    await expect(page.locator('[data-sample-download]')).toHaveAttribute('href', url);
    const path = ['p01', 'p02'].includes(id)
      ? 'public/samples/' + book.id + '.pdf'
      : 'private/editions/' + id + '.pdf';
    expect((await stat(path)).size).toBe(book.facts!.bytes);
  }
});
