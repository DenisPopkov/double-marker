import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';

async function fits(page: Page) {
  const dialog = page.locator('.er-dialog[open]');
  await expect(dialog).toBeVisible();
  for (const width of [320, 375, 768, 1340]) {
    await page.setViewportSize({ width, height: 737 });
    expect(
      await dialog.evaluate((d) =>
        Math.max(document.documentElement.scrollWidth - innerWidth, d.scrollWidth - d.clientWidth),
      ),
    ).toBeLessThanOrEqual(2);
  }
  const issues = (
    await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag21a'])
      .include('.er-dialog')
      .analyze()
  ).violations;
  expect(issues.map((v) => [v.id, v.nodes.map((n) => n.target).slice(0, 2)])).toEqual([]);
}
test('Обращение не уходит до решения читателя. Черновик, TXT и точная ссылка работают в двух темах', async ({
  page,
}) => {
  const network: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET' || new URL(r.url()).hostname === 'github.com') network.push(r.url());
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      'dm.note.v1.p04.1',
      JSON.stringify({ updated: '2026-12-25', body: 'Личная заметка', highlights: { intro: [[6, 15]] } }),
    ),
  );
  await page.goto('/read/intervaly/?chapter=1');
  const opener = page.locator('.ac-files .er-open');
  await opener.click();
  const d = page.locator('.er-dialog[open]');
  await fits(page);
  const next = d.locator('button[type=submit]');
  await expect(next).toBeDisabled();
  await expect(d.locator('a')).toHaveCount(0);
  await d.getByLabel('Что проверить?').fill('Проверьте обозначение у первой ноты.');
  await d.getByLabel('Аудиопример').selectOption({ index: 1 });
  await d.getByLabel('Как исправить', { exact: false }).fill('Уточнить, какая струна должна звучать.');
  await next.click();
  await d.locator('a.btn').hover();
  await fits(page);
  const url = new URL((await d.locator('a.btn').getAttribute('href'))!);
  expect(url.origin + url.pathname).toBe('https://github.com/DenisPopkov/double-marker/issues/new');
  expect(url.searchParams.get('body')).toContain('Аудиопример 01-A01');
  expect(url.searchParams.get('body')).toContain('Глава 1');
  expect(url.searchParams.get('body')).not.toContain('Личная заметка');
  await d.getByRole('button', { name: 'Исправить' }).click();
  await expect(d.getByLabel('Что проверить?')).toHaveValue('Проверьте обозначение у первой ноты.');
  await d.getByLabel('Что проверить?').fill('ё'.repeat(1250));
  await next.click();
  await expect(d.locator('.er-notice')).toBeVisible();
  const download = page.waitForEvent('download');
  await d.getByRole('button', { name: 'Скачать TXT' }).click();
  const file = await download;
  expect(await readFile(await file.path(), 'utf8')).toContain('ё'.repeat(1250));
  await page.keyboard.press('Escape');
  await expect(d).not.toBeVisible();
  expect(network).toEqual([]);
  await page.evaluate(() => {
    localStorage.setItem('dm.access.v1', JSON.stringify({ palette: 'night', size: 'extra', words: true }));
    localStorage.setItem('dm.school.profile.v1', JSON.stringify({ hand: 'left' }));
  });
  await page.reload();
  await opener.click();
  await fits(page);
  await expect(d.getByLabel('Описываю версию для левшей')).toBeChecked();
});
test('Ссылка на цитату из практического листа работает в чистом браузере и не создаёт пометку', async ({
  page,
  browser,
}) => {
  await page.goto('/read/odna-nota/?chapter=2&sheet=1');
  const text = page.locator('[data-passage=s1-intro]');
  await text.scrollIntoViewIfNeeded();
  const quote = await text.evaluate((el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const r = new Range();
    let n = 0;
    for (let node = w.nextNode(); node; node = w.nextNode()) {
      const len = node.textContent?.length || 0;
      if (n === 0) r.setStart(node, 0);
      if (n + len >= 10) {
        r.setEnd(node, 10 - n);
        break;
      }
      n += len;
    }
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(r);
    return r.toString();
  });
  await page.getByRole('button', { name: 'Ошибка во фрагменте' }).click();
  const d = page.locator('.er-dialog[open]');
  await expect(d.locator('blockquote')).toHaveText(quote);
  await d.getByLabel('Включить цитату').uncheck();
  await d.getByLabel('Что проверить?').fill('Проверьте вступление');
  await d.locator('button[type=submit]').click();
  const url = new URL((await d.locator('a.btn').getAttribute('href'))!);
  const body = url.searchParams.get('body')!;
  expect(body).not.toContain('**Фрагмент**');
  const local = body.match(/https:\/\/denispopkov\.github\.io\/double-marker(\/read\/[^)]+)/)![1];
  expect(local).toBe('/read/odna-nota/?chapter=2&sheet=1#excerpt-s1-intro-0-10');
  const context = await browser.newContext();
  try {
    const other = await context.newPage();
    await other.goto(new URL(local, page.url()).href);
    const passage = other.locator('[data-passage=s1-intro].er-target');
    await expect(passage).toBeFocused();
    await expect(passage).toBeInViewport();
    expect(await other.evaluate(() => localStorage.getItem('dm.note.v1.p01.2'))).toBeNull();
  } finally {
    await context.close();
  }
});
test('Номер задания и страница меняются вместе с читателем', async ({ page }) => {
  for (const [url, trigger, pointer] of [
    ['/read/ritm-i-taby/?chapter=2&task=2', '.ac-practice .er-open', 'задание 4'],
    ['/read/odna-nota/?chapter=2&sheet=1', '.ac-sheet-nav .er-open', 'лист 1'],
    ['/read/ritm-i-taby/?chapter=2&practice=1', '.ac-practice .er-open', 'практикум'],
    ['/read/entsiklopediya-gitarista/?view=print&paper=199', '.ac-print nav .er-open', 'страница 199'],
  ]) {
    await page.goto(url);
    await page.locator(trigger).click();
    await expect(page.locator('.er-where')).toContainText(pointer);
    await page.keyboard.press('Escape');
  }
});
