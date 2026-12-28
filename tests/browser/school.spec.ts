import { expect, test, type Page } from '@playwright/test';
import { fourCables } from '../../src/school/gear-planner';

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(2);
}
test('Поиск по библиотеке открывает первую диагностику со звуком и карту навыков', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/search/?q=' + encodeURIComponent('почему дребезжат струны'));
  const target = page.locator('.dm-deep a[href*="issue=buzz"]');
  await expect(target).toContainText('Струна дребезжит');
  await target.click();
  await page.getByRole('button', { name: 'Только на прижатой ноте', exact: false }).click();
  await expect(page.locator('.dr-step')).toContainText('Стало чище');
  await page
    .locator('.dr-step')
    .getByRole('button', { name: /теперь нота/ })
    .click();
  await noOverflow(page);
  await page.goto('/school/#results');
  await page
    .locator('.dm-map')
    .getByRole('button', { name: /Техника/ })
    .click();
  await expect(page.locator('.dm-map li')).toHaveCount(4);
  await expect(page.locator('.dm-map li').first().locator('a')).toHaveAttribute('href', '/read/odna-nota/');
  await noOverflow(page);
  await page.goto('/school/sound/');
  await expect(page.locator('.sonic-study')).toBeVisible();
});
test('Практикум звука проверяет четыре кабеля и список оборудования', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/school/sound/?lesson=10');
  const loop = page.locator('.dm-coil');
  for (const [i, [, to]] of fourCables.entries()) await loop.locator('select').nth(i).selectOption(to);
  await expect(loop).toContainText('Вся цепь собрана');
  await noOverflow(page);
  await page.locator('.kit-form select').first().selectOption('studio');
  await page.locator('.kit-form select').last().selectOption('classic');
  await expect(page.locator('.kit-chain')).toContainText('XLR');
  await page.locator('.kit-item input[type=checkbox]').first().check();
  await expect(page.locator('.kit-footer')).toContainText('Готово 1 из');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Скачать список/ }).click();
  expect((await download).suggestedFilename()).toEqual('guitar-kit.txt');
  await noOverflow(page);
  await page.setViewportSize({ width: 1100, height: 780 });
  await page.locator('.sonic-study nav button').nth(13).click();
  await expect(page.locator('.dm-calc')).toContainText('2,67 мс');
  await noOverflow(page);
});
