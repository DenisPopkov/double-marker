import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { month } from '../../server/school/month';
import { monthFile } from '../../src/data/month-book';
import { bookForProduct } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import { lessons } from '../../src/data/lessons';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const cal = '/school/month/';

test('Месяц · все 30 дней открыты, в каждом есть задание, самопроверка и ссылка на источник', async ({
  page,
}) => {
  test.setTimeout(115_000);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(cal);
  const days = page.locator('.dm-cal button');
  await expect(days).toHaveCount(30);
  const panel = page.locator('.dm-day');
  const progress = page.locator('.dm-count progress');
  await expect(progress).toHaveJSProperty('value', 0);
  for (const [i, item] of month.entries()) {
    await days.nth(i).click();
    await expect(days.nth(i)).toHaveAttribute('aria-current', 'step');
    await expect(page).toHaveURL(cal + '?day=' + item.day);
    await expect(panel.locator('header h2')).toHaveText(item.title);
    const startPage = 5 + 2 * i;
    const sheet = page.locator('.dm-month-book a[target="_blank"]');
    await expect(sheet).toHaveAttribute('href', monthFile + '#page=' + startPage);
    await expect(sheet).toContainText('стр. ' + startPage + '–' + (startPage + 1));
    await expect(panel.locator('.dm-goal')).toHaveText(item.goal);
    await expect(panel.locator('.dm-steps li')).toHaveCount(item.steps.length);
    await expect(panel.locator('.dm-check')).toContainText(item.check);
    const book = bookForProduct(item.source);
    const source = book
      ? readPath(book) + (item.day === 1 ? '?chapter=1&intro=1' : '')
      : lessons.find((l) => l.id === item.source)!.href;
    await expect(panel.locator('a.dm-under')).toHaveAttribute('href', source);
    await panel.locator('.dm-check button').click();
    await expect(progress).toHaveJSProperty('value', item.day);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow, item.title).toBeLessThanOrEqual(1);
  }
  await expect(panel.locator('.dm-check [role=status]')).toContainText('Вы прошли весь месяц');
  await expect(panel.locator('.dm-day-nav a')).toHaveAttribute('href', '/learn/');
  await page.reload();
  await expect(progress).toHaveJSProperty('value', 30);
  await panel.locator('.dm-check button').click();
  await expect(progress).toHaveJSProperty('value', 29);
  await expect(days.last()).not.toHaveClass(/done/);
  await expect(panel.locator('.dm-check [role=status]')).toHaveCount(0);
});

test('Месяц · полную тетрадь можно скачать из календаря и раздела загрузок без JavaScript', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 320, height: 700 },
  });
  try {
    const page = await context.newPage();
    for (const route of [cal, '/downloads/']) {
      await page.goto(route);
      const pdf = page.locator('a[download][href="' + monthFile + '"]');
      await expect(pdf).toBeVisible();
      await expect(pdf).toContainText('64 стр.');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
        1,
      );
    }
    const bytes = await readFile('public' + monthFile);
    const res = await context.request.get(monthFile);
    expect(res.ok()).toBe(true);
    expect(res.headers()['content-type']).toContain('application/pdf');
    expect((await res.body()).equals(bytes)).toBe(true);
  } finally {
    await context.close();
  }
});

test('Месяц · ссылка на конкретный день, вариант для гитары, таймер и сохранение шага', async ({ page }) => {
  await page.goto(cal + '?day=16');
  const item = month[15];
  const variant = page.locator('.dm-variant');
  await button(page, 'Электрогитара').click();
  await expect(variant.locator('p')).toHaveText(item.variants.electric);
  const tick = page.locator('.dm-tick button').first();
  const initial = String(item.minutes).padStart(2, '0') + '∶00';
  await expect(tick.locator('time')).toHaveText(initial);
  await tick.click();
  await expect(tick).toContainText('Пауза');
  await expect(tick.locator('time')).not.toHaveText(initial);
  await tick.click();
  await button(page, 'Сбросить').click();
  await expect(tick.locator('time')).toHaveText(initial);
  const step = page.locator('.dm-steps input').first();
  await step.check();
  await page.reload();
  await expect(button(page, 'Электрогитара')).toHaveAttribute('aria-pressed', 'true');
  await expect(step).toBeChecked();
  await page.locator('.dm-day-nav button').last().click();
  await expect(page).toHaveURL(cal + '?day=17');
  await expect(step).not.toBeChecked();
  await page.locator('.dm-day-nav button').first().click();
  await expect(page).toHaveURL(cal + '?day=16');
  await expect(step).toBeChecked();
});

test('Кабинет · план на 5, 15, 30 и 60 минут, запись занятия и повторение', async ({ page }) => {
  await page.goto('/school/');
  await expect(page.locator('.dm-focus')).toBeVisible();
  const duration = page.getByRole('group', { name: 'Длительность' });
  for (const minutes of [5, 15, 30, 60]) {
    const length = duration.getByRole('button', { name: minutes + ' мин', exact: true });
    await length.click();
    await expect(length).toHaveAttribute('aria-pressed', 'true');
    const blocks = await page.locator('.dm-timeline summary b').allTextContents();
    expect(blocks.reduce((n, block) => n + parseInt(block, 10), 0)).toBe(minutes);
    await expect(page.getByLabel('Фактические минуты')).toHaveValue(String(minutes));
  }
  await page.getByLabel('Положение гитары').selectOption('left');
  await page.getByLabel('Фактические минуты').fill('22');
  const submit = button(page, 'Записать в журнал');
  await expect(submit).toBeDisabled();
  await button(page, 'С подсказкой').click();
  await submit.click();
  await expect(page.locator('.dm-jot [role=status]')).toContainText('через 3 дня');
  await expect(submit).toBeDisabled();
  await page.reload();
  await expect(page.getByLabel('Положение гитары')).toHaveValue('left');
  await expect(duration.getByRole('button', { name: '60 мин' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#desk-jump a[href="#results"]').click();
  await expect(page.locator('.dm-logs > div')).toHaveCount(1);
  await expect(page.locator('.dm-logs')).toContainText('22 мин');
  await expect(page.locator('.dm-logs')).toContainText('С подсказкой');
});

test('Перенос прогресса на другое устройство через JSON · без сетевой отправки, с просмотром перед применением', async ({
  page,
  browser,
  baseURL,
}) => {
  const sent: string[] = [];
  const capture = (p: Page) =>
    p.on('request', (r) => {
      if (r.method() !== 'GET' && r.method() !== 'HEAD') sent.push(r.url());
    });
  capture(page);
  const source = {
    'dm.shelf.v1': ['p42', 'sound', 'level-0'],
    'dm.workbooks.v1': { sound: 'sound-01', hands: 'hands-05' },
    'dm.lessons.v1': ['sound-01', 'hands-05'],
    'dm.school.programs.v1': ['tone-set.1'],
    'dm.month.v1': { day: 16, instrument: 'electric', done: { 15: '2026-12-25' }, checks: { 16: [0, 1] } },
  };
  await page.goto('/school/#sync');
  await page.evaluate((items) => {
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, JSON.stringify(value));
    localStorage.setItem('dm.practice.p21.goal.1', 'Личная заметка');
  }, source);
  await page.reload();
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Скачать JSON').click()]);
  const buffer = await readFile(await file.path());
  expect(buffer.toString()).not.toContain('Личная заметка');
  const data = JSON.parse(buffer.toString());
  expect(data.items).toMatchObject(source);
  expect(data.includeText).toBe(false);
  const next = await browser.newContext({ baseURL, locale: 'ru-RU', viewport: { width: 390, height: 844 } });
  try {
    const second = await next.newPage();
    capture(second);
    await second.goto('/school/#sync');
    const picker = second.getByLabel('Выбрать файл прогресса');
    const contents = { name: 'progress.json', mimeType: 'application/json', buffer };
    await picker.setInputFiles({ ...contents, buffer: Buffer.from('{}') });
    await expect(second.locator('.dm-sync [role=alert]')).toBeVisible();
    await picker.setInputFiles(contents);
    await expect(second.locator('.dm-sync-review')).toBeVisible();
    expect(await second.evaluate(() => localStorage.getItem('dm.shelf.v1'))).toBeNull();
    await button(second, 'Применить из файла').click();
    await expect(second.locator('.dm-sync-ok')).toBeVisible();
    const stored = await second.evaluate(
      (keys) => Object.fromEntries(keys.map((key) => [key, JSON.parse(localStorage.getItem(key) ?? 'null')])),
      Object.keys(source),
    );
    expect(stored).toEqual(source);
    await second.goto(cal);
    await expect(second.locator('.dm-day h2')).toHaveText(month[15].title);
    await expect(second.locator('.dm-steps input:checked')).toHaveCount(2);
    await expect(second.locator('.dm-count progress')).toHaveJSProperty('value', 1);
  } finally {
    await next.close();
    await file.delete();
  }
  expect(sent).toEqual([]);
});
