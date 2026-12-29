import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const path = '/school/hands/';
const player = (p: Page) => p.locator('.hv-stage>.hv-frame video');
const loaded = async (p: Page) => {
  await p.locator('.hv-lock:enabled').waitFor();
  await expect
    .poll(() => player(p).evaluate((v: HTMLVideoElement) => v.readyState >= 2 && !v.seeking))
    .toBe(true);
};
const seek = (page: Page) => page.getByRole('slider', { name: 'Кадр видео' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('Пять приёмов · каждый дубль открывается по прямой ссылке. Переходы, скорость и кадры', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(path + '?lesson=barre&view=chord-change&frame=53');
  await loaded(page);
  await expect(seek(page)).toHaveValue('52');
  await expect(page.locator('.hv-topics a')).toHaveCount(5);
  await expect(page.locator('.hv-angles a')).toHaveCount(3);
  await seek(page).press('ArrowRight');
  await expect(seek(page)).toHaveValue('53');
  await button(page, '−1 · предыдущий кадр').click();
  await expect(seek(page)).toHaveValue('52');
  await button(page, '0,25×').click();
  await button(page, 'Закрепить кадр').click();
  await page.locator('.hv-angles a').first().click();
  await loaded(page);
  await expect(page.locator('.hv-still')).toHaveCount(1);
  await expect(page).toHaveURL(/pin=chord-change&still=53/);
  await expect
    .poll(() =>
      page.locator('.hv-still video').evaluate((v: HTMLVideoElement) => Math.floor(v.currentTime * 25)),
    )
    .toBe(52);
  await expect.poll(() => player(page).evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(0.25);
  await button(page, 'Для левшей').click();
  await expect(page.locator('.hv-still video')).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)');
  await page.goBack();
  await expect(seek(page)).toHaveValue('52');
  await button(page, 'Убрать кадр').click();
  await page.locator('.hv-cue').first().click();
  await expect(page.locator('.hv-note')).toContainText('палец');
  await expect(seek(page)).toHaveValue('7');
  await page.getByRole('link', { name: /Словарь · Баррэ/ }).click();
  await page.locator('[data-gloss=barre]').waitFor();
  await page.getByRole('link', { name: /Посмотреть с трёх/ }).click();
  await loaded(page);
  await expect(page.locator('.hv-aside h2')).toContainText('указательный');
  expect(errors).toEqual([]);
});

test('Петля включает кадры на обеих границах и завершается без повтора', async ({ page }) => {
  await page.goto(path);
  await loaded(page);
  await seek(page).fill('8');
  await page.locator('.hv-edit button').first().click();
  await seek(page).fill('22');
  await page.locator('.hv-edit button').nth(1).click();
  await expect(button(page, 'Повтор')).toHaveAttribute('aria-pressed', 'true');
  await button(page, '1×').click();
  await player(page).evaluate((v: HTMLVideoElement) => {
    v.dataset.cycles = '0';
    v.addEventListener('seeked', () => {
      if (Math.abs(v.currentTime - 0.33) < 0.025) v.dataset.cycles = String(Number(v.dataset.cycles) + 1);
    });
  });
  await button(page, 'Смотреть').click();
  await expect.poll(() => player(page).evaluate((v) => Number(v.dataset.cycles))).toBeGreaterThanOrEqual(2);
  await button(page, 'Повтор').click();
  await expect(button(page, 'Смотреть')).toBeVisible();
  await expect(seek(page)).toHaveValue('22');
  await button(page, 'Весь ролик').click();
  await expect(seek(page)).toHaveValue('0');
});

test('Личные видео · разное время старта, общий ход, плохой файл и освобождение памяти', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' || r.url().includes('test-local')) sent.push(r.url());
  });
  await page.addInitScript(() => {
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL = (url) => {
      if (url.startsWith('blob:'))
        document.body.dataset.freed = String(Number(document.body.dataset.freed || '0') + 1);
      revoke(url);
    };
  });
  await page.goto(path);
  await loaded(page);
  await page.locator('.hv-compare summary').click();
  const files = page.locator('.hv-takes input[type=file]');
  await files
    .last()
    .setInputFiles({ name: 'test-local.mp4', mimeType: 'video/mp4', buffer: Buffer.from('invalid') });
  await expect(page.locator('.hv-clipbox [role=alert]')).toBeVisible();
  await files.last().setInputFiles('public/assets/angles/seat.mp4');
  await button(page, 'Смотреть вместе').waitFor();
  await files.first().setInputFiles('public/assets/angles/bridge.mp4');
  const marks = page.locator('.hv-takes input[type=range]');
  await expect(marks.first()).toHaveAttribute('max', /^3\.3/);
  await marks.first().fill('0.72');
  await marks.last().fill('0.12');
  await button(page, 'Смотреть вместе').click();
  const times = async () =>
    page.locator('.hv-takes video').evaluateAll((v) => v.map((e) => (e as HTMLVideoElement).currentTime));
  await expect.poll(async () => (await times())[1]).toBeGreaterThan(0.37);
  await button(page, 'Пауза в обеих записях').click();
  const [first, last] = await times();
  expect(Math.abs(first - last - 0.6)).toBeLessThan(0.11);
  await button(page, 'К меткам').click();
  await expect.poll(async () => Math.round((await times())[0] * 100)).toBe(72);
  await page.locator('.hv-compare summary').click();
  await expect(page.locator('.hv-takes video')).toHaveCount(0);
  await expect(page.locator('body')).toHaveAttribute('data-freed', '3');
  expect(sent).toEqual([]);
});

test('Два кадра, разбор и свои файлы · узкие экраны, клавиатура и подписи', async ({ page }) => {
  await page.goto(path + '?lesson=fingerstyle&pin=travel&still=27');
  await loaded(page);
  await page.locator('.hv-compare summary').click();
  await page.locator('.hv-takes').waitFor();
  await page.locator('.hv-cue').nth(1).click();
  for (const width of [1440, 1090, 920, 861, 860, 768, 430, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 860 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), String(width)).toBeLessThanOrEqual(
      width + 1,
    );
  }
  const findings = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(findings.violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])).toEqual([]);
});

test('Занятие с преподавателем · ссылки, пары кадров и сравнение своей записи', async ({ page, baseURL }) => {
  const external: string[] = [];
  page.on('request', (r) => {
    if (r.url().startsWith('http') && new URL(r.url()).origin !== new URL(baseURL!).origin)
      external.push(r.url());
  });
  await page.setViewportSize({ width: 390, height: 859 });
  await page.goto(path);
  await loaded(page);
  await page.locator('.hv-jump a').click();
  await expect(page).toHaveURL(/#workshop$/);
  await expect(page.locator('[data-tf-print]')).toBeVisible();
  const cards = page.locator('#workshop li');
  await expect(cards).toHaveCount(3);
  for (const [i, lesson] of ['posture', 'shift', 'fingerstyle'].entries()) {
    const card = cards.nth(i);
    const author = card.locator('.tf-film');
    await expect(author).toHaveAttribute('target', '_blank');
    await expect(author).toHaveAttribute('rel', 'noreferrer');
    const source = await author.getAttribute('href');
    expect(new URL(source!).hostname).toBe('www.thisisclassicalguitar.com');
    await expect(card.locator('.tc-qr').first()).toHaveAttribute('href', source!);
    const pair = card.locator('.tf-example a');
    const address = (await pair.getAttribute('href'))!;
    const params = new URL(address, baseURL).searchParams;
    expect(params.get('lesson')).toBe(lesson);
    await expect(card.locator('.tc-qr').last()).toHaveAttribute(
      'href',
      'https://denispopkov.github.io/double-marker' + address,
    );
    await pair.click();
    await loaded(page);
    await expect(page).toHaveURL(new URL(address, baseURL).href);
    await expect(page.locator('.hv-pair video')).toHaveCount(2);
    await expect(seek(page)).toHaveValue(String(Number(params.get('frame')) - 1));
    await expect
      .poll(() =>
        page.locator('.hv-still video').evaluate((v) => Math.floor((v as HTMLVideoElement).currentTime * 25)),
      )
      .toBe(Number(params.get('still')) - 1);
    await page.locator('.hv-jump a').click();
  }
  await page.locator('[data-tf-compare]').click();
  await expect(page.locator('#my-takes[open] summary')).toBeFocused();
  await expect(page.locator('#my-takes input[type=file]')).toHaveCount(2);
  expect(external).toEqual([]);
});

test('Урок с фотографиями · открытая галерея сохраняется при медленном запуске, крупный план следует за выбором', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route(/\/HandView\.[^/]+\.js$/, async (route) => {
    await gate;
    await route.continue();
  });
  const gallery = page.locator('details.dm-hands');
  const zoom = gallery.getByRole('button', { name: 'Фото крупнее ↗' });
  await page.goto('/lessons/hands-05/', { waitUntil: 'commit' });
  const heading = gallery.locator('summary');
  const original = await heading.elementHandle();
  try {
    await heading.click();
    await expect(gallery.locator('img')).toBeVisible();
    await expect(gallery.locator('button.dm-lens-trigger')).toHaveCount(0);
  } finally {
    resume();
  }
  await expect(zoom).toBeVisible();
  expect(await original.evaluate((el) => el.isConnected)).toBe(true);
  const choices = gallery.getByRole('group').locator('button');
  const before = await gallery.locator('img').getAttribute('alt');
  await choices.last().click();
  await expect(gallery.locator('video')).toBeVisible();
  await expect(gallery.locator('button.dm-lens-trigger')).toHaveCount(0);
  await choices.nth(1).click();
  await expect(gallery.locator('img')).not.toHaveAttribute('alt', before!);
  const selected = await gallery.locator('img').getAttribute('alt');
  await zoom.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Просмотр крупным планом' });
  await expect(dialog.locator('img')).toHaveAttribute('alt', selected!);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(zoom).toBeFocused();
  expect(errors).toEqual([]);
});
