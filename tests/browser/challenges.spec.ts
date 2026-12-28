import { readFile } from 'node:fs/promises';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { challengeModes, challengeRound, roundPath, type RoundConfig } from '../../src/music/challenge';
import { practiceHistoryKey } from '../../src/music/history';
import { questions } from '../../src/music/diagnostic';

declare global {
  interface Window {
    practiceCopies: string[];
    practiceSends: number;
  }
}
test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.protocol === 'blob:' && u.origin === new URL(page.url()).origin) return route.continue();
    if (!['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) return route.abort();
    return route.continue();
  });
  await page.addInitScript(() => {
    window.practiceCopies = [];
    window.practiceSends = 0;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          window.practiceCopies.push(text);
        },
      },
    });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async () => {
        window.practiceSends++;
      },
    });
  });
});
const initial: RoundConfig = { mode: 'notes', level: 'basic', count: 5, seed: 3671 };

async function open(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.ok(), path).toBe(true);
  await expect(page.locator('main astro-island[ssr]')).toHaveCount(0);
  await expect(page.locator('main h1')).toBeVisible();
}
async function accessible(page: Page) {
  const result = await new AxeBuilder({ page }).include('main').analyze();
  expect(result.violations.map((r) => [r.id, r.nodes[0].target, r.nodes[0].failureSummary])).toEqual([]);
}
async function local(page: Page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]') as unknown[], practiceHistoryKey);
}
async function finish(page: Page, config: RoundConfig, miss: number, keyboard = false) {
  const prompts = challengeRound(config);
  await page.getByRole('button', { name: 'Начать тренировку →' }).click();
  for (const [i, row] of prompts.entries()) {
    const answers = page.locator('.cg-answers button');
    await expect(page.locator('.cg-question h2')).toHaveText(row.ask);
    await expect(page.locator('.cg-feedback')).toHaveCount(0);
    await expect(page.locator('[data-judgement]')).toHaveCount(0);
    await expect(page.locator('.cg-answers [title]')).toHaveCount(0);
    await expect(page.locator('.cg-question a')).toHaveCount(0);
    await expect(answers).toHaveCount(4);
    if (row.locate) {
      await expect(page.locator('.cg-stimulus svg.cg-plate')).toHaveCount(0);
      await expect(page.locator('.cg-find strong')).toHaveText(row.locate);
    } else if (row.point) {
      await expect(page.locator('.cg-stimulus svg.cg-plate')).toHaveCount(1);
      await expect(page.locator('.cg-find')).toHaveCount(0);
    }
    const correct = row.choices.indexOf(row.answer);
    const target = answers.nth(i < miss ? (correct + 1) % 4 : correct);
    if (keyboard) {
      await target.focus();
      await page.keyboard.press('Enter');
    } else await target.click();
    await expect(answers.nth(correct)).toHaveAttribute('data-judgement', 'right');
    await expect(page.locator('.cg-feedback')).toContainText(row.explain);
    await expect(page.locator('.cg-answers [aria-disabled="true"]')).toHaveCount(4);
    await expect(page.locator('.cg-feedback')).toBeFocused();
    if (keyboard) {
      await page.locator('.cg-feedback button').focus();
      await page.keyboard.press('Enter');
    } else await page.locator('.cg-feedback button').click();
  }
  await expect(page.locator('.cg-finish-score h2')).toHaveText(
    'Верно ' + (config.count - miss) + ' из ' + config.count,
  );
  await expect(page.locator('.cg-review details')).toHaveCount(config.count);
}
async function checkPNG(page: Page, info: TestInfo, topic: string) {
  const card = page.locator('.dm-card-maker');
  await expect(card.locator('.rc-preview')).toHaveCount(0);
  const downloads: string[] = [];
  page.on('download', (d) => downloads.push(d.suggestedFilename()));
  await card.getByRole('button', { name: 'Создать карточку PNG' }).click();
  const image = card.locator('.rc-preview');
  await expect(image).toBeVisible();
  await expect
    .poll(() =>
      image.evaluate((el) => [(el as HTMLImageElement).naturalWidth, (el as HTMLImageElement).naturalHeight]),
    )
    .toEqual([1080, 1350]);
  expect(downloads).toEqual([]);
  await image.screenshot({ path: info.outputPath(topic + '-preview.png'), animations: 'disabled' });
  const pending = page.waitForEvent('download');
  await card.getByRole('link', { name: 'Скачать PNG ↓' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(new RegExp('^dvoynaya-metka-' + topic + '-\\d+-of-\\d+\\.png$'));
  const output = info.outputPath(topic + '-card.png');
  await download.saveAs(output);
  const data = await readFile(output);
  expect(data.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(data.readUInt32BE(16)).toBe(1080);
  expect(data.readUInt32BE(20)).toBe(1350);
  expect(data.length).toBeGreaterThan(40000);
  expect(await page.evaluate(() => window.practiceSends)).toBe(0);
  expect(await page.evaluate(() => window.practiceCopies)).toEqual([]);
}

for (const [index, mode] of challengeModes.entries()) {
  test(
    'тренировка ' + mode + ' — разбор, статистика, карточка и работа без сетевой отправки',
    async ({ page, browserName }, info) => {
      const config: RoundConfig = {
        ...initial,
        mode,
        level: index === 0 ? 'basic' : 'plus',
        seed: 8103 + index,
      };
      const sent: string[] = [];
      page.on('request', (r) => {
        if (!['HEAD', 'GET'].includes(r.method())) sent.push(r.url());
      });
      await page.setViewportSize({ width: [320, 380, 432, 1130][index], height: 820 });
      await open(page, roundPath(config));
      expect(await local(page)).toEqual([]);
      await finish(page, config, index, index === 0);
      expect(sent).toEqual([]);
      expect(await local(page)).toEqual([
        { mode, level: config.level, total: 5, points: 5 - index, at: expect.any(Number) },
      ]);
      await expect(page.locator('.cg-group')).toHaveCount(1);
      await expect(page.locator('.cg-group b')).toHaveText('Точность ' + (100 - 20 * index) + '%');
      if (browserName === 'chromium' && mode === 'notes') await accessible(page);
      await checkPNG(page, info, mode);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        page.viewportSize()!.width,
      );
      await page.locator('.cg-review summary').first().click();
      await expect(page.locator('.cg-review details[open] a')).toHaveAttribute(
        'href',
        challengeRound(config)[0].link,
      );
      await page.locator('.dm-card-maker summary').first().click();
      const box = page.locator('.dm-card-maker .dm-copy').first();
      const copied = await box.locator('input').inputValue();
      expect(copied).toBe(new URL(roundPath(config) + '#result=' + (5 - index) + '-5', page.url()).href);
      await box.getByRole('button', { name: 'Копировать' }).click();
      expect(await page.evaluate(() => window.practiceCopies)).toEqual([copied]);
      expect(sent).toHaveLength(0);
    },
  );
}

test('чужой счёт не попадает в историю, ссылки воспроизводят те же вопросы, история очищается отдельно', async ({
  page,
  browserName,
}) => {
  const config: RoundConfig = { ...initial, mode: 'chords', level: 'plus' };
  const before = challengeRound(config)[0];
  await open(page, roundPath(config) + '#result=4-5');
  await expect(page.locator('.cg-shared')).toContainText('4 / 5');
  expect(await local(page)).toEqual([]);
  await page.locator('.cg-shared button').click();
  await expect(page.locator('.cg-grip small')).toHaveText(before.shape!.map((f) => f ?? '×').join(' '));
  if (browserName === 'chromium') await accessible(page);
  await page.getByRole('button', { name: 'Выйти' }).click();
  expect(await local(page)).toEqual([]);
  await finish(page, config, 1);
  await page.getByRole('button', { name: 'Повторить те же' }).click();
  await expect(page.locator('.cg-grip small')).toHaveText(before.shape!.map((f) => f ?? '×').join(' '));
  await page.getByRole('button', { name: 'Выйти' }).click();
  await page.reload();
  await expect(page.locator('.cg-history')).toContainText('Точность 80%');
  await page.evaluate(() => localStorage.setItem('fixture', 'retained'));
  await page.getByRole('button', { name: 'Очистить историю' }).click();
  await page.getByRole('button', { name: 'Оставить' }).click();
  expect(await local(page)).toHaveLength(1);
  await page.getByRole('button', { name: 'Очистить историю' }).click();
  await page.getByRole('button', { name: 'Удалить историю' }).click();
  expect(await local(page)).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('fixture'))).toBe('retained');
  await expect(page.locator('.cg-no-data')).toBeVisible();
});

test('диагностика создаёт PNG и одну запись, восстановление вкладки не дублирует попытку', async ({
  page,
  browserName,
}, info) => {
  await page.addInitScript(
    (data) => {
      if (!sessionStorage.getItem('dm.diagnostic.v1'))
        sessionStorage.setItem('dm.diagnostic.v1', JSON.stringify(data));
    },
    {
      answers: questions.map((q) => q.correct),
      index: questions.length - 1,
      done: false,
    },
  );
  await open(page, '/diagnostic/');
  await page.getByRole('button', { name: 'Узнать результат →' }).click();
  await expect(page.locator('.mt-percent')).toHaveText('100%');
  expect(await local(page)).toEqual([
    { mode: 'diagnostic', level: 'basic', total: 16, points: 16, at: expect.any(Number) },
  ]);
  await checkPNG(page, info, 'diagnostic');
  await page.reload();
  await expect(page.locator('.mt-percent')).toHaveText('100%');
  expect(await local(page)).toHaveLength(1);
  if (browserName === 'chromium') await accessible(page);
  await page.locator('.dm-card-maker summary').first().click();
  const share = await page.locator('.dm-card-maker input').first().inputValue();
  expect(share.endsWith('/challenges/?mode=diagnostic#result=16-16')).toBe(true);
  await open(page, share);
  await expect(page.locator('.cg-shared')).toContainText('16 / 16');
  await expect(page.locator('.cg-shared a')).toHaveAttribute('href', '/diagnostic/');
  await expect(page.locator('.cg-group h3')).toHaveText('Проверка знаний');
  expect(await local(page)).toHaveLength(1);
});

test('при отказе в доступе к хранилищу и буферу обмена можно скачать PNG и скопировать ссылку вручную', async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
    });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  });
  await open(page, roundPath(initial));
  await expect(page.locator('#history')).toContainText('Хранилище браузера недоступно');
  await finish(page, initial, 1);
  await checkPNG(page, info, 'notes');
  await page.locator('.dm-card-maker summary').last().click();
  const box = page.locator('.dm-card-maker .dm-copy').last();
  await box.getByRole('button', { name: 'Копировать' }).click();
  await expect(box).toContainText('Скопируйте выделенную ссылку');
  await expect(box.locator('input')).toBeFocused();
  const selection = await box.locator('input').evaluate((el) => {
    const input = el as HTMLInputElement;
    return input.value.slice(input.selectionStart!, input.selectionEnd!);
  });
  expect(selection).toEqual(new URL(roundPath(initial), page.url()).href);
});
