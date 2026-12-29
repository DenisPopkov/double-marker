import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { recallKey, type Plans } from '../../src/school/recall/clock';

const review = '/school/review/';
const rows = (page: Page) => page.locator('.rc-row');
const get = (page: Page): Promise<Plans> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), recallKey);
const go = (page: Page) => page.goto(review);
async function seed(page: Page, records: Record<string, unknown>) {
  await page.goto('/');
  await page.evaluate((v) => {
    for (const [key, d] of Object.entries(v)) localStorage.setItem(key, JSON.stringify(d));
  }, records);
}
async function check(page: Page) {
  const issues = (
    await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  ).violations;
  expect(issues.map((v) => [v.id, v.nodes.slice(0, 2).map((n) => n.target)])).toEqual([]);
  for (const width of [320, 375, 768, 1375]) {
    await page.setViewportSize({ width, height: 820 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThan(2);
  }
}
test('Общий календарь получает дату из книги, урока, видео, этапа и навыка. Отмена убирает тему.', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date(2028, 1, 23, 12, 0));
  await page.goto('/read/odna-nota/?chapter=1&task=1');
  const q = page.locator('.ac-quiz');
  await q.locator('label').filter({ hasText: '5 / 0' }).click();
  await q.getByRole('button', { name: 'Проверить ответ' }).click();
  await q.getByRole('button', { name: /Второе задание/ }).click();
  expect(await get(page)).toEqual({});
  await q.locator('label').filter({ hasText: 'На первой' }).click();
  await q.getByRole('button', { name: 'Проверить ответ' }).click();
  await expect(page.locator('.ac-practice a[href*="/school/review/"]')).toHaveAttribute(
    'href',
    review + '?topic=p01.1',
  );
  expect((await get(page))['p01.1']).toEqual({ start: '2028-02-23' });
  for (const ref of ['sound-01', 'practice-500']) {
    await page.goto('/lessons/' + ref + '/');
    await page.locator('[data-mark]').click();
    await expect(page.locator('[data-recall]')).toBeVisible();
    expect((await get(page))[ref]).toEqual({ start: '2028-02-23' });
  }
  await page.goto('/programs/first-set/');
  await page.locator('[data-toggle-stage]').first().click();
  expect((await get(page))['first-set.1']).toEqual({ start: '2028-02-23' });
  await page.goto('/academy/?level=0&branch=0');
  await page.getByRole('button', { name: 'У меня получилось' }).first().click();
  await go(page);
  await expect(rows(page)).toHaveCount(5);
  await expect(page.locator('[data-state=next]')).toHaveCount(5);
  await expect(rows(page).first()).toContainText('1 марта 2028');
  await page.goto('/lessons/practice-500/');
  await page.locator('[data-mark]').click();
  await go(page);
  await expect(rows(page)).toHaveCount(4);
  expect((await get(page))['practice-500']).toBeUndefined();
  await page.clock.setFixedTime(new Date(2028, 2, 1, 12, 0));
  await page.goto('/school/');
  await expect(page.locator('.dm-review-soon')).toContainText('4 темы');
  await page.locator('.dm-review-soon').click();
  await expect(page.locator('[data-state=due]')).toHaveCount(4);
  expect(errors).toEqual([]);
});
test('Ответ раньше срока, ошибка, вторая попытка и проверка на слух через месяц', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2028, 1, 29, 12, 0));
  await seed(page, {
    'dm.lessons.v1': ['practice-101'],
    [recallKey]: { 'practice-101': { start: '2028-02-23' } },
  });
  await go(page);
  const begin = () =>
    rows(page)
      .getByRole('button', { name: /Проверить/ })
      .click();
  const correct = async (name: string, ok = true) => {
    await page.locator('.rc-quiz fieldset label').filter({ hasText: name }).click();
    await page.getByRole('button', { name: 'Проверить ответ' }).click();
    await expect(page.locator('.rc-answer-key h3')).toHaveText('Верно');
    await page.getByRole('button', { name: ok ? 'Получилось без подсказки' : 'Нужно потренироваться' }).click();
    await expect(page.locator('.rc-result')).toBeVisible();
  };
  const back = () => page.locator('.rc-result').getByRole('button', { name: 'К списку' }).click();
  await rows(page).locator('summary').click();
  await rows(page).getByRole('button', { name: 'Тренировка · 7 дней' }).click();
  await correct('Коснуться звучащей струны');
  await back();
  expect((await get(page))['practice-101'].week).toBeUndefined();
  await page.clock.setFixedTime(new Date(2028, 2, 1, 12, 0));
  await go(page);
  await begin();
  await correct('Коснуться звучащей струны', false);
  await expect(page.locator('.rc-result')).toContainText('Новая попытка — 2 марта 2028');
  await back();
  await expect(page.locator('[data-state=due]')).toHaveCount(0);
  await page.clock.setFixedTime(new Date(2028, 2, 2, 12, 0));
  await go(page);
  await begin();
  await correct('Коснуться звучащей струны');
  expect((await get(page))['practice-101'].week).toMatchObject({ attempts: 2, knew: true, did: true });
  await expect(page.locator('.rc-result')).toContainText('24 марта 2028');
  await page.clock.setFixedTime(new Date(2028, 2, 24, 12, 0));
  await go(page);
  await begin();
  await page.getByRole('button', { name: /Прослушать задание/ }).click();
  await expect
    .poll(() => page.locator('.rc-quiz audio').evaluate((a: HTMLAudioElement) => a.duration))
    .toBeGreaterThan(0);
  await correct('Вверх');
  await back();
  await expect(page.locator('[data-state=passed]')).toHaveCount(1);
  expect((await get(page))['practice-101'].month?.date).toBe('2028-03-24');
});
test('Если тема давно закрыта, можно указать дату. Открытый ответ остаётся на экране, но не в хранилище.', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2028, 2, 24, 12, 0));
  const week = { date: '2028-03-01', knew: true, did: true, attempts: 1 };
  await seed(page, {
    'dm.lessons.v1': ['hands-01', 'sound-01'],
    [recallKey]: { 'sound-01': { start: '2028-02-23', week } },
  });
  await go(page);
  await expect(page.locator('[data-state=undated]')).toHaveCount(1);
  const date = page.locator('.rc-date input');
  await date.fill('2028-04-10');
  await expect(page.getByRole('button', { name: 'Составить график' })).toBeDisabled();
  await date.fill('2028-03-18');
  await page.getByRole('button', { name: 'Составить график' }).click();
  await expect(rows(page).first()).toContainText('25 марта 2028');
  await check(page);
  await page.locator('[data-ref=sound-01] .btn').click();
  await page.locator('.rc-answer textarea').fill('Личная запись о звуке');
  await page.getByRole('button', { name: 'Показать ответ' }).click();
  await page.getByRole('button', { name: 'Смысл совпал' }).click();
  await page.getByRole('button', { name: 'Получилось без подсказки' }).click();
  await expect(page.locator('.rc-result')).toContainText('Тема закреплена');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Личная запись');
  await check(page);
});
test('Две вкладки не перезаписывают результат. Доступны подсказки, проверка клавиатурой и контраст.', async ({
  context,
  page,
}) => {
  await seed(page, {
    'dm.access.v1': { palette: 'night', size: 'extra', words: true },
    'dm.edition.v1.p01': { chapter: 1, done: [1, 2] },
    [recallKey]: { 'p01.1': { start: '2020-01-01' } },
  });
  const second = await context.newPage();
  for (const tab of [page, second]) {
    await go(tab);
    await tab.locator('.rc-row .btn').click();
    await tab.locator('.rc-quiz details summary').click();
    await tab.locator('.rc-quiz label').filter({ hasText: '5 / 0' }).locator('input').focus();
    await tab.keyboard.press('Space');
    await tab.getByRole('button', { name: 'Проверить ответ' }).click();
    await expect(tab.locator('.rc-answer-key h3')).toHaveText('Верно');
  }
  await check(page);
  await page.getByRole('button', { name: 'Получилось без подсказки' }).click();
  await expect(page.locator('.rc-result')).toBeVisible();
  await second.getByRole('button', { name: 'Нужно потренироваться' }).click();
  await expect(second.locator('.rc-result [role=alert]')).toContainText('График изменился');
  expect((await get(page))['p01.1'].week).toMatchObject({ did: true, attempts: 1 });
});
