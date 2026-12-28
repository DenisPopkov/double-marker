import { readFile } from 'node:fs/promises';
import { download } from './download';
import { expect, test } from '@playwright/test';

test('После обновления · прежняя ссылка, отметки и замена устаревшей офлайн-страницы', async ({
  page,
  context,
  baseURL,
}) => {
  const calls: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (
      /^\/api\/(?:access|cart|checkout|orders|purchases|library|quote|events|school\/sync)(?:\/|$)/.test(
        url.pathname,
      )
    )
      calls.push(url.pathname);
  });
  await context.addCookies(
    ['dm_session', 'dm_cart'].map((name) => ({
      name,
      value: 'old-test-value',
      url: new URL('/', baseURL!).href,
      httpOnly: true,
    })),
  );
  await page.goto('/');
  await page.evaluate(async () => {
    localStorage.setItem('dm.shelf.v1', JSON.stringify(['p48', 'hands']));
    const old = await caches.open('dm-public-offline-previous');
    await old.put('/school/offline/', new Response('Устаревшая страница'));
    await caches.open('other-cache');
  });
  await page.goto('/shop/starter-set/?from=old');
  await expect(page).toHaveURL('/programs/first-set/');
  await page.goto('/library/#saved');
  await expect(page.locator('[data-local-id]:visible')).toHaveCount(2);
  const book = page.locator('[data-local-id=p48]');
  const pdf = book.getByRole('link', { name: /PDF/ });
  await expect(pdf).toHaveAttribute('href', '/api/editions/p48/file');
  const bytes = await download(pdf, 'pdf');
  expect(bytes.equals(await readFile('private/editions/p48.pdf'))).toBe(true);
  await book.locator('[data-continue]').click();
  await expect(page.locator('.ac-lesson')).toBeVisible();
  await page.goto('/school/offline/');
  await page.getByRole('button', { name: 'Подготовить приложение' }).click();
  await expect(page.locator('.of-banner')).toContainText('Приложение готово', { timeout: 20000 });
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const local = names.filter((n) => n.startsWith('dm-public-offline-'));
    const home = await (await caches.open(local[0])).match('/school/offline/');
    return { local, other: names.includes('other-cache'), html: await home?.text() };
  });
  expect(cached.local).toHaveLength(1);
  expect(cached.local).not.toContain('dm-public-offline-previous');
  expect(cached.other).toBe(true);
  expect(cached.html).toContain('Занятия без интернета');
  expect(cached.html).not.toContain('Устаревшая страница');
  await page.goto('/library/#saved');
  await expect(page.locator('[data-local-id=p48]')).toBeVisible();
  await expect(page.locator('[data-local-id=hands]')).toBeVisible();
  expect(calls).toEqual([]);
});
