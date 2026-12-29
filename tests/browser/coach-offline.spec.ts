import { test, expect, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
const offline = '/school/offline/';
const action = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const field = (p: Page, name: string) => p.getByRole('combobox', { name, exact: true });
const password = 'Временная фраза теста ' + Date.now();
async function fits(p: Page) {
  for (const w of [320, 390, 768, 1440]) {
    await p.setViewportSize({ width: w, height: 860 });
    await expect
      .poll(() => p.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
        message: 'width ' + w,
      })
      .toBeLessThan(2);
  }
}
async function prepare(page: Page) {
  await page.goto(offline);
  await action(page, 'Подготовить приложение').click();
  await expect(page.locator('.of-banner')).toContainText('Приложение готово', { timeout: 20000 });
  await page.getByLabel('Локальный пароль').fill(password);
  await page.getByLabel('Повторите пароль').fill(password);
  await action(page, 'Создать полку').click();
  await expect(action(page, 'Закрыть полку')).toBeVisible();
}
async function a11y(page: Page, s: string) {
  const res = await new AxeBuilder({ page })
    .include(s)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(
    res.violations.map((v) => [v.id, v.nodes.slice(0, 2).map((n) => n.target), v.nodes[0]?.failureSummary]),
  ).toEqual([]);
}
test('Помощник · доступные объяснения, диагноз и неизвестная тема', async ({ page }) => {
  const bodies: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('/api/school/coach')) bodies.push(r.postData() ?? '');
  });
  await page.goto('/school/coach/');
  await action(page, 'Как держать медиатор?').click();
  await expect(page.locator('.co-result h2')).toHaveText('Медиатор');
  await expect(page.locator('.co-result')).toContainText('P02 · Читаю ритм и табы');
  await action(page, 'Слушать пример').click();
  await expect(page.getByRole('dialog', { name: 'Медиатор' })).toBeVisible();
  await action(page, 'Закрыть словарь').click();
  await action(page, 'Попробовать').click();
  await expect(page.locator('.co-answer')).toContainText('одной струне');
  await action(page, 'Проверить').click();
  await expect(page.locator('.co-answer')).toContainText('остальные струны');
  await fits(page);
  await a11y(page, '.co-page');
  await action(page, 'Почему дребезжит струна?').click();
  await expect(page.getByRole('link', { name: 'Пройти диагностику ↗' })).toHaveAttribute(
    'href',
    '/school/doctor/?issue=buzz',
  );
  await page.getByLabel('Ваш вопрос').fill('Какая погода?');
  await action(page, 'Найти ответ ↗').click();
  await expect(page.locator('.co-result h2')).toHaveText('Точного ответа нет');
  expect(JSON.parse(bodies.at(-1)!)).toEqual({ query: 'Какая погода?' });
  expect(bodies.every((v) => Object.keys(JSON.parse(v)).join('') === 'query')).toBe(true);
  await page.goto('/school/coach/?book=p42&chapter=9999');
  await expect(page.locator('.co-page [role=alert]')).toContainText('Такой главы нет');
});
test('Помощник · при сбое можно повторить вопрос', async ({ page }) => {
  await page.goto('/school/coach/');
  await page.route('**/api/school/coach', (route) => route.abort('internetdisconnected'), { times: 1 });
  await action(page, 'Как держать медиатор?').click();
  await expect(page.locator('.co-page [role=alert]')).toBeVisible();
  await action(page, 'Повторить вопрос').click();
  await expect(page.locator('.co-result h2')).toHaveText('Медиатор');
});
test('Помощник · поздний ответ не уводит курсор из следующего вопроса', async ({ page }) => {
  let allowResponse!: () => void;
  const pending = new Promise<void>((resolve) => {
    allowResponse = resolve;
  });
  await page.route(
    '**/api/school/coach',
    async (route) => {
      await pending;
      await route.continue();
    },
    { times: 1 },
  );
  await page.goto('/school/coach/');
  const field = page.getByLabel('Ваш вопрос');
  const request = page.waitForRequest('**/api/school/coach');
  await action(page, 'Почему дребезжит струна?').click();
  try {
    await request;
    await field.fill('Как держать медиатор?');
  } finally {
    allowResponse();
  }
  await expect(page.locator('.co-result h2')).toHaveText('Струна дребезжит на ладу');
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('Как держать медиатор?');
  const next = page.waitForRequest('**/api/school/coach');
  await page.keyboard.press('Enter');
  expect((await next).postDataJSON()).toEqual({ query: 'Как держать медиатор?' });
  await expect(page.locator('.co-result h2')).toHaveText('Медиатор');
  await expect(page.locator('.co-result')).toBeFocused();
});
test('Помощник · открытая глава, переход и личный план', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'dm.school.profile.v1',
      JSON.stringify({ goal: 'writing', instrument: 'electric', minutes: 30, level: 2 }),
    ),
  );
  await page.goto('/school/coach/?book=p42&chapter=3');
  await expect(page.locator('.co-result')).toContainText('гл. 3');
  await expect(page.locator('.co-side')).toContainText('Написать музыку · 30 мин');
  await action(page, 'Следующая глава →').click();
  await expect(page.locator('.co-result')).toContainText('гл. 4');
  await expect(field(page, 'Глава')).toHaveValue('4');
  await action(page, 'Как выполнить упражнение?').click();
  await expect(action(page, 'Попробовать')).toHaveAttribute('aria-pressed', 'true');
  await fits(page);
});
test('Полка · сохраняет только выбранный PDF и один WAV, работает при отключённой сети', async ({
  page,
  context,
}) => {
  const leak: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes(encodeURIComponent(password)) || r.postData()?.includes(password))
      leak.push('password');
  });
  await prepare(page);
  await action(page, 'На полку').click();
  await expect(page.locator('.of-item')).toHaveCount(1);
  await field(page, 'Материал').selectOption({ index: 3 });
  await action(page, 'На полку').click();
  await expect(page.locator('.of-item')).toHaveCount(2);
  await action(page, 'Читать').click();
  await expect(page.locator('.of-sheet canvas')).toHaveAttribute('data-page', '1', { timeout: 15000 });
  await action(page, 'Далее →').click();
  await expect(page.locator('.of-sheet canvas')).toHaveAttribute('data-page', '2');
  await action(page, 'Сохранить страницу').click();
  await expect(page.locator('.of-feedback')).toContainText('страницу 2');
  await fits(page);
  await a11y(page, '.of-page');
  await action(page, 'Закрыть файл').click();
  await action(page, 'Закрыть полку').click();
  await page.getByLabel('Локальный пароль').fill('Ошибочный пароль');
  await action(page, 'Открыть полку').click();
  await expect(page.locator('.of-feedback')).toContainText('не подошёл');
  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.of-banner')).toContainText('Без сети');
    await page.getByLabel('Локальный пароль').fill(password);
    await action(page, 'Открыть полку').click();
    await action(page, 'Читать').click();
    await expect(page.locator('.of-sheet canvas')).toHaveAttribute('data-page', '2', { timeout: 15000 });
    await action(page, 'Закрыть файл').click();
    await action(page, 'Слушать').click();
    await expect
      .poll(() => page.locator('.of-view audio').evaluate((node: HTMLAudioElement) => node.duration))
      .toBeGreaterThan(0.1);
    await action(page, 'Закрыть файл').click();
    await page.locator('.of-item').first().getByRole('button', { name: 'Удалить' }).click();
    await action(page, 'Подтвердить удаление').click();
    await expect(page.locator('.of-item')).toHaveCount(1);
  } finally {
    await context.setOffline(false);
  }
  await page.getByText('Управление данными', { exact: true }).click();
  await action(page, 'Очистить полку и кеш').click();
  await action(page, 'Удалить все локальные копии').click();
  await expect(action(page, 'Подготовить приложение')).toBeVisible();
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
  expect(leak).toEqual([]);
});
test('Полка · 114 изданий на выбор, личная копия и отсутствие материалов в кеше приложения', async ({
  page,
}) => {
  await prepare(page);
  await expect(field(page, 'Издание').locator('option')).toHaveCount(114);
  await field(page, 'Издание').selectOption({ label: 'P42 · Как писать свою музыку' });
  await expect(field(page, 'Материал')).toHaveValue('book');
  await action(page, 'На полку').click();
  await expect(page.locator('.of-item')).toContainText('Как писать свою музыку');
  const paths = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const key of await caches.keys())
      for (const req of await (await caches.open(key)).keys()) urls.push(new URL(req.url).pathname);
    return urls;
  });
  expect(paths.length).toBeGreaterThan(8);
  expect(paths).toContain(offline);
  expect(paths.join(' ')).not.toMatch(/\/api\/|\.pdf|\.wav|\.zip|\/read\/|\/library\/|\/school\/studio/);
  const raw = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const req = indexedDB.open('dm.offline.files.v1');
      req.onsuccess = () => ok(req.result);
      req.onerror = () => no();
    });
    const scan = (name: string) =>
      new Promise<string>((ok, no) => {
        const request = db.transaction(name).objectStore(name).getAll();
        request.onsuccess = () => {
          const data = request.result[0];
          const bytes = data.data ?? data.meta?.data;
          ok(JSON.stringify(data) + ' ' + (bytes ? new TextDecoder().decode(bytes.slice(0, 150)) : ''));
        };
        request.onerror = () => no();
      });
    const result = await Promise.all(['header', 'index', 'files'].map(scan));
    db.close();
    return [result.join(' '), JSON.stringify(localStorage)].join(' ');
  });
  expect(raw).not.toContain(password);
  expect(raw).not.toContain('%PDF');
  expect(raw).not.toContain('Как писать свою музыку');
  await action(page, 'Читать').click();
  await expect(page.locator('.of-sheet canvas')).toHaveAttribute('data-page', '1', { timeout: 15000 });
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('.of-view')).toHaveCount(0);
  await expect(action(page, 'Открыть полку')).toBeVisible();
});

test('Помощник останавливает ожидание, оставляет текст и принимает следующий вопрос', async ({ page }) => {
  let send!: () => void;
  const gate = new Promise<void>((resolve) => {
    send = resolve;
  });
  let requests = 0;
  await page.route('**/api/school/coach', async (route) => {
    if (++requests === 1) {
      await gate;
      await route.fulfill({ json: { card: { title: 'Старый ответ' }, also: [] } });
    } else await route.continue();
  });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/school/coach/');
  await action(page, 'Как держать медиатор?').click();
  await expect.poll(() => requests).toBe(1);
  await fits(page);
  await action(page, 'Остановить поиск').click();
  const field = page.locator('[name="question"]');
  await expect(field).toHaveValue('Как держать медиатор?');
  await expect(action(page, 'Найти ответ ↗')).toBeEnabled();
  await field.fill('Что такое октава?');
  await field.press('Enter');
  const heading = page.locator('.co-result h2');
  await expect(heading).toHaveText('Октава');
  send();
  await page.unrouteAll({ behavior: 'wait' });
  expect(requests).toBe(2);
  await expect(heading).toHaveText('Октава');
});
