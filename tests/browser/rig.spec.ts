import { test, expect, type Page } from '@playwright/test';
import { rigAudio } from '../../server/school/rig-source';
import { factory } from '../../src/music/rig';
import { writePreset } from '../../src/music/rig-presets';

async function lab(page: Page) {
  await page.goto('/school/rig/');
  const rig = page.locator('astro-island:not([ssr]) .dm-rig');
  await expect(rig).toBeVisible();
  return { rig, button: (name: string) => rig.getByRole('button', { name, exact: true }) };
}

test('Сравнение A/B без подсказок, слепая перестановка и тренировка слуха', async ({ page }) => {
  const sample = await page.request.get('/api/school/rig/direct/1.wav');
  expect(sample.status()).toBe(200);
  expect((await sample.body()).subarray(0, 4).toString()).toBe('RIFF');
  const urls: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/school/rig/')) urls.push(r.url());
  });
  const { rig, button } = await lab(page);
  expect(urls).toHaveLength(0);
  await button('Слушать').click();
  await expect(rig.getByText(/Поправка RMS/)).toBeVisible();
  expect(urls).toHaveLength(1);
  await button('B').click();
  await expect(rig.locator('.rig-bank select').first()).toHaveValue('1');
  await rig.locator('.rig-board select').first().selectOption('tremolo');
  await button('＋ Добавить').click();
  await expect(rig.locator('.rig-inspector h4')).toContainText('Тремоло');
  await button('← Раньше').click();
  await rig.locator('.rig-switch').first().click();
  await expect(rig.locator('.rig-switch').first()).toHaveAttribute('aria-pressed', 'false');
  await rig.locator('.rig-amp input[type=range]').first().press('ArrowRight');
  await rig.getByLabel('Гитара B').selectOption('nylon');
  await expect.poll(() => urls.some((url) => url.endsWith('/nylon/1.wav'))).toBe(true);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThan(2);
  }
  await button('Пауза').click();
  await button('Сравнить вслепую').click();
  await expect(button('A — это X')).toBeDisabled();
  await button('Слушать').click();
  await expect(rig.getByText('Переключитесь на второй вариант.')).toBeVisible();
  await button('Y').click();
  await button('A — это X').click();
  await expect(rig.locator('.rig-score')).toContainText('/ 1');
  await button('Угадай эффект').click();
  await expect(rig.locator('.rig-answers button:disabled')).toHaveCount(4);
  await button('Слушать').click();
  await expect(rig.getByText('Осталось послушать вход.')).toBeVisible();
  await button('Вход').click();
  await rig.locator('.rig-answers button').first().click();
  await expect(rig.locator('.rig-score')).toContainText('/ 1');
  await expect(rig.locator('.rig-answers button[data-state=good]')).toHaveCount(1);
  await button('Следующий раунд →').click();
  await expect(rig.locator('.rig-answers button:disabled')).toHaveCount(4);
  await button('К настройкам').click();
  await rig.getByLabel('Гитара B').selectOption('direct');
  await button('Копировать A → B').click();
  await button('Сравнить вслепую').click();
  await button('Слушать').click();
  await expect(rig.getByText(/Один канал молчит/)).toBeVisible();
  await expect(button('A — это X')).toBeDisabled();
});

test('Локальные WAV и IR звучат без запроса к серверу, в JSON сохраняется только пресет', async ({ page }) => {
  const { rig, button } = await lab(page);
  const traffic: string[] = [];
  page.on('request', (request) => {
    if (
      request.url().includes('/api/school/rig/') ||
      (request.method() !== 'GET' && request.method() !== 'HEAD')
    )
      traffic.push(request.url());
  });
  await rig
    .locator('input[type=file][accept*="mp3"]')
    .setInputFiles({ name: 'Мой.wav', mimeType: 'audio/wav', buffer: rigAudio('direct', 2) });
  await expect(rig.locator('.rig-file')).toContainText('Мой.wav');
  const wav = Buffer.from(rigAudio('direct', 1).subarray(0, 4844));
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.writeUInt32LE(wav.length - 44, 40);
  await rig
    .locator('.rig-cabinet input[type=file]')
    .setInputFiles({ name: 'Кабинет.wav', mimeType: 'audio/wav', buffer: wav });
  await expect(rig.locator('.rig-ir')).toContainText('Кабинет.wav');
  await button('Слушать').click();
  await expect(rig.getByText(/Поправка RMS/)).toBeVisible();
  await button('Пауза').click();
  await rig.locator('.rig-bank summary').click();
  const file = rig.locator('.rig-bank input[type=file]');
  const settings = writePreset({ name: factory[2].name, rig: factory[2].rig });
  await file.setInputFiles({
    name: 'settings.json',
    mimeType: 'application/json',
    buffer: Buffer.from(settings),
  });
  await expect(rig.locator('.rig-bank input[type=text]')).toHaveValue(factory[2].name);
  await button('Сохранить').click();
  await expect(rig.locator('.rig-bank [role=status]')).toContainText('сохранён');
  await file.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from(settings.replace('"rig":', '"url":"https://example.com", "rig":')),
  });
  await expect(rig.locator('.rig-bank [role=alert]')).toBeVisible();
  await expect(rig.locator('.rig-heading')).toContainText(factory[2].name);
  const saved = await page.evaluate(() => localStorage.getItem('dm.rig.bank.v1'));
  expect(JSON.parse(saved!)).toEqual([JSON.parse(settings).preset]);
  expect(traffic).toEqual([]);
});
