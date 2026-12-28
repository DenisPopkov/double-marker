import { expect, test, type Page } from '@playwright/test';
import { editions, sku } from '../../src/data/catalog';
const path = '/school/practice/?book=p01&chapter=1&clip=lab1';
const action = (page: Page, label: string) => page.getByRole('button', { name: label, exact: true });
async function fits(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThan(2);
}
test('Репетиция · изменение границ фразы и ответ в другом темпе', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const requests: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/audio/lab1.wav')) requests.push(r.url());
  });
  const response = await page.goto(path);
  expect(response?.headers()['permissions-policy']).toContain('microphone=(self)');
  await expect(page.locator('.rp-cell')).toHaveCount(6);
  const books = page.getByLabel('Книга', { exact: true }).locator('option');
  await expect(books).toHaveCount(100);
  expect(await books.evaluateAll((choices) => choices.map((o) => (o as HTMLOptionElement).value))).toEqual(
    editions.map(sku),
  );
  await fits(page);
  await page.locator('.rp-cell').nth(1).click();
  await action(page, 'А · Начало').click();
  await page.locator('.rp-cell').nth(2).click();
  await action(page, 'Б · Конец').click();
  await expect(page.locator('.rp-cell[data-inside=true]')).toHaveCount(2);
  await page.getByRole('combobox', { name: 'Отсчёт', exact: true }).selectOption('0');
  await page.getByRole('combobox', { name: 'Повторы', exact: true }).selectOption('4');
  await page.getByLabel('Шаг темпа').selectOption('4');
  await page.getByLabel(/Через сколько/).selectOption('1');
  await page.getByText('Чередовать образец и мою игру').click();
  await action(page, '▶ Играть').click();
  await expect(page.locator('.rp-sign')).toContainText('Ваша очередь');
  await expect(page.locator('.rp-player-note')).toContainText('Готово', { timeout: 20000 });
  expect(requests.length).toBe(2);
  await action(page, 'На весь экран').click();
  await expect(page.locator('.rp-full')).toBeVisible();
  await action(page, 'Свернуть').click();
  await action(page, 'Вся фраза').click();
  await action(page, 'Записать план в журнал').click();
  await page.goto('/school/#results');
  await expect(page.locator('.dm-reports')).toContainText('P01 · 01-L01');
  await fits(page);
  expect(errors).toEqual([]);
});
test('Репетиция · аудиофайл, сравнение, экспорт, хранение и удаление дублей без отправки', async ({ page }) => {
  await page.goto(path);
  await page.getByRole('combobox', { name: 'Отсчёт', exact: true }).selectOption('0');
  await page.getByRole('combobox', { name: 'Повторы', exact: true }).selectOption('1');
  const content = await page.request.get('/api/editions/p01/chapters/1/audio/lab1.wav');
  expect(content.ok()).toBe(true);
  const wave = { name: 'test.wav', mimeType: 'audio/wav', buffer: await content.body() };
  const network: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && (r.postDataBuffer()?.length || 0) > 5000) network.push(r.url());
  });
  const input = page.locator('.tk-upload input');
  await input.setInputFiles(wave);
  await expect(page.locator('.tk-numbers')).toContainText('100%');
  await action(page, 'Записать оценку в журнал').click();
  await expect(page.locator('.tk-analysis')).toContainText('сохранён в кабинете');
  await page.getByLabel('Название дубля').fill('Контрольная попытка');
  await action(page, 'Сохранить на устройстве').click();
  await expect(page.locator('.tk-library')).toContainText('Контрольная попытка');
  await action(page, 'Дубль Б').click();
  await input.setInputFiles(wave);
  await action(page, 'Слушать А').click();
  await action(page, 'Слушать Б').click();
  await action(page, 'Остановить сравнение').click();
  const result = page.waitForEvent('download');
  await action(page, 'Скачать WAV').click();
  expect((await result).suggestedFilename()).toBe('take-b.wav');
  await page.reload();
  await page.locator('.tk-library summary').click();
  await action(page, 'В слот А').click();
  await expect(page.getByLabel('Название дубля')).toHaveValue('Контрольная попытка');
  await action(page, 'Удалить').click();
  await action(page, 'Удалить с устройства').click();
  await expect(page.locator('.tk-library')).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 680 });
  await fits(page);
  expect(network).toEqual([]);
});
test('Репетиция · прямая ссылка на P41 и переход из читалки', async ({ page }) => {
  await page.goto('/school/practice/?book=p41');
  await expect(page.locator('.rp-top')).toContainText('P41');
  await expect(page.locator('.rp-cell').first()).toBeVisible();
  await page.goto('/read/odna-nota/?chapter=1');
  const link = page.locator('.ac-practice-link:visible').first();
  await expect(link).toHaveAttribute('href', /school\/practice\/\?book=p01/);
  await link.click();
  await expect(page.locator('.rp-cell').first()).toBeVisible();
  await page.getByLabel('Книга', { exact: true }).selectOption('p41');
  await expect(page.locator('.rp-head span')).toHaveCount(8);
  await expect(page.locator('.rp-top')).toContainText('P41');
  await page.setViewportSize({ width: 768, height: 880 });
  await fits(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await fits(page);
});
test('Репетиция · тестовый вход через AudioWorklet закрывается после остановки', async ({ page }) => {
  await page.addInitScript(() => {
    // The browser never opens a physical device. Synthesize a local test signal.
    Object.defineProperty(Object.getPrototypeOf(navigator.mediaDevices), 'getUserMedia', {
      value: async () => {
        const ctx = new AudioContext(),
          dest = ctx.createMediaStreamDestination(),
          osc = ctx.createOscillator();
        osc.frequency.value = 220;
        osc.connect(dest);
        osc.start();
        await ctx.resume();
        // Keep a reference to the stream. WebKit may replace a track wrapper.
        const probe = () => {
          const state = dest.stream.getAudioTracks()[0].readyState;
          document.documentElement.dataset.mic = state;
          if (state === 'live') setTimeout(probe, 50);
          else void ctx.close();
        };
        probe();
        return dest.stream;
      },
    });
  });
  await page.goto(path);
  await page.getByRole('combobox', { name: 'Отсчёт', exact: true }).selectOption('0');
  await page.getByRole('combobox', { name: 'Повторы', exact: true }).selectOption('1');
  await action(page, '● Записать А').click();
  await expect(page.locator('html')).toHaveAttribute('data-mic', 'live');
  await expect(action(page, 'Завершить дубль')).toBeEnabled();
  await expect(page.locator('.tk-audio audio')).toHaveCount(1, { timeout: 18000 });
  await expect(page.locator('html')).toHaveAttribute('data-mic', 'ended');
});
