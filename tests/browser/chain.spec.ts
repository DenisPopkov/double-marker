import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('Схема подключения · четыре кабеля, сохранение, настройки и экспорт', async ({ page }) => {
  await page.goto('/school/chain/?example=stage');
  const panel = page.locator('.wn');
  await expect(panel.locator('.wn-map li')).toHaveCount(4);
  await expect(panel.locator('[data-lead="ts"]')).toHaveAttribute('data-lack', '2');
  await expect(panel.locator('.wn-warning').filter({ hasText: 'Speaker Out' })).toContainText('Speaker Out');
  await panel.getByLabel('Включить в цепь').selectOption('3');
  await expect(panel.locator('[data-lead="patch"]')).toHaveAttribute('data-lack', '2');
  await expect(panel.locator('[data-lead="ts"]')).toHaveAttribute('data-lack', '3');
  await panel.getByRole('button', { name: 'Сохранить здесь' }).click();
  await expect(panel.locator('.wn-message')).toContainText('сохранена');
  await panel.getByRole('button', { name: 'Первая запись', exact: true }).click();
  await expect(panel.locator('.wn-map')).toContainText('Hi-Z');
  await panel.getByRole('button', { name: 'Открыть сохранённую' }).click();
  await page.reload();
  await expect(panel.locator('.wn-map li')).toHaveCount(7);
  await expect(panel.locator('.wn-settings')).toContainText('Send/Return');
  const downloading = page.waitForEvent('download');
  await panel.getByRole('button', { name: /Скачать TXT/ }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toBe('double-marker-loop.txt');
  const details = await readFile(await file.path(), 'utf8');
  expect(details).toContain('Патч TS · нужно 2, есть 0, недостаёт 2');
  expect(details).toContain('FX Return');
  expect(details).toContain('Speaker Out');
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 861 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThan(2);
  }
});
test('Схема подключения · выбор по имеющимся портам, микрофон и неподходящая гитара', async ({ page }) => {
  await page.goto('/school/chain/?example=phones');
  const panel = page.locator('.wn');
  await expect(panel.locator('[data-complete=true]')).toBeVisible();
  await panel.locator('[data-port=fxPhones]').uncheck();
  await expect(panel.locator('.wn-need')).toContainText('Phones');
  await panel.locator('[data-device=amp]').check();
  await panel.locator('[data-port=ampPhones]').check();
  await expect(panel.locator('[data-complete=true]')).toBeVisible();
  await expect(panel.locator('#route-label')).toHaveText('Наушники через комбик');
  await panel.getByLabel(/Наушники 3,5/).check();
  await expect(panel.locator('[data-lead=adapter]')).toHaveAttribute('data-lack', '1');
  await panel.locator('.wn-choose select').nth(1).selectOption('wood');
  await expect(panel.locator('.wn-impossible')).toContainText('нет выхода');
  await expect(panel.locator('.wn-map')).toHaveCount(0);
  await panel.getByRole('button', { name: /Записать микрофоном/ }).click();
  await expect(panel.locator('[data-via=air]')).toHaveCount(1);
  await expect(panel.locator('[data-via=ts]')).toHaveCount(0);
  await panel.getByLabel(/Микрофону по паспорту/).check();
  await expect(panel.locator('.wn-sheet')).toContainText('Питание 48 В');
  await expect(panel.locator('.wn-sheet')).toContainText('выключите 48 В');
  await expect(panel.locator('[data-lead=xlr]')).toHaveAttribute('data-lack', '1');
});
