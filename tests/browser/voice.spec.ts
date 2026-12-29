import { test, expect, type Page } from '@playwright/test';
import records from '../../src/data/narration.json' with { type: 'json' };
const book = records.find((b) => b.id === 'p04')!;
const route = '/read/intervaly/?chapter=1&listen=1#audiobook';
const zone = (page: Page) => page.locator('.rd-voice');
const ready = async (page: Page) => {
  await page.goto(route);
  await expect(zone(page).locator('#rd-listen-more')).toBeVisible();
  await expect(page.locator('.ac-lesson[data-chapter="1"]')).toBeVisible();
};
const media = (p: Page) => zone(p).locator('audio');
const play = (p: Page) => zone(p).locator('[data-read-aloud]').click();
const part = (p: Page, i: number) => zone(p).locator('.rd-parts button').nth(i);
const seek = (p: Page, time: number) =>
  media(p).evaluate((e: HTMLAudioElement, t) => {
    e.currentTime = t / 1000;
  }, time);
test('Перейти к примеру, регулировать скорость, переключаться между речью и струной', async ({ page }) => {
  const files: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('speech.mp3')) files.push(r.url());
  });
  await ready(page);
  const pane = zone(page);
  expect(files).toEqual([]);
  await expect(media(page).locator('source')).toHaveAttribute('type', 'audio/mpeg');
  await part(page, 3).click();
  await pane.getByLabel('Скорость', { exact: true }).selectOption('1.25');
  await play(page);
  await expect(page.locator('.ac-reader')).toHaveAttribute('data-spoken', 'example');
  await expect(media(page)).toHaveJSProperty('paused', false);
  await expect(media(page)).toHaveJSProperty('playbackRate', 1.25);
  const ms = await media(page).evaluate((e: HTMLAudioElement) => e.currentTime * 1000);
  expect(ms).toBeGreaterThanOrEqual(book.offsets[0][3] - 100);
  expect(ms).toBeLessThan(book.offsets[0][3] + 4000);
  await pane.getByText('Послушать пример', { exact: false }).click();
  await expect(media(page)).toHaveJSProperty('paused', true);
  await expect(page.locator('[data-recording="1"]').first()).toHaveAttribute('aria-pressed', 'true');
  await play(page);
  await expect(media(page)).toHaveJSProperty('paused', false);
  await expect(page.locator('[data-recording="1"]').first()).toHaveAttribute('aria-pressed', 'false');
  await pane.getByText('Задания главы', { exact: false }).click();
  await expect(page.locator('[data-lab="task"]')).toBeVisible();
  await expect(media(page)).toHaveJSProperty('paused', true);
  await page.goto(route);
  await expect(part(page, 3)).toHaveAttribute('aria-current', 'step');
  await expect(zone(page).getByLabel('Скорость', { exact: true })).toHaveValue('1.25');
  await expect(media(page)).toHaveJSProperty('paused', true);
});
test('Автоматическая смена разделов, остановка по выбору и отдельная аудиозакладка', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 790 });
  await ready(page);
  await play(page);
  await expect(page.locator('.ac-reader')).toHaveAttribute('data-spoken', 'title');
  await seek(page, book.offsets[1][0] - 770);
  await expect(page.locator('.ac-lesson[data-chapter="2"]')).toBeVisible();
  await expect(media(page)).toHaveJSProperty('paused', false);
  await zone(page).getByLabel('Остановиться после главы').check();
  await seek(page, book.offsets[2][0] - 770);
  await expect(zone(page)).toContainText('Глава закончилась');
  await expect(media(page)).toHaveJSProperty('paused', true);
  await expect(page.locator('.ac-lesson[data-chapter="2"]')).toBeVisible();
  await part(page, 2).click();
  await page.locator('.ac-strip button').nth(3).click();
  await expect(page.locator('.ac-lesson[data-chapter="4"]')).toBeVisible();
  await zone(page).locator('.rd-resume').click();
  await expect(page.locator('.ac-lesson[data-chapter="2"]')).toBeVisible();
  await expect(page.locator('.ac-reader')).toHaveAttribute('data-spoken', 'detail');
  await zone(page).getByText('Практикум ↓').click();
  await expect(page.locator('[data-sheets]')).toBeInViewport();
  await expect(media(page)).toHaveJSProperty('paused', true);
});
test('Поиск по названию главы, оглавление, скачивание и возвращение в начатую книгу', async ({ page }) => {
  await page.goto('/school/audiobooks/');
  await page.locator('.vb-library input[type=search]').fill('Две меры расстояния');
  const first = page.locator('.vb-book').first();
  await expect(first.locator('h2')).toContainText('Интервал');
  await first.locator('summary').click();
  await first.locator('ol a').first().click();
  await expect(zone(page).locator('#rd-listen-more')).toBeVisible();
  await part(page, 4).click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    zone(page).locator('a[download]').first().click(),
  ]);
  expect(file.suggestedFilename()).toMatch(/p04\.mp3/);
  expect(await file.failure()).toBeNull();
  await zone(page).getByText('Все аудиокниги', { exact: false }).click();
  await page.locator('.vb-library .rd-search select').last().selectOption('started');
  await expect(page.locator('.vb-book')).toHaveCount(1);
  await page.locator('.vb-time').click();
  await expect(part(page, 4)).toHaveAttribute('aria-current', 'step');
  await expect(media(page)).toHaveJSProperty('paused', true);
});
test('Недоступный звук не блокирует текст и упражнения', async ({ page }) => {
  await page.route('**/speech.mp3', (r) => r.abort());
  await ready(page);
  await play(page);
  await expect(zone(page).getByRole('alert')).toContainText('Не удалось', { timeout: 20000 });
  await page.unroute('**/speech.mp3');
  await play(page);
  await expect(zone(page).getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.ac-reader')).toHaveAttribute('data-spoken', 'title');
  await zone(page).getByText('Задания главы', { exact: false }).click();
  await expect(page.locator('[data-lab="task"]')).toBeVisible();
});
test('Кнопка паузы доступна после прокрутки на телефоне', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 870 });
  await page.goto('/read/intervaly/?chapter=1');
  const btn = zone(page).locator('[data-read-aloud]');
  await btn.click();
  await expect(zone(page)).toHaveAttribute('data-running', 'true');
  await page.evaluate(() => scrollTo(0, 1600));
  await expect
    .poll(() =>
      btn.evaluate((e) => {
        const rect = e.getBoundingClientRect();
        return e.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
      }),
    )
    .toBeTruthy();
  await btn.click();
  await expect(media(page)).toHaveJSProperty('paused', true);
  await btn.click();
  await expect(media(page)).toHaveJSProperty('paused', false);
  await zone(page).locator('.rd-transport button[aria-expanded]').click();
  await expect(part(page, 2)).toBeInViewport();
});

test('Аудиокниги · ранний выбор фильтра на медленном соединении не теряется', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((done) => {
    release = done;
  });
  const bundle = /\/Audiobooks\.[^/]+\.js$/;
  await page.route(bundle, async (route) => {
    await gate;
    await route.continue();
  });
  const load = page.goto('/school/audiobooks/');
  const order = page.getByRole('combobox', { name: 'Показать', exact: true });
  try {
    await expect(order).toBeDisabled();
    await expect(page.getByRole('searchbox', { name: 'Книга или глава' })).toBeDisabled();
    await expect(page.locator('.vb-downloads a[download]')).toHaveCount(records.length);
  } finally {
    release();
    await load;
  }
  await order.selectOption('started');
  await expect(order).toHaveValue('started');
  await expect(page.locator('.vb-book')).toHaveCount(0);
  await expect(page.locator('.vb-downloads')).toHaveCount(0);
});

test.describe('Аудиокниги без JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('Все MP3 доступны напрямую, даже если библиотека не запустилась', async ({ page }) => {
    await page.goto('/school/audiobooks/');
    const links = page.locator('.vb-downloads a[download]');
    await expect(links).toHaveCount(records.length);
    expect(await links.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')))).toEqual(
      records.map((b) => '/api/editions/' + b.id + '/speech.mp3'),
    );
    await page.setViewportSize({ width: 320, height: 720 });
    await expect(links.last()).toBeVisible();
    expect(
      await page.locator('.vb-downloads').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  });
});
