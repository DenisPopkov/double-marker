import { expect, test } from '@playwright/test';

declare global {
  interface Window {
    noteRenders: OfflineAudioContext[];
    sourceStarts: number;
  }
}

test('образец звучит только после нажатия, а ля большой октавы даёт 110 Гц', async ({ page }) => {
  // Render the browser's PCM example to an in-memory buffer. The test is silent.
  await page.addInitScript(() => {
    window.noteRenders = [];
    window.sourceStarts = 0;
    class SilentRenderer extends OfflineAudioContext {
      constructor() {
        super(1, 4 * 44100, 44100);
        window.noteRenders.push(this);
      }
      override async resume() {
        /* Offline rendering starts explicitly after the click. */
      }
      override createBufferSource() {
        window.sourceStarts++;
        return super.createBufferSource();
      }
    }
    Object.defineProperty(window, 'AudioContext', { value: SilentRenderer });
  });
  await page.goto('/lessons/sound-03/');
  await page.locator('[data-listening]').waitFor();
  expect(await page.evaluate(() => window.noteRenders.length)).toBe(0);
  const low = page.getByRole('button', { name: /110 Гц/ });
  await low.click();
  await expect(low).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => window.sourceStarts)).toBeGreaterThan(0);
  const measurement = await page.evaluate(async () => {
    const buffer = await window.noteRenders[0].startRendering();
    // Allow the whole pluck to finish, including its natural "ended" event.
    // Analyse the initial second at a frequency resolution of 1 Hz.
    const data = buffer.getChannelData(0).subarray(0, buffer.sampleRate);
    function amplitude(hz: number) {
      let real = 0,
        imaginary = 0;
      for (let i = 0; i < data.length; i++) {
        const angle = (2 * Math.PI * hz * i) / buffer.sampleRate;
        real += data[i] * Math.cos(angle);
        imaginary += data[i] * Math.sin(angle);
      }
      return (Math.hypot(real, imaginary) * 2) / data.length;
    }
    const levels = [104, 110, 117, 220].map(amplitude);
    return {
      levels,
      voices: window.sourceStarts,
      peak: data.reduce((a, b) => Math.max(a, Math.abs(b)), 0),
    };
  });
  const [below, a2, above, harmonic] = measurement.levels;
  expect(a2).toBeGreaterThan(0.02);
  expect(a2).toBeGreaterThan(4 * Math.max(below, above));
  expect(a2).toBeGreaterThan(harmonic);
  expect(measurement.peak).toBeLessThan(1);
  await expect(low).toHaveAttribute('aria-pressed', 'false');
  expect(measurement.voices).toBe(1);
});

test('повторное касание останавливает звук и сбрасывает выбранный эффект', async ({ page }) => {
  await page.addInitScript(() => {
    class SilentRenderer extends OfflineAudioContext {
      constructor() {
        super(1, 4 * 44100, 44100);
      }
      override async resume() {}
    }
    Object.defineProperty(window, 'AudioContext', { value: SilentRenderer });
  });
  await page.goto('/lessons/pedals-05/');
  const buttons = page.locator('[data-tone]');
  await expect(buttons).toHaveCount(3);
  await buttons.first().click();
  await expect(buttons.first()).toHaveAttribute('aria-pressed', 'true');
  await buttons.last().click();
  await expect(buttons.first()).toHaveAttribute('aria-pressed', 'false');
  await expect(buttons.last()).toHaveAttribute('aria-pressed', 'true');
  await buttons.last().click();
  await expect(buttons.last()).toHaveAttribute('aria-pressed', 'false');
});

test('если Web Audio недоступен, вопрос и практика по-прежнему работают', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'AudioContext', { value: undefined }));
  await page.goto('/lessons/sound-01/');
  await page.locator('[data-tone]').first().click();
  await expect(page.locator('[data-listening] .note')).toContainText('Браузер не смог');
  await page.locator('.quiz summary').click();
  await expect(page.locator('.quiz details p')).toBeVisible();
});

test('графики и кнопки занимают своё место до первого выбора звука', async ({ page }) => {
  await page.addInitScript(() => {
    window.addEventListener('load', () => {
      const el = document.querySelector<HTMLElement>('[data-tone]');
      if (el) el.dataset.initialY = String(el.getBoundingClientRect().y + scrollY);
    });
  });
  await page.goto('/lessons/pedals-05/');
  const panel = page.locator('[data-listening]');
  const first = panel.locator('[data-tone]').first();
  await expect(first).toBeEnabled();
  const zoom = panel.locator('.dm-lens-trigger');
  await expect(zoom).toBeVisible();
  const distance = await first.evaluate((el) =>
    Math.abs(Number((el as HTMLElement).dataset.initialY) - el.getBoundingClientRect().y - scrollY),
  );
  expect(distance).toBeLessThan(1);
  const labels = await panel.locator('[data-tone] > span').allTextContents();
  const original = await panel
    .locator('[data-tone] > svg path')
    .evaluateAll((els) => els.map((p) => p.getAttribute('d')));
  await zoom.focus();
  await page.keyboard.press('Enter');
  const lens = page.getByRole('dialog', { name: 'Просмотр крупным планом' });
  await expect(lens.locator('.lens-wave > span')).toHaveText(labels);
  await expect(lens.locator('.lens-content button,.lens-content [data-tone]')).toHaveCount(0);
  const paths = lens.locator('.lens-wave > svg path');
  expect(await paths.evaluateAll((els) => els.map((p) => p.getAttribute('d')))).toEqual(original);
  const width = () => paths.first().evaluate((p) => p.getBoundingClientRect().width);
  const before = await width();
  expect(before).toBeGreaterThan(100);
  await page.keyboard.press('+');
  await expect(lens.locator('output')).toHaveText('125%');
  expect(await width()).toBeGreaterThan(before);
  await page.keyboard.press('Escape');
  await expect(zoom).toBeFocused();
  await expect(panel.locator('[aria-pressed=true]')).toHaveCount(0);
});

test('пока обработчик звука загружается, примеры не обещают воспроизведение', async ({ page }) => {
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route(/\/Listening\.astro_[^/]+\.js$/, async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto('/lessons/pedals-05/', { waitUntil: 'commit' });
  const panel = page.locator('[data-listening]');
  try {
    await expect(panel.locator('[data-tone]:disabled')).toHaveCount(3);
    await expect(panel.locator('.note')).toContainText('JavaScript');
  } finally {
    resume();
  }
  await expect(panel.locator('[data-tone]:enabled')).toHaveCount(3);
  await expect(panel.locator('.note')).toContainText('Повторное нажатие');
});
