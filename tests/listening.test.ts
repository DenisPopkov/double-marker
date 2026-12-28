import { afterEach, describe, expect, it, vi } from 'vitest';
import { lessonById } from '../src/data/lessons';
import { listening } from '../src/data/listening';
import { frequency } from '../src/music/guitar';
import { createPluck, renderPluck, type SoundOption } from '../src/music/strings';

// Только численные данные. Для верхней учебной ноты 440 Гц при такой
// частоте дискретизации помещаются все двенадцать гармоник щипка.
const rate = 12_000;
const render = (option: SoundOption) => renderPluck(option, rate);

function rms(signal: Float32Array, fromMs: number, toMs: number) {
  const window = signal.subarray((fromMs * rate) / 1000, (toMs * rate) / 1000);
  return Math.sqrt(window.reduce((sum, x) => sum + x * x, 0) / window.length);
}

// Оцениваем отдельную частотную составляющую, пропуская шум начальной атаки.
function amplitude(signal: Float32Array, hz: number) {
  let sin = 0,
    cos = 0;
  for (let i = rate / 10; i < rate * 0.4; i++) {
    const phase = (2 * Math.PI * hz * i) / rate;
    sin += signal[i] * Math.sin(phase);
    cos += signal[i] * Math.cos(phase);
  }
  return Math.hypot(sin, cos);
}

describe('Примеры для слуха', () => {
  it('связывает каждый пример с уроком, а подписи в герцах с действительными частотами', () => {
    for (const [id, { task, options }] of Object.entries(listening)) {
      expect(lessonById(id).id).toBe(id);
      expect(task.trim(), id).not.toBe('');
      expect(options.length, id).toBeGreaterThan(0);
      expect(new Set(options.map((o) => o.label)).size, id).toBe(options.length);
      expect(new Set(options.map((o) => o.colour + o.midi)).size, id).toBe(options.length);
      for (const option of options) {
        const hz = option.label.match(/(\d+)\s*Гц/);
        if (hz) expect(frequency(option.midi), option.label).toBeCloseTo(Number(hz[1]), 5);
      }
    }
    expect(listening['notes-04'].options.map((o) => frequency(o.midi))).toEqual([110, 220, 440]);
    expect(listening['guitars-08'].options.map((o) => frequency(o.midi))).toEqual([55, 110]);
  });

  it('синтезирует конечный сигнал без перегрузки, с плавным началом и концом', () => {
    const options = Object.values(listening).flatMap((l) => l.options);
    const variants = new Map(options.map((o) => [o.colour + o.midi, o]));
    for (const option of variants.values()) {
      const signal = render(option);
      const peak = signal.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
      expect(peak, option.colour).toBeGreaterThan(0);
      expect(peak, option.colour).toBeLessThan(1);
      expect(Math.abs(signal[0])).toBe(0);
      expect(Math.abs(signal[signal.length - 1])).toBe(0);
    }
  });

  it('сохраняет заявленную высоту в самих образцах, а яркому тембру добавляет обертоны', () => {
    for (const option of listening['notes-04'].options) {
      const signal = render(option);
      const hz = frequency(option.midi);
      const fundamental = amplitude(signal, hz);
      expect(fundamental).toBeGreaterThan(amplitude(signal, hz - 10) * 5);
      expect(fundamental).toBeGreaterThan(amplitude(signal, hz + 10) * 5);
    }
    const [round, bright] = listening['sound-05'].options;
    expect(round.midi).toBe(bright.midi);
    const hz = frequency(round.midi);
    const third = (s: Float32Array) => amplitude(s, hz * 3) / amplitude(s, hz);
    expect(third(render(bright))).toBeGreaterThan(third(render(round)) * 2);
  });

  it('различает уменьшение громкости и раннюю остановку струны', () => {
    const [normal, quiet, muted] = listening['sound-04'].options.map(render);
    expect(rms(quiet, 60, 110)).toBeLessThan(rms(normal, 60, 110) / 2);
    expect(rms(muted, 60, 110)).toBeCloseTo(rms(normal, 60, 110), 3);
    expect(rms(muted, 400, 460)).toBeLessThan(rms(normal, 400, 460) / 100);
    expect(rms(quiet, 400, 460)).toBeGreaterThan(rms(muted, 400, 460));
  });

  it('возвращает эхо на четверть и восьмую с точкой при темпе 100 ударов в минуту', () => {
    const [quarter, dotted] = listening['pedals-06'].options.map(render);
    const beat = 60_000 / 100;
    for (const [signal, time] of [
      [quarter, beat],
      [dotted, beat * 0.75],
    ] as const) {
      expect(rms(signal, time, time + 50)).toBeGreaterThan(2 * rms(signal, time - 50, time));
    }
    expect(rms(dotted, 450, 500)).toBeGreaterThan(2 * rms(quarter, 450, 500));
  });

  it('делает слышимым порядок тремоло и эха только после первого повтора', () => {
    const [before, after] = listening['pedals-10'].options.map(render);
    expect(rms(before, 100, 200)).toBeCloseTo(rms(after, 100, 200), 3);
    expect(rms(before, 600, 660)).toBeGreaterThan(rms(after, 600, 660));
  });
});

describe('Отмена звука', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('не включает отложенный щипок после нажатия «Стоп» во время разрешения воспроизведения', async () => {
    const pending = Promise.withResolvers<void>();
    const createBuffer = vi.fn();
    const resume = vi.fn(() => pending.promise);
    const close = vi.fn();
    vi.stubGlobal(
      'AudioContext',
      class {
        state = 'suspended';
        resume = resume;
        createBuffer = createBuffer;
        close = close;
      },
    );
    const player = createPluck();
    expect(resume).not.toHaveBeenCalled();
    const finished = vi.fn();
    const playing = player.play(listening['sound-01'].options[0], finished);
    expect(resume).toHaveBeenCalledOnce();
    player.silence();
    pending.resolve();
    await playing;
    expect(createBuffer).not.toHaveBeenCalled();
    expect(finished).not.toHaveBeenCalled();
    player.release();
    expect(close).toHaveBeenCalledOnce();
  });
});
