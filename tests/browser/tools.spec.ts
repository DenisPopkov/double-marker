import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { questions } from '../../src/music/diagnostic';
import { tools } from '../../src/data/tools';

const correct = questions.map((q) => q.correct);

declare global {
  interface Window {
    musicClock: number;
    musicStarted: AudioBufferSourceNode[];
  }
}

async function open(page: Page, path: string) {
  const response = await page.goto(path);
  // WebKit can revalidate the same document on the second viewport pass.
  expect([200, 304], path).toContain(response?.status());
  await expect(page).toHaveURL((url) => url.pathname === path.split('?')[0]);
  await expect(page.locator('main astro-island[ssr]')).toHaveCount(0);
  await expect(page.locator('main h1')).toBeVisible();
}

async function silentAudio(page: Page) {
  await page.addInitScript(() => {
    window.musicClock = 0;
    window.musicStarted = [];
    class Renderer extends OfflineAudioContext {
      constructor() {
        super(1, 8 * 22050, 22050);
      }
      override get currentTime() {
        return window.musicClock;
      }
      override async resume() {}
      async close() {}
      override createBufferSource() {
        const source = super.createBufferSource();
        window.musicStarted.push(source);
        return source;
      }
    }
    Object.defineProperty(window, 'AudioContext', { value: Renderer });
  });
}

async function checkAccessibility(page: Page) {
  const issues = await new AxeBuilder({ page }).include('main').analyze();
  expect(issues.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])).toEqual([]);
}

test('навигация по инструментам, 320 и 1440 пикселей, клавиатура и доступные имена', async ({
  page,
  browserName,
}) => {
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(String(error)));
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 812 });
    for (const tool of tools) {
      await open(page, tool.href);
      await page.evaluate(() => document.fonts.ready);
      if (tool.href === '/tools/') {
        for (const item of tools.slice(1))
          await expect(page.locator('main a[href="' + item.href + '"]')).toHaveCount(1);
      } else if (tool.href !== '/diagnostic/') {
        await expect(page.locator('.mt-guide a[href^="/lessons/"]')).toHaveCount(1);
        await expect(page.locator('.mt-guide a[href^="/books/"]')).toHaveCount(1);
        await expect(page.locator('.mt-practice')).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth), tool.href).toBeLessThanOrEqual(
        width,
      );
      if (browserName === 'chromium' && width === 320) await checkAccessibility(page);
    }
  }
  expect(failures).toEqual([]);
});

test('определение по струнам, обращение, неоднозначность и клавиатура до 22-го лада', async ({ page }) => {
  await open(page, '/tools/chord-finder/?shape=xxxxxx');
  const title = page.locator('.mt-result h2');
  const key = (s: number, f: number) => page.locator('button[data-string="' + s + '"][data-fret="' + f + '"]');
  await expect(title).toHaveText('Все струны заглушены');
  await key(5, 3).click();
  await expect(title).toHaveText('Пока одна нота');
  for (const [s, f] of [
    [4, 2],
    [3, 0],
    [2, 1],
    [1, 0],
  ])
    await key(s, f).click();
  await expect(title).toHaveText('C');
  await key(6, 0).click();
  await expect(title).toHaveText('C/E');
  await expect(page.locator('.mt-type')).toContainText('Первое обращение');
  await key(6, -1).click();
  await expect(title).toHaveText('C');
  const examples = page.locator('.mt-examples');
  for (const name of ['Am', 'C', 'Em', 'Fmaj7', 'Asus4', 'E7', 'Cadd9', 'Dsus2']) {
    await examples.getByRole('button', { name, exact: true }).click();
    await expect(title).toHaveText(name);
  }
  await page.getByRole('button', { name: 'Asus4/D', exact: true }).click();
  await expect(title).toHaveText('Asus4/D');
  await key(1, 0).focus();
  await page.keyboard.press('End');
  await expect(key(1, 22)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(key(1, 22)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(key(2, 22)).toBeFocused();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(key(2, -1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.mt-grid button[tabindex="0"]')).toHaveCount(1);
});

test('конструктор показывает настоящие схемы и передаёт выбранные лады в определитель', async ({ page }) => {
  await open(page, '/tools/chord-builder/?root=F&type=maj7');
  const name = page.locator('.mt-result h2');
  await expect(name).toHaveText('Fmaj7');
  await expect(page.locator('.mt-slips button')).toHaveCount(6);
  await expect(page.locator('.mt-slips button').first()).toContainText('× × 3 2 1 0');
  await expect(page.locator('.mt-slips button').nth(1)).toContainText('Закрытая');
  await page.getByRole('combobox', { name: 'Позиция' }).selectOption('closed');
  await page.getByRole('combobox', { name: 'Нота в басу' }).selectOption('5');
  await expect(name).toHaveText('Fmaj7/C');
  await expect(page.locator('.mt-slips button').filter({ hasText: 'Открытая' })).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Все позиции этих нот' }).check();
  await expect(page.locator('.mt-pin[data-kind="ghost"]').first()).toBeVisible();
  await page.locator('.mt-slips button').nth(1).click();
  const chosen = await page.locator('.mt-slips [aria-pressed=true] small').innerText();
  await page.locator('.mt-details summary').click();
  await expect(page.locator('.mt-details tbody')).toContainText('большая септима');
  await page.getByRole('link', { name: /Изменить на грифе/ }).click();
  await expect(page).toHaveURL(/\/tools\/chord-finder\/\?shape=/);
  await expect(name).toHaveText('Fmaj7/C');
  expect((await page.locator('.mt-stringlist b').allTextContents()).join(' ')).toBe(chosen);
});

test('классический мелодический минор меняет спуск, метки и фактическую высоту ноты', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, '/tools/scales/?root=A&scale=melodic&position=5');
  const names = page.locator('.mt-tones strong');
  await expect(names).toHaveText(['A', 'B', 'C', 'D', 'E', 'F♯', 'G♯']);
  await page.getByRole('combobox', { name: 'Направление' }).selectOption('down');
  await expect(names).toHaveText(['A', 'G', 'F', 'E', 'D', 'C', 'B']);
  await page.getByRole('combobox', { name: 'Метки на грифе' }).selectOption('degrees');
  const c = page.locator('[data-string="1"][data-fret="8"]');
  await expect(c).toHaveText('♭3');
  await c.click();
  await expect(page.locator('.mt-note')).toContainText('C5');
  await page.locator('[data-string="1"][data-fret="6"]').click();
  await expect(page.locator('.mt-note')).toContainText('Вне гаммы');
  await page.getByRole('combobox', { name: 'Диапазон ладов' }).selectOption('18');
  await expect(page.locator('[data-fret="22"]')).toHaveCount(6);
  await page.getByRole('combobox', { name: 'Гамма или лад' }).selectOption('dorian');
  await expect(names).toHaveText(['A', 'G', 'F♯', 'E', 'D', 'C', 'B']);
});

test('написание меняет название тритона, перенос сохраняет ноты вместе с октавами', async ({ page }) => {
  await open(page, '/tools/intervals/?from=5-3&to=4-4&second=Gb');
  const title = page.locator('.mt-interval-title');
  await expect(title).toHaveText('уменьшённая квинта');
  await expect(page.locator('.mt-result .mt-type')).toContainText('Полутонов 6');
  await expect(page.locator('.mt-pitches b')).toHaveText(['C3', 'G♭3']);
  await page
    .getByRole('group', { name: 'Звук 2' })
    .getByRole('combobox', { name: 'Написание' })
    .selectOption('F♯');
  await expect(title).toHaveText('увеличенная кварта');
  await page.locator('.mt-alternatives button').first().click();
  await expect(page.locator('.mt-pitches b')).toHaveText(['C3', 'F♯3']);
  await page.getByRole('combobox', { name: 'Диапазон ладов' }).selectOption('1');
  await page.locator('[data-string="3"][data-fret="2"]').click();
  await page.locator('[data-string="2"][data-fret="5"]').click();
  await expect(title).toHaveText('чистая квинта');
  await expect(page.locator('.mt-pitches')).toContainText('220,00 Гц');
  await page.locator('[data-string="2"][data-fret="5"]').click();
  await expect(title).toHaveText('чистая прима');
  await expect(page.locator('.mt-attention')).toContainText('одном ладу');
});

test('ритм синхронизирован с аудиочасами, тремя нотами триоли и повтором', async ({ page }) => {
  await silentAudio(page);
  await open(page, '/tools/rhythm/?meter=4/4&value=triplet&bpm=60');
  await expect(page.locator('.mt-event')).toHaveCount(12);
  await expect(page.locator('.mt-triplet')).toHaveCount(4);
  expect(await page.evaluate(() => window.musicStarted.length)).toBe(0);
  await page.getByRole('checkbox', { name: 'Повтор' }).check();
  await page.getByRole('button', { name: 'Пуск' }).click();
  await expect.poll(() => page.evaluate(() => window.musicStarted.length)).toBe(1);
  expect(await page.evaluate(() => window.musicStarted[0].buffer?.duration)).toBeCloseTo(4);
  const active = page.locator('.mt-event[aria-pressed=true]');
  for (const [clock, index] of [
    [0.04, 1],
    [0.36, 2],
    [0.74, 3],
    [1.1, 4],
    [3.9, 12],
    [4.1, 1],
  ]) {
    await page.evaluate((t) => (window.musicClock = t), clock);
    await expect(active).toHaveAttribute('aria-label', new RegExp('^' + index + '\\.'));
  }
  const tempo = page.getByRole('slider', { name: 'Темп метронома' });
  await tempo.press('End');
  await expect(tempo).toHaveValue('200');
  await expect.poll(() => page.evaluate(() => window.musicStarted.at(-1)?.buffer?.duration)).toBeCloseTo(1.2);
  await page.getByRole('button', { name: 'Стоп' }).click();
  await expect(page.getByRole('button', { name: 'Пуск' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('combobox', { name: 'Размер' }).selectOption('6/8');
  await page.getByRole('button', { name: 'Четверть с точкой', exact: true }).click();
  await expect(page.locator('.mt-event')).toHaveCount(2);
  await expect(page.locator('.mt-time')).toHaveText('0,3 с');
});

test('собственный такт не переполняется, пауза без цифры и тихий режим при недоступном аудио', async ({
  page,
}) => {
  await page.addInitScript(() => Object.defineProperty(window, 'AudioContext', { value: undefined }));
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page, '/tools/rhythm/');
  await page.getByRole('button', { name: 'Свой такт' }).click();
  const palette = page.locator('.mt-values');
  const start = page.getByRole('button', { name: 'Пуск' });
  await expect(start).toBeDisabled();
  await palette.getByRole('button', { name: 'Половинная', exact: true }).click();
  await expect(palette.getByRole('button', { name: 'Целая' })).toBeDisabled();
  await palette.getByRole('button', { name: 'Четвертная пауза' }).click();
  await palette.getByRole('button', { name: 'Триоль восьмыми' }).click();
  await expect(page.locator('.mt-event')).toHaveCount(5);
  await expect(page.locator('.mt-event svg text')).toHaveCount(4);
  await expect(page.locator('.mt-event[data-rest]')).toHaveCount(1);
  await expect(palette.locator('button:enabled')).toHaveCount(0);
  await start.click();
  await expect(page.locator('.mt-attention')).toContainText('не смог включить звук');
  await page.getByRole('button', { name: 'Убрать последний' }).click();
  await expect(start).toBeDisabled();
  await expect(page.locator('.mt-event')).toHaveCount(2);
  await page.getByRole('button', { name: 'Очистить' }).click();
  await expect(page.locator('.mt-event')).toHaveCount(0);
});

test('самопроверка работает локально и не отправляет ответы на сервер', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (req) => {
    if (!['HEAD', 'GET'].includes(req.method())) sent.push(req.url());
  });
  await open(page, '/tools/chord-finder/');
  expect(sent).toEqual([]);
  const practice = page.locator('.mt-practice');
  await practice.getByRole('button', { name: 'A', exact: true }).click();
  await expect(practice).toContainText('Попробуйте ещё раз');
  await practice.getByRole('button', { name: 'Am', exact: true }).click();
  await expect(practice).toContainText('Верно.');
  await practice.getByRole('button', { name: /Другой вопрос/ }).click();
  await practice.getByRole('button', { name: 'C/G', exact: true }).click();
  expect(sent).toEqual([]);
});

test('все ответы верны, возврат, восстановление вкладки, честные 100 процентов и новый тест', async ({
  page,
  browserName,
}) => {
  const sent: string[] = [];
  page.on('request', (req) => {
    if (!['HEAD', 'GET'].includes(req.method())) sent.push(req.url());
  });
  await page.setViewportSize({ width: 390, height: 850 });
  await open(page, '/diagnostic/');
  const form = page.locator('.mt-form');
  const next = form.getByRole('button', { name: /Дальше|Узнать результат/ });
  const options = form.getByRole('radio');
  await expect(next).toBeDisabled();
  await options.nth(0).check();
  await next.click();
  await form.getByRole('button', { name: /Назад/ }).click();
  await expect(options.nth(0)).toBeChecked();
  for (const [i, index] of correct.entries()) {
    await expect(form.locator('h2')).toHaveText(questions[i].ask);
    await options.nth(index).check();
    if (i === 6) {
      await page.reload();
      await expect(options.nth(index)).toBeChecked();
      await expect(form.locator('h2')).toHaveText(questions[i].ask);
    }
    await next.click();
  }
  await expect(page.locator('.mt-percent')).toHaveText('100%');
  await expect(page.locator('.mt-summary')).toContainText('Верно 16 из 16');
  await expect(page.locator('.mt-breakdown li')).toHaveCount(8);
  await expect(page.locator('.mt-program li')).toHaveCount(3);
  await expect(page.locator('.mt-review details')).toHaveCount(16);
  await expect(page.locator('main input[type="email"]')).toHaveCount(0);
  expect(sent).toEqual([]);
  if (browserName === 'chromium') await checkAccessibility(page);
  await page.reload();
  await expect(page.locator('.mt-percent')).toHaveText('100%');
  expect(sent).toHaveLength(0);
  await page.getByRole('button', { name: /Пройти ещё раз/ }).click();
  await expect(next).toBeDisabled();
  await expect(page.locator('.mt-meter')).toHaveAttribute('aria-valuenow', '0');
});

test('разбор ошибки и точные упражнения для темы с пробелом', async ({ page }) => {
  const answers = correct.map((answer, i) => (i === 15 ? (answer + 1) % 4 : answer));
  await page.addInitScript((data) => sessionStorage.setItem('dm.diagnostic.v1', JSON.stringify(data)), {
    answers,
    index: 15,
    done: false,
  });
  await open(page, '/diagnostic/');
  await page.getByRole('button', { name: /Узнать результат/ }).click();
  await expect(page.locator('.mt-percent')).toHaveText('94%');
  await expect(page.locator('.mt-program li')).toHaveCount(1);
  await expect(page.locator('.mt-program li a').nth(0)).toHaveAttribute('href', '/lessons/harmony-09/');
  await expect(page.locator('.mt-program li a').nth(1)).toHaveAttribute(
    'href',
    '/tools/chord-builder/?root=D&type=7',
  );
  await page.locator('.mt-review summary').last().click();
  await expect(page.locator('.mt-review details[open]')).toContainText('Побочная доминанта к G');
});

test('одиночные ноты и аккорды запускаются по нажатию, новый звук останавливает предыдущий', async ({
  page,
}) => {
  await silentAudio(page);
  await open(page, '/tools/intervals/');
  const voices = page.locator('.mt-result .mt-listen');
  expect(await page.evaluate(() => window.musicStarted.length)).toBe(0);
  await voices.first().click();
  await expect(voices.first()).toHaveAttribute('aria-pressed', 'true');
  await voices.nth(1).click();
  await expect(voices.first()).toHaveAttribute('aria-pressed', 'false');
  await expect(voices.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await voices.last().click();
  await expect(voices.nth(1)).toHaveAttribute('aria-pressed', 'false');
  await expect(voices.last()).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => window.musicStarted.length)).toBe(3);
  await page.locator('[data-string="4"][data-fret="4"]').click();
  await expect(voices.last()).toHaveAttribute('aria-pressed', 'false');
  await open(page, '/tools/chord-builder/');
  expect(await page.evaluate(() => window.musicStarted.length)).toBe(0);
  await voices.first().click();
  await expect.poll(() => page.evaluate(() => window.musicStarted[0]?.buffer?.duration)).toBeCloseTo(2.35);
  await page.locator('.mt-slips button').nth(1).click();
  await expect(voices.first()).toHaveAttribute('aria-pressed', 'false');
});
