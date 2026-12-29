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

test('Поиск внутри глав можно повторить, сменить тему по ссылке и очистить вместе с каталогом', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 812 });
  const start = 'почему дребезжат струны';
  const calls: string[] = [];
  let send!: () => void;
  const gate = new Promise<void>((resolve) => {
    send = resolve;
  });
  await page.route('**/api/school/find', async (route) => {
    const { query } = route.request().postDataJSON();
    calls.push(query);
    if (calls.length === 1) {
      await gate;
      await route.fulfill({ status: 503, json: {} });
    } else await route.continue();
  });
  await page.goto('/search/?q=' + encodeURIComponent(start));
  const field = page.locator('#topic');
  const empty = page.locator('.find .empty');
  await expect.poll(() => calls.length).toBe(1);
  await expect(page.locator('.dm-query')).toContainText('Ищу внутри книг и уроков');
  await expect(empty).toBeHidden();
  send();
  await expect(page.locator('.dm-query [role=alert]')).toBeVisible();
  await noOverflow(page);
  await page.getByRole('button', { name: 'Повторить поиск' }).click();
  await expect(field).toHaveValue(start);
  const first = page.locator('.dm-deep a').first();
  const issue = page.locator('.dm-deep a[href*="issue=buzz"]');
  await expect(issue).toContainText('Струна дребезжит');
  await expect(empty).toBeHidden();
  await page.locator('.quick a').filter({ hasText: 'Медиатор' }).click();
  await expect(field).toHaveValue('Медиатор');
  await expect(first).toContainText(/медиатор/i);
  await expect(issue).toHaveCount(0);
  expect(calls).toEqual([start, start, 'Медиатор']);
  await page.getByRole('button', { name: 'Очистить поиск' }).click();
  await expect(field).toHaveValue('');
  await expect(page.locator('.dm-deep')).toHaveCount(0);
  await expect(page.locator('[data-found]')).toContainText('Все материалы');
  await expect(page.locator('[data-found]')).toBeVisible();
  await expect(page.locator('[data-browse-books]')).toBeHidden();
  await noOverflow(page);
});

test('Общий поиск различает номер главы и печатную страницу, ошибочный номер можно заменить', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/search/?q=' + encodeURIComponent('Р100 гл. 33'));
  const hit = page.locator('.dm-deep a');
  const topic = page.locator('#topic');
  await expect(hit).toHaveCount(1);
  await expect(hit).toContainText('Из комнаты на сцену');
  await expect(hit).toHaveAttribute('href', '/read/entsiklopediya-gitarista/?chapter=33');
  await expect(page.locator('[data-found]')).toBeHidden();
  await expect(page.locator('[data-browse-books]')).toBeVisible();
  await expect(page.locator('[data-browse-books]')).toHaveAttribute('href', '/books/');
  await noOverflow(page);
  await topic.fill('p100 глава 34');
  await expect(page.locator('.dm-query')).toContainText('Такого номера нет');
  await expect(page.locator('.dm-deep a')).toHaveCount(0);
  await expect(page.locator('.find .empty')).toBeHidden();
  await topic.fill('П100 33');
  await expect(hit).toHaveAttribute('href', '/read/entsiklopediya-gitarista/?view=print&paper=33');
  await expect(hit).toContainText('Печатную страницу', { ignoreCase: true });
  await noOverflow(page);
});
