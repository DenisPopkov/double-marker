import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { address, makeBook, prefix } from '../../src/school/textbook/model';

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).first();
async function check(p: Page, scope = 'main') {
  const issues = await new AxeBuilder({ page: p })
    .include(scope)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(issues.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])).toEqual([]);
}
test('Подборка из разных источников, две версии JSON, автономный HTML и доступность', async ({
  page,
  context,
}, info) => {
  await page.goto(address);
  await page.locator('.tv-topic').first().click();
  const dialog = page.locator('.tv-modal[open]');
  await dialog.getByLabel('Название').fill('Мой первый звук');
  await dialog.getByText('Графитовый').click();
  await check(page, '.tv-modal');
  await dialog.getByRole('button', { name: 'Создать учебник' }).click();
  const first = page.locator('.tv-list li').first();
  await first.getByRole('checkbox').check();
  await first.getByRole('button', { name: 'Править' }).click();
  await dialog.locator('textarea').fill('Запись на субботу <img src=x>');
  await button(page, 'Сохранить запись').click();
  await button(page, '+ Материалы').click();
  await dialog.getByRole('searchbox').fill('practice-101');
  await dialog.getByText('Как струна замолкает', { exact: true }).click();
  await check(page, '.tv-modal');
  await dialog.getByRole('button', { name: /Добавить · 1 из/ }).click();
  await expect(page.locator('.tv-list li')).toHaveCount(9);
  await button(page, 'Добавить раздел').click();
  await dialog.getByLabel('Название раздела').fill('Проверка');
  await dialog.getByRole('spinbutton').fill('1');
  await button(page, 'Сохранить запись').click();
  await expect(first).toHaveText(/Проверка/);
  await button(page, 'Переместить ниже').click();
  await expect(first).toHaveText(/Как рождается звук/);
  await button(page, '↶ Отменить').click();
  await expect(first).toHaveText(/Проверка/);
  await page.reload();
  await expect(page.locator('.tv-editor')).toBeVisible();
  await check(page);
  for (const personal of [false, true]) {
    await button(page, 'Сохранить JSON').click();
    if (personal) await dialog.getByRole('checkbox').check();
    const ticket = page.waitForEvent('download');
    await button(page, 'Скачать JSON').click();
    const json = await readFile(await (await ticket).path(), 'utf8');
    expect(json.includes('Запись на субботу')).toBe(personal);
    expect(JSON.parse(json).book.pages[1].done).toBe(personal);
  }
  await button(page, 'Читать и скачать').click();
  await expect(page.locator('.tb-content')).toHaveCount(9);
  await expect(page.locator('.tb-dual .press-plate')).toHaveCount(2);
  await expect(page.locator('.tb-lesson-art [data-rendered] svg').first()).toBeAttached();
  await expect(page.locator('.tb-note')).toHaveCount(0);
  await check(page, '.tv-app');
  await page.setViewportSize({ width: 320, height: 814 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  const ticket = page.waitForEvent('download');
  await button(page, 'Скачать HTML').click();
  const file = info.outputPath('Гитара.html');
  await (await ticket).saveAs(file);
  const html = await readFile(file, 'utf8');
  expect(html).not.toMatch(/<script|Запись на субботу/);
  expect(html).toContain('data:video/mp4;base64,');
  expect(html).toContain('data:audio/wav;base64,');
  expect(html).toContain('data:audio/mpeg;base64,');
  const tab = await context.newPage();
  const remote: string[] = [];
  tab.on('request', (r) => {
    if (/^https?:/.test(r.url())) remote.push(r.url());
  });
  try {
    await context.setOffline(true);
    await tab.goto(pathToFileURL(file).href);
    await expect(tab.locator('.tb-crown .tc-qr svg')).toHaveCount(9);
    await tab.locator('#tb-contents a').nth(1).click();
    await expect(tab).toHaveURL(/#tb-page-/);
    await tab.locator('.tb-check').first().click();
    await expect(tab).toHaveURL(/#tb-answer-/);
    expect(remote).toEqual([]);
  } finally {
    await context.setOffline(false);
    await tab.close();
  }
});
test('Изменение в двух вкладках и новая копия без затирания исходного тома', async ({ page, context }) => {
  await page.goto(address + '?program=first-set');
  await page.locator('.tv-modal').getByRole('button', { name: 'Создать учебник' }).click();
  await expect(page.locator('.tv-list li')).toHaveCount(7);
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other.locator('.tv-list li')).toHaveCount(7);
  await button(page, 'Убрать').click();
  await expect(page.locator('.tv-list li')).toHaveCount(6);
  await other.bringToFront();
  await expect(other.locator('#tv-preserve')).toHaveText(/другой вкладке/);
  await button(other, 'Повторить').click();
  await expect(other.locator('#tv-preserve')).toHaveText(/только в этой вкладке/);
  await button(other, 'Сохранить отдельно').click();
  await expect(other.locator('#tv-preserve')).toHaveCount(0);
  await expect(other.locator('.tv-list li')).toHaveCount(8);
  await page.reload();
  await expect(page.locator('.tv-list li')).toHaveCount(6);
  await button(page, '← Моя полка').click();
  await expect(page.locator('.tv-owned-one')).toHaveCount(2);
});
test('Возврат к учебнику после пропущенного уведомления сохраняет исходные страницы', async ({ page }) => {
  await page.goto(address + '?program=first-set');
  await page.locator('.tv-modal').getByRole('button', { name: 'Создать учебник' }).click();
  await expect(page.locator('.tv-list li')).toHaveCount(7);
  // Updating storage in the same document sends no storage event. This
  // reproduces a suspended tab's first view of a newer saved revision.
  await page.evaluate((prefix) => {
    const key = prefix + new URLSearchParams(location.search).get('id');
    const saved = JSON.parse(localStorage.getItem(key)!);
    saved.pages.pop();
    localStorage.setItem(key, JSON.stringify(saved));
    window.dispatchEvent(new Event('pageshow'));
  }, prefix);
  await expect(page.locator('#tv-preserve')).toHaveText(/другой вкладке/);
  await expect(page.locator('.tv-list li')).toHaveCount(7);
  await button(page, 'Сохранить отдельно').click();
  await expect(page.locator('#tv-preserve')).toHaveCount(0);
  await button(page, '← Моя полка').click();
  await expect(page.locator('.tv-owned-one')).toHaveCount(2);
  const sizes = await page.evaluate(
    (prefix) =>
      Object.keys(localStorage)
        .filter((k) => k.startsWith(prefix))
        .map((k) => JSON.parse(localStorage.getItem(k)!).pages.length)
        .sort(),
    prefix,
  );
  expect(sizes).toEqual([6, 7]);
});
test('Добавление из урока, задания, читалки и словаря с защитой от повторов', async ({ page }) => {
  for (const [i, [path, scope]] of [
    ['/lessons/practice-500/', 'main'],
    ['/read/odna-nota/?chapter=1', '.ac-files'],
    ['/read/ritm-sektsiya/?chapter=3&task=2', '[data-quiz="2"]'],
    ['/school/glossary/?word=pick', 'main'],
  ].entries()) {
    await page.goto(path);
    const open = page.locator(scope + ' .tv-add:visible').first();
    await open.click();
    const popup = page.locator('dialog.tv-dialog[open]');
    await popup.getByRole('button', { name: i ? 'Добавить в конец' : 'Создать и добавить' }).click();
    await expect(popup.getByRole('status')).toHaveText(new RegExp('запись ' + (i + 1)));
    await popup.getByRole('button', { name: 'Закрыть' }).click();
    await open.click();
    await expect(popup.getByRole('status')).toHaveText(/уже есть/);
  }
});
test('Лимит записей, неверный файл, отмена и закрытое хранилище', async ({ page }) => {
  await page.goto(address);
  await page.locator('.tv-home').waitFor();
  const source = page.locator('.tv-home input[type=file]');
  await source.setInputFiles({
    name: 'не тот.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"format":"other"}'),
  });
  await expect(page.locator('.tv-home [role=alert]')).toHaveText(/Откройте JSON/);
  await expect(page.locator('.tv-owned-one')).toHaveCount(0);
  const book = makeBook('64 занятия', Array(64).fill('word.capo'));
  await page.evaluate(({ key, book }) => localStorage.setItem(key, JSON.stringify(book)), {
    key: prefix + book.id,
    book,
  });
  await page.goto(address + '?id=' + book.id);
  await expect(button(page, '+ Материалы')).toBeDisabled();
  await button(page, 'Убрать').click();
  await expect(button(page, '+ Материалы')).toBeEnabled();
  await button(page, '↶ Отменить').click();
  await expect(button(page, '+ Материалы')).toBeDisabled();
  await page.addInitScript(() => {
    Storage.prototype.setItem = function (key) {
      if (key.startsWith('dm.textbook.')) throw new DOMException('quota', 'QuotaExceededError');
    };
  });
  await page.goto(address);
  await page.locator('.tv-topic').first().click();
  await page.locator('.tv-modal').getByRole('button', { name: 'Создать учебник' }).click();
  await expect(page.locator('#tv-preserve')).toHaveText(/JSON/);
  await expect(page.locator('.tv-list li')).toHaveCount(8);
  const file = page.waitForEvent('download');
  await button(page, 'Скачать JSON с пометками').click();
  expect((await file).suggestedFilename()).toMatch(/\.json$/);
  await button(page, '← Моя полка').click();
  await button(page, 'Выйти без сохранения').click();
  await expect(page.locator('.tv-owned-one')).toHaveCount(1);
});
