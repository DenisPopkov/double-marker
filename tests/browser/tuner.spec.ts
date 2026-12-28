import { expect, test, type Page } from '@playwright/test';
import { reportKey } from '../../src/school/tool-report';

function wave(hz: number) {
  const rate = 24000,
    count = 2 * rate;
  const b = Buffer.alloc(44 + count * 2);
  b.write('RIFF');
  b.writeUInt32LE(b.length - 8, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(2 * rate, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(2 * count, 40);
  for (let i = 0; i < count; i++)
    b.writeInt16LE(Math.round(7600 * Math.sin((2 * Math.PI * i * hz) / rate)), 44 + i * 2);
  return b;
}
async function open(page: Page, query = '') {
  await page.goto('/school/tuner/' + query);
  await expect(page.locator('main astro-island[ssr]')).toHaveCount(0);
  const lab = page.locator('.tn-lab');
  await expect(lab.getByRole('heading', { level: 1 })).toContainText('Гитарный');
  return {
    lab,
    button: (name: string) => lab.getByRole('button', { name, exact: true }),
    feedback: lab.getByTestId('tuner-feedback'),
  };
}

test('Тюнер · бенд по ссылке, несколько строев и демо на телефоне', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const { lab, button, feedback } = await open(page, '?mode=bend');
  await expect(button('Бенд')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.locator('.tn-aim')).toContainText('D4 → D♯4');
  await lab.getByLabel('Подтяжка').selectOption('2');
  await expect(lab.locator('.tn-aim')).toContainText('D4 → E4');
  await button('С ошибкой').click();
  await expect(feedback).toContainText('Ниже вершины');
  await expect(lab.getByTestId('pitch-trace')).toHaveAttribute('d', /L/);
  await button('Точно').click();
  await expect(feedback).toContainText('Бенд в цель');
  await expect(button('Сохранить результат')).toHaveCount(0);
  await button('Тюнер').click();
  await button('8').click();
  await button('Струна 8 F♯1').click();
  await expect(lab.locator('.tn-aim')).toContainText('46,25 Гц');
  await lab.getByLabel('Строй', { exact: true }).selectOption('3');
  await expect(lab.locator('.tn-aim')).toContainText('E1');
  await button('7').click();
  await expect(button('Струна 7 B1')).toBeVisible();
  await button('4 · бас').click();
  await expect(button('Струна 4 E1')).toBeVisible();
  await button('Стабильность').click();
  await lab.getByLabel('Удержание').selectOption('3');
  await expect(feedback).toContainText('Ровно до конца');
  await button('С ошибкой').click();
  await expect(feedback).toContainText('Удержите высоту');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('Тюнер · локальный WAV, прослушивание, явное сохранение только оценки', async ({ page }) => {
  const { lab, button, feedback } = await open(page);
  const traffic: string[] = [];
  page.on('request', (req) => {
    if (!['GET', 'HEAD'].includes(req.method()) || req.url().includes('проверка.wav'))
      traffic.push(req.method());
  });
  const reports = () =>
    page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k) ?? '[]') as { score: number; tool: string }[],
      reportKey,
    );
  const start = await reports();
  const input = lab.locator('input[type=file]');
  await input.setInputFiles({ name: 'проверка.wav', mimeType: 'audio/wav', buffer: wave(110) });
  await expect(feedback).toContainText('Точно в цель');
  await expect(lab.getByTestId('tuner-note')).toHaveText('A2');
  await button('Слушать запись').click();
  await button('Пауза').click();
  await lab.getByLabel('A4, Гц').fill('442');
  await lab.getByLabel('A4, Гц').press('Enter');
  await expect(feedback).toContainText('Ниже цели');
  await button('Сбросить до 440').click();
  await expect(feedback).toContainText('Точно в цель');
  expect(await reports()).toEqual(start);
  await button('Сохранить результат').click();
  await expect(button('Результат сохранён')).toBeDisabled();
  const latest = (await reports()).at(-1)!;
  expect(latest).toMatchObject({ score: 100, tool: 'tuner' });
  expect(Object.keys(latest).sort()).toEqual(['at', 'detail', 'exercise', 'score', 'tool']);
  expect(JSON.stringify(latest)).not.toContain('проверка.wav');
  await button('Удалить запись').click();
  await expect(feedback).toHaveCount(0);
  await input.setInputFiles({ name: 'bad.wav', mimeType: 'audio/wav', buffer: Buffer.from('no PCM') });
  await expect(lab.getByRole('alert')).toBeVisible();
  expect(traffic).toEqual([]);
});

test('Тюнер · подменный звуковой вход, повторный запуск и остановка при скрытии', async ({ page }) => {
  // Only a synthesized A2 is routed to the test input. Never ask for the OS device.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async () => {
          const ctx = new AudioContext();
          await ctx.resume();
          const sine = ctx.createOscillator(),
            level = ctx.createGain(),
            out = ctx.createMediaStreamDestination();
          sine.frequency.value = 110;
          level.gain.value = 0.14;
          sine.connect(level).connect(out);
          sine.start();
          const track = out.stream.getAudioTracks()[0]!,
            stop = track.stop.bind(track);
          track.stop = () => {
            stop();
            sine.stop();
            void ctx.close();
            const root = document.documentElement;
            root.dataset.tunerStops = String(Number(root.dataset.tunerStops ?? 0) + 1);
          };
          return out.stream;
        },
      },
    });
  });
  const { lab, button, feedback } = await open(page);
  await button('Включить микрофон').click();
  await expect(lab.locator('.tn-reading')).toContainText('В пределах цели');
  await expect(lab.locator('.tn-meta')).toContainText(/Запись · [1-9]/);
  await button('Остановить').click();
  await expect(feedback).toContainText('Точно в цель');
  await expect(page.locator('html')).toHaveAttribute('data-tuner-stops', '1');
  await button('Включить микрофон').click();
  await expect(button('Остановить')).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('html')).toHaveAttribute('data-tuner-stops', '2');
  await expect(button('Включить микрофон')).toBeEnabled();
});

test('Тюнер · при отклонении разрешения остаются демо и файл', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async () => {
          throw new DOMException('Denied', 'NotAllowedError');
        },
      },
    });
  });
  const { lab, button, feedback } = await open(page, '?mode=accuracy');
  await button('Включить микрофон').click();
  await expect(lab.getByRole('alert')).toContainText('разрешение');
  await expect(button('Открыть файл')).toBeEnabled();
  await button('Точно').click();
  await expect(feedback).toContainText('Точно в цель');
});
