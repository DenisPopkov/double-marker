import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { unzipSync } from 'fflate';
import { readFile } from 'node:fs/promises';

const path = '/en/programs/';
async function accessible(page: Page) {
  const audit = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(audit.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])).toEqual([]);
}
async function fits(page: Page) {
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 840 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      .toBe(true);
  }
}
test('English · каталог, фильтры, восстановление из ссылки и сброс', async ({ page }) => {
  await page.goto(path);
  const q = page.locator('.ep-filter [name=q]'),
    matches = page.locator('.ep-tile:visible');
  await expect(matches).toHaveCount(30);
  await expect(q).toBeVisible();
  await fits(page);
  await accessible(page);
  await q.fill('guitar two-chord tune comfortable');
  await expect(matches).toHaveCount(1);
  await page.reload();
  await expect(matches).toHaveCount(1);
  await expect(matches).toHaveAttribute('href', path + 'first-set/');
  await page.locator('[name="level"]').selectOption('Intermediate');
  await expect(page.locator('.ep-none')).toBeVisible();
  await page.locator('.ep-filter button').click();
  await expect(matches).toHaveCount(30);
  await page.locator('[name="topic"]').selectOption('Foundations');
  await expect(page.locator('[data-topic]:not([data-topic="Foundations"]):visible')).toHaveCount(0);
  await expect(page.locator('[data-entry="first-set"]')).toBeVisible();
});
test('English · общий прогресс между языками, переход к следующему шагу и отмена', async ({ page }) => {
  await page.goto(path + 'first-set/');
  await page.locator('#step-1 [data-done]').click();
  await expect(page.locator('[data-tally]')).toHaveText('1 of 7 steps complete');
  await expect(page.locator('#step-2[open]')).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-start]')).toHaveAttribute('href', '#step-2');
  await page.locator('header.english [hreflang=ru]').click();
  await expect(page.locator('.pr-meter')).toBeVisible();
  await expect(page.locator('[data-done]').first()).toHaveText('1');
  await page.locator('.language[hreflang=en]').click();
  await expect(page.locator('#step-2[open]')).toBeVisible();
  await page.locator('#step-1 > summary').click();
  await page.locator('#step-1 [data-done]').click();
  await expect(page.locator('[data-tally]')).toHaveText('0 of 7 steps complete');
  await page.goto(path + 'days-set/#step-13');
  await expect(page.locator('#step-13[open]')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await expect(page.locator('.ep-step[open]')).toHaveCount(13);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('.ep-step[open]')).toHaveCount(1);
  await expect(page.locator('#step-13[open]')).toBeVisible();
});
test('English · приватное окно сообщает об отказе хранилища и оставляет открытыми ноты', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
  });
  await page.goto(path + 'sight-set/');
  await page.locator('#step-1 [data-done]').click();
  await expect(page.locator('[data-update]')).toContainText('could not save');
  await expect(page.locator('progress')).toHaveAttribute('value', '0');
  await page.locator('[data-open]').click();
  await page
    .locator('main details')
    .evaluateAll((ds) => ds.forEach((d) => ((d as HTMLDetailsElement).open = true)));
  await expect(page.locator('.ep-notation svg')).toHaveCount(24);
  await fits(page);
  await accessible(page);
});
test('English · отдельный голос, скорость, цикл и закрытие вместе с заданием', async ({ page }) => {
  await page.goto(path + 'tone-set/#step-5');
  const step = page.locator('#step-5'),
    player = step.locator('.ep-player');
  await step.locator('[data-file*="-second"]').click();
  await expect(player).toBeVisible();
  await expect
    .poll(() => player.locator('audio').evaluate((a) => (a as HTMLAudioElement).duration))
    .toBeGreaterThan(0);
  await player.locator('select').selectOption('0.75');
  await player.locator('.ep-loop').click();
  await expect(player.locator('audio')).toHaveJSProperty('loop', true);
  await expect(player.locator('audio')).toHaveJSProperty('playbackRate', 0.75);
  await fits(page);
  await accessible(page);
  await step.locator('summary').first().click();
  await expect(page.locator('.ep-player')).toBeHidden();
  await expect(page.locator('.ep-player audio')).not.toHaveAttribute('src');
});
test('English · ZIP после ограничения скорости, отмена и отсутствие личного прогресса в файлах', async ({
  page,
}) => {
  await page.goto(path + 'first-set/');
  await page.locator('#step-1 [data-done]').click();
  const save = page.locator('[data-save]'),
    msg = page.locator('[data-message]');
  let quota = 2;
  await page.route('**/audio/1.wav', async (route) => {
    if (quota-- > 0)
      await route.fulfill({ status: 429, headers: { 'retry-after': quota ? '30' : '1' }, body: 'Retry' });
    else await route.continue();
  });
  await save.click();
  await expect(msg).toContainText('Resuming');
  await save.click();
  await expect(msg).toHaveText('Download cancelled.');
  const [download] = await Promise.all([page.waitForEvent('download'), save.click()]);
  expect(download.suggestedFilename()).toBe('DoubleMarker-EN-first-set.zip');
  const zip = unzipSync(await readFile(await download.path()));
  expect(Object.keys(zip)).toHaveLength(8);
  const text = new TextDecoder().decode(zip['index.html']);
  expect(text).not.toMatch(/<script|ep-complete|localStorage|dm\.school\.programs|[а-яё]/i);
  expect(text.match(/<audio /g)).toHaveLength(7);
  await expect(msg).toContainText('ZIP ready');
});
test('English · без JavaScript доступны задания, главы, ноты и звуковые файлы', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  try {
    await page.goto(path + 'voices-set/');
    await expect(page.locator('[data-save]')).toBeHidden();
    await expect(page.locator('.ep-action')).toHaveCount(6);
    await page.locator('#step-4 > summary').click();
    await expect(page.locator('#step-4 .ep-check')).toBeVisible();
    await expect(page.locator('#step-4 [hreflang="ru"]')).toHaveAttribute('href', /chapter=\d+/);
    await expect(page.locator('[download$=".musicxml"]')).toHaveCount(7);
    await expect(page.locator('[download$=".wav"]')).toHaveCount(7);
    await expect(page.locator('[data-fallback]').first()).toBeVisible();
  } finally {
    await page.close();
  }
});
