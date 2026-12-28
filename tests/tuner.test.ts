import { describe, expect, it } from 'vitest';
import { renderPluck } from '../src/music/strings';
import { evaluate, reportData } from '../src/school/tuner/analysis';
import {
  frequency,
  cents,
  detectPitch,
  nearestMidi,
  scan,
  STEP_SECONDS,
  WINDOW_SECONDS,
  type Frame,
} from '../src/school/tuner/pitch';
import {
  counts,
  presets,
  chooseMode,
  initial,
  modes,
  target,
  type Mode,
  type Settings,
} from '../src/school/tuner/settings';
import { demonstration, reference, scanInChunks } from '../src/school/tuner/source';
import { validReport } from '../src/school/tool-report';

function wave(hz: number, rate: number, shape: (x: number) => number = Math.sin) {
  return Float32Array.from({ length: Math.round(WINDOW_SECONDS * rate) }, (_, i) =>
    shape((2 * Math.PI * i * hz) / rate),
  );
}
function artificial(s: Settings, offsets: (number | null)[]): Frame[] {
  const hz = target(s).hz;
  return offsets.map((offset, i) => ({
    at: i * STEP_SECONDS + 0.056,
    peak: 0.32,
    pitch: offset === null ? null : { hz: hz * 2 ** (offset / 1200), clarity: 0.99, rms: 0.1, peak: 0.32 },
  }));
}
const repeat = (offset: number, count = 28) => Array<number>(count).fill(offset);

describe(
  'Строй и высота',
  {
    timeout: 12000,
  },
  () => {
    it('выбирает физическую струну с учётом октавы, строя, лада и камертонной ля', () => {
      expect(frequency(45)).toBe(110);
      expect(frequency(69, 442)).toBe(442);
      expect(nearestMidi(220)).toBe(57);
      expect(cents(frequency(63), frequency(62))).toBeCloseTo(100);
      expect(target(initial, frequency(64)).string).toBe(1);
      expect(target(initial, frequency(40)).string).toBe(6);
      expect(target({ ...initial, preset: 3, string: 6, auto: false }).midi).toBe(38);
      expect(target({ ...initial, count: 4, string: 4 }).midi).toBe(28);
      expect(target({ ...initial, count: 7, string: 7 }).midi).toBe(35);
      expect(target({ ...initial, count: 8, string: 8 }).midi).toBe(30);
      const bend = target({ ...chooseMode(initial, 'bend'), interval: 2 });
      expect(bend.start).toBe(62);
      expect(bend.midi).toBe(64);
      for (const count of counts)
        for (const [preset, item] of presets(count).entries()) {
          expect(item.pitches).toHaveLength(count);
          for (const [i, midi] of item.pitches.entries()) {
            const setting = { ...initial, count, preset, string: 1, a4: 432 };
            expect(target(setting, frequency(midi, 432)).string).toBe(i + 1);
          }
        }
    });
    it('различает глубокий бас, высокие лады и четверть тона при разных частотах дискретизации', () => {
      for (const rate of [8000, 16000, 22050, 44100, 48000, 96000])
        for (const hz of [
          34.65,
          41.203,
          46.249,
          61.735,
          82.407,
          110,
          192.7,
          329.628,
          440,
          frequency(76.5),
          1321.8,
          1540.2,
        ]) {
          const a = wave(hz, rate);
          const b = detectPitch(a, rate);
          expect(b, hz + ' Hz at ' + rate).not.toBeNull();
          expect(Math.abs(cents(b!.hz, hz))).toBeLessThan(rate < 20000 ? 2 : 1);
          expect(b!.clarity).toBeGreaterThan(0.94);
        }
    });
    it('извлекает основную частоту при сильной второй гармонике и смещении нуля', () => {
      for (const hz of [36.71, 61.7, 110, 260, 659.25]) {
        const a = wave(
          hz,
          48000,
          (t) => 0.1 + 0.095 * Math.sin(t) + 0.65 * Math.sin(2 * t + 0.31) + 0.044 * Math.sin(3 * t),
        );
        const p = detectPitch(a, 48000);
        expect(Math.abs(cents(p!.hz, hz))).toBeLessThan(1);
      }
    });
    it('сверяет затухающий щипок гитарного движка на басовых, открытых и высоких нотах', () => {
      for (const midi of [26, 30, 40, 45, 55, 64, 83]) {
        const rate = 44100;
        const signal = renderPluck({ midi, label: 'Проверка', colour: 'bright' }, rate);
        const middle = signal.subarray(0.19 * rate, 0.31 * rate);
        const p = detectPitch(middle, rate);
        expect(Math.abs(cents(p!.hz, frequency(midi)))).toBeLessThan(1.4);
      }
    });
    it('не засчитывает тишину, постоянную составляющую, шум или слишком короткий фрагмент', () => {
      let seed = 26;
      const noise = Float32Array.from(
        { length: 5200 },
        () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5,
      );
      for (const x of [
        noise,
        new Float32Array(5000),
        new Float32Array(5000).fill(0.02),
        new Float32Array(5000).fill(NaN),
        wave(440, 48000).slice(0, 120),
        wave(440, 48000, (t) => 0.00004 * Math.sin(t)),
      ])
        expect(detectPitch(x, 48000)).toBeNull();
      expect(scan(noise, 0)).toEqual([]);
    });
    it('получает одинаковые отметки для порционного чтения и непрерывного сигнала', async () => {
      const tone = reference(110),
        rows = scan(tone.pcm, tone.rate);
      const other = await scanInChunks(tone, () => true);
      expect(other).toEqual(rows);
      expect(rows[0]!.at).toBeCloseTo(WINDOW_SECONDS / 2);
      expect(rows[1]!.at - rows[0]!.at).toBeCloseTo(STEP_SECONDS);
      expect(await scanInChunks(tone, () => false)).toBeNull();
    });
  },
);

describe('Обратная связь по одной ноте', () => {
  it('берёт последнюю цель в автостройке, отбрасывает атаку и не направляет к другой октаве', () => {
    const a = { ...initial, string: 5 };
    const frames = artificial(a, [...repeat(0), null, ...repeat(-500)]);
    const auto = evaluate(frames, a);
    expect(auto.goal.string).toBe(6);
    expect(auto.score).toBe(100);
    const fixed = { ...a, auto: false };
    const wrong = evaluate(artificial(fixed, repeat(1200)), fixed);
    expect(wrong.score).toBeNull();
    expect(wrong.comment).toMatch(/октава/);
    expect(evaluate([], initial).score).toBeNull();
    expect(evaluate(artificial(fixed, repeat(0, 6)), fixed).score).toBeNull();
    expect(evaluate(artificial(fixed, [25, 20, ...repeat(0)]), fixed).score).toBe(100);
  });
  it('изменяет оценку точности с допуском и сохраняет только параметры, без PCM', () => {
    const s = chooseMode(initial, 'accuracy');
    const a = artificial(s, [10, 8, ...repeat(0, 10), ...repeat(-12, 10)]);
    const res = evaluate(a, s);
    expect(res.score).toBe(50);
    expect(evaluate(a, { ...s, tolerance: 15 }).score).toBe(100);
    const row = reportData(s, res);
    expect(validReport({ ...row, at: Date.now() })).toBe(true);
    expect(Object.keys(row).sort()).toEqual(['detail', 'exercise', 'score', 'tool']);
    expect(row.exercise).toContain('Точность ноты');
    expect(row.tool).toBe('tuner');
  });
  it('отличает бенд от статической целевой ноты, повторного щипка после паузы и короткого пролёта', () => {
    const s = { ...chooseMode(initial, 'bend'), interval: 2 };
    expect(evaluate(artificial(s, repeat(0)), s).score).toBeNull();
    expect(evaluate(artificial(s, repeat(-200)), s).score).toBeNull();
    expect(evaluate(artificial(s, [...repeat(-200), null, ...repeat(0)]), s).score).toBeNull();
    const rise = [...repeat(-200, 10), -170, -150, -110, -65, -30, 0];
    expect(evaluate(artificial(s, [...rise, ...repeat(0)]), s).score).toBe(100);
    const peak = evaluate(artificial(s, [...rise, 0, 20, 38, ...repeat(45)]), s);
    expect(peak.title).toBe('Выше вершины');
    expect(peak.score).toBeLessThan(65);
    const hurry = evaluate(artificial(s, [...rise, 0, -15, -60, -98]), s);
    expect(hurry.title).toBe('Задержитесь наверху');
  });
  it('считает непрерывное время в полосе и не объединяет ноты через паузу', () => {
    const s = chooseMode(initial, 'stability');
    const shorter = repeat(0, 27);
    const res = evaluate(artificial(s, [...shorter, null, ...shorter]), s);
    expect(res.score).toBe(50);
    expect(evaluate(artificial(s, repeat(0, 53)), s).score).toBe(100);
    expect(evaluate(artificial(s, repeat(23, 54)), s).score).toBe(0);
    const clipped = artificial(s, repeat(0, 50)).map((f) => ({ ...f, peak: 1 }));
    expect(evaluate(clipped, s).warning).toMatch(/пики/);
  });
  it('обе учебные пробы проходят тот же детектор и дают разные результаты во всех режимах', () => {
    for (const mode of Object.keys(modes) as Mode[]) {
      const s = chooseMode(initial, mode);
      const good = demonstration(s),
        bad = demonstration(s, true);
      expect(evaluate(good.frames, s).score).toBe(100);
      expect(evaluate(bad.frames, s).score).toBeLessThan(80);
      expect(good.frames.length).toBeGreaterThan(50);
    }
  });
});
