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
