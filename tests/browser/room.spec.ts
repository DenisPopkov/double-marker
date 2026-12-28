import { test, expect, type Page } from '@playwright/test';

async function room(page: Page) {
  await page.goto('/school/rig/?room=1');
  const stage = page.locator('#room');
  await expect(stage).toBeVisible();
  return stage;
}

test('Студия · ручки, питание, кабели, порядок, звук и повторная загрузка пресета', async ({ page }) => {
  const stage = await room(page);
  await expect(stage.locator('[data-renderer]')).toHaveAttribute('data-renderer', 'ready', { timeout: 16000 });
  const first = stage.locator('.rm-turn input').first();
  const start = Number(await first.inputValue());
  await first.press('ArrowRight');
  await expect(first).toHaveValue(String(start + 1));
  const handle = stage.locator('.rm-dial').first();
  await handle.scrollIntoViewIfNeeded();
  const location = await handle.boundingBox();
  if (!location) throw Error('Нет регулятора');
  await page.mouse.move(location.x + 24, location.y + 20);
  await page.mouse.down();
  await page.mouse.move(location.x + 59, location.y + 15, { steps: 5 });
  await page.mouse.up();
  expect(Number(await first.inputValue())).toBeGreaterThan(start + 8);
  const pedal = stage.locator('.rm-switch');
  await pedal.click();
  await expect(pedal).toHaveAttribute('aria-pressed', 'false');
  await stage.locator('.rm-view button').last().click();
  await expect(stage.locator('.rm-turn')).toHaveCount(6);
  await stage.locator('.rm-top button').click();
  await expect(page.locator('.rig-play')).toBeDisabled();
  await expect(stage.locator('.rm-ports [data-cable]')).toHaveCount(3);
  await stage.locator('[data-cable="0"]').click();
  await stage.getByRole('button', { name: /Снять последний/ }).click();
  for (const i of [2, 0, 1]) await stage.locator('[data-cable="' + i + '"]').click();
  await stage.locator('[data-patch-end]').click();
  const route = stage.locator('.rm-route button');
  await expect(route).toHaveText(['Реверберация', 'Овердрайв · обход', 'Преамп']);
  await stage.getByRole('button', { name: 'Сдвинуть →' }).click();
  await expect(route).toHaveText(['Овердрайв · обход', 'Реверберация', 'Преамп']);
  await stage.getByRole('button', { name: /Добавить педаль/ }).click();
  await expect(route).toHaveCount(4);
  await page.locator('.rig-play').click();
  await expect(page.getByText(/Поправка RMS/)).toBeVisible();
  await page.locator('.rig-play').click();
  await stage.getByRole('link', { name: /Сохранить звук/ }).click();
  const bank = page.locator('.rig-bank');
  await bank.getByRole('textbox').fill('Концерт №1');
  await bank.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(bank).toContainText('сохранён пресет «Концерт №1»');
  await room(page);
  await bank.locator('select').first().selectOption({ label: 'Концерт №1' });
  await bank.getByRole('button', { name: /Применить к/ }).click();
  await expect(route).toHaveText(['Овердрайв · обход', 'Реверберация', 'Хорус', 'Преамп']);
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 860 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThan(2);
  }
});

test('Студия работает без WebGL и восстанавливается после отказа в доступе к микрофону', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        if (type === 'webgl2') return null;
        return Reflect.apply(original, this, [type, ...args]);
      },
    });
    Object.defineProperty(MediaDevices.prototype, 'getUserMedia', {
      configurable: true,
      value: async () => {
        throw new DOMException('Нет доступа', 'NotAllowedError');
      },
    });
  });
  const stage = await room(page);
  await expect(stage.locator('[data-renderer]')).toHaveAttribute('data-renderer', 'fallback');
  await expect(stage.locator('.rm-fallback img')).toHaveJSProperty('complete', true);
  await stage.locator('.rm-switch').click();
  await expect(stage.locator('.rm-route')).toContainText('обход');
  await stage.locator('.rm-live summary').click();
  await stage.getByRole('button', { name: 'Подключить аудиовход' }).click();
  await expect(stage.locator('.rm-live')).toContainText('Браузер не разрешил вход');
  await expect(page.locator('.rig-play')).toBeEnabled();
});

type FakeSession = Window & {
  fixture?: { track: MediaStreamTrack; opts: MediaStreamConstraints; out?: GainNode; resume?: () => void };
};
async function testInput(page: Page, hold = false) {
  await page.addInitScript((hold) => {
    const state = window as FakeSession;
    const original = AudioNode.prototype.connect;
    // Never send the test tones to the machine's speakers.
    Object.defineProperty(AudioNode.prototype, 'connect', {
      configurable: true,
      value: function (this: AudioNode, next: AudioNode, ...args: number[]) {
        if (next instanceof AudioDestinationNode && state.fixture && this instanceof GainNode) {
          state.fixture.out = this;
          const silence = this.context.createGain();
          silence.gain.value = 0;
          Reflect.apply(original, silence, [next]);
          return Reflect.apply(original, this, [silence]);
        }
        return Reflect.apply(original, this, [next, ...args]);
      },
    });
    Object.defineProperty(MediaDevices.prototype, 'enumerateDevices', {
      configurable: true,
      value: async () => [{ kind: 'audioinput', label: 'Тестовый интерфейс', deviceId: 'virtual' }],
    });
    Object.defineProperty(MediaDevices.prototype, 'getUserMedia', {
      configurable: true,
      value: async (opts: MediaStreamConstraints) => {
        const ctx = new AudioContext();
        void ctx.resume();
        const to = ctx.createMediaStreamDestination();
        const merge = ctx.createChannelMerger(2);
        merge.connect(to);
        for (let i = 0; i < 2; i++) {
          const source = ctx.createOscillator(),
            level = ctx.createGain();
          source.frequency.value = 220 * (i + 1);
          level.gain.value = i ? 0.032 : 0.2;
          source.connect(level).connect(merge, 0, i);
          source.start();
        }
        const track = to.stream.getAudioTracks()[0];
        Object.defineProperty(track, 'getSettings', { value: () => ({ latency: 0.0083, channelCount: 2 }) });
        state.fixture = { track, opts };
        if (hold) await new Promise<void>((resolve) => (state.fixture!.resume = resolve));
        return to.stream;
      },
    });
  }, hold);
}

test('Студия · раздельные каналы, два измерителя, ручной мониторинг, смена входа и выход со страницы', async ({
  page,
}) => {
  const writes: string[] = [];
  page.on('request', (r) => {
    if (!['GET', 'HEAD'].includes(r.method())) writes.push(r.url());
  });
  await testInput(page);
  const stage = await room(page);
  const start = stage.getByRole('button', { name: 'Подключить аудиовход' });
  const monitor = stage.locator('.rm-monitor');
  const gain = () => page.evaluate(() => (window as FakeSession).fixture?.out?.gain.value);
  const track = () => page.evaluate(() => (window as FakeSession).fixture?.track.readyState);
  const db = (name: string) =>
    stage.locator('meter[aria-label="' + name + '"]').evaluate((e) => (e as HTMLMeterElement).value);
  await stage.locator('.rm-live summary').click();
  expect(await track()).toBeUndefined();
  await start.click();
  await expect(monitor).toBeEnabled();
  await expect(page.locator('.rig-play')).toBeDisabled();
  await expect(stage.locator('.rm-timing')).toContainText('8,3 мс');
  expect(await page.evaluate(() => (window as FakeSession).fixture?.opts)).toMatchObject({
    video: false,
    audio: { echoCancellation: false, autoGainControl: false, noiseSuppression: false },
  });
  await expect.poll(() => db('Вход')).toBeGreaterThan(-50);
  await expect.poll(() => db('После цепи')).toBeGreaterThan(-50);
  await expect(monitor).toHaveAttribute('aria-pressed', 'false');
  expect(await gain()).toBe(0);
  await monitor.click();
  await expect.poll(gain).toBeGreaterThan(0.01);
  await stage.getByLabel('Канал входа').selectOption('left');
  await expect.poll(gain).toBeLessThan(0.0001);
  await expect.poll(() => db('Вход')).toBeGreaterThan(-18);
  await stage.getByLabel('Канал входа').selectOption('right');
  await expect.poll(() => db('Вход')).toBeLessThan(-23);
  await stage.locator('.rm-switch').click();
  await page.locator('.rig-ab button').first().click();
  await expect(stage.locator('.rm-live-body h4')).toContainText('канал A');
  await expect.poll(() => db('После цепи')).toBeGreaterThan(-55);
  await stage.getByLabel('Буфер').selectOption('balanced');
  await expect.poll(track).toEqual('ended');
  await stage.locator('.rm-live select').first().selectOption('virtual');
  await start.click();
  await expect(monitor).toBeEnabled();
  expect(await page.evaluate(() => (window as FakeSession).fixture?.opts.audio)).toMatchObject({
    latency: { ideal: 0.025 },
    deviceId: { exact: 'virtual' },
  });
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect.poll(track).toEqual('ended');
  await expect(start).toBeEnabled();
  await expect(page.locator('.rig-play')).toBeEnabled();
  expect(writes).toEqual([]);
});

test('Студия отпускает устройство при отмене до получения разрешения', async ({ page }) => {
  await testInput(page, true);
  const stage = await room(page);
  await stage.locator('.rm-live summary').click();
  await stage.getByRole('button', { name: 'Подключить аудиовход' }).click();
  await stage.getByRole('button', { name: 'Отменить подключение' }).click();
  await page.evaluate(() => (window as FakeSession).fixture?.resume?.());
  await expect
    .poll(() => page.evaluate(() => (window as FakeSession).fixture?.track.readyState))
    .toEqual('ended');
  await expect(stage.locator('.rm-monitor')).toBeDisabled();
  await expect(page.locator('.rig-play')).toBeEnabled();
});
