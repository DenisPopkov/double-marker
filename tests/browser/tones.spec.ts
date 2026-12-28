import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
test('Библиотека тембров · акустика, WAV, слепое сравнение и избранное', async ({ page }) => {
  const urls: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/school/rig/')) urls.push(r.url());
  });
  await page.goto('/school/compare/');
  const panel = page.locator('astro-island:not([ssr]) .tn');
  const button = (name: string) => panel.getByRole('button', { name, exact: true });
  await button('6 и 12 струн').click();
  await expect(panel.getByLabel('Гитара B')).toHaveValue('twelve');
  await button('В избранное B').click();
  await page.reload();
  await expect(button('В избранное B')).toHaveAttribute('aria-pressed', 'true');
  expect(urls).toHaveLength(0);
  await button('Слушать').click();
  await expect(panel.locator('.tn-spectra')).toBeVisible();
  expect(urls.some((s) => s.endsWith('/steel/3.wav'))).toBeTruthy();
  expect(urls.some((s) => s.endsWith('/twelve/3.wav'))).toBeTruthy();
  await button('B').click();
  await expect(button('Пауза')).toBeVisible();
  const wait = page.waitForEvent('download');
  await button('Скачать A и B · WAV').click();
  const wav = await readFile(await (await wait).path());
  expect(wav.toString('ascii', 0, 4)).toEqual('RIFF');
  const duration = wav.readUInt32LE(40) / wav.readUInt32LE(28);
  expect(duration).toBeGreaterThan(13.8);
  expect(duration).toBeLessThan(14.5);
  const half = 44 + (wav.length - 44) / 2;
  expect(wav.subarray(half - 2048, half + 2048).every((x) => x === 0)).toBeTruthy();
  await button('Сравнить вслепую').click();
  await expect(panel.locator('.tn-pair, .tn-bands,.rig-wave svg')).toHaveCount(0);
  await button('Слушать').click();
  await expect(panel.getByText('Теперь послушайте Y.')).toBeVisible();
  await button('Y').click();
  await button('Выбираю Y · раскрыть').click();
  await expect(panel.locator('.tn-answer')).toContainText('Вы выбрали');
  await button('Избранное · 1').click();
  await expect(panel.locator('.tn-library li')).toHaveCount(1);
  await panel.locator('.tn-library li button').nth(1).click();
  await expect(button('Сравнить вслепую')).toBeDisabled();
});
test('Библиотека тембров · поиск, регуляторы и передача обоих каналов в студию', async ({ page }) => {
  await page.goto('/school/compare/');
  const panel = page.locator('astro-island:not([ssr]) .tn');
  await panel.getByRole('searchbox').fill('хамбакер кранч хорус');
  await expect(panel.locator('.tn-library li')).toHaveCount(3);
  await panel
    .locator('.tn-library li')
    .last()
    .getByRole('button', { name: /В канал B/ })
    .click();
  await expect(panel.getByLabel('Кабинет B')).toHaveValue('stack');
  await panel.getByLabel('Усилитель B').selectOption('off');
  await expect(panel.getByLabel('Кабинет B')).toHaveCount(0);
  await panel.getByLabel('Усилитель B').selectOption('edge');
  await panel.getByLabel('Кабинет B').selectOption('pair');
  await panel.getByLabel('Общая фраза').selectOption('2');
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 851 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThan(2);
  }
  await panel.getByRole('link', { name: /в 3D-студии/ }).click();
  await expect(page.locator('#room-bank h2')).toContainText('Хамбакер · Кранч 2×12 · Хорус');
  await page.getByRole('button', { name: 'Собрать звук', exact: true }).click();
  await expect(page.getByLabel('Фраза для A и B')).toHaveValue('2');
  await page.locator('.rig-ab button').first().click();
  await expect(page.locator('#room-bank h2')).toContainText('Сингл · Чистый');
});
