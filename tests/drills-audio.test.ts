import { describe, it, expect } from 'vitest';
import { meters } from '../src/music/rhythm';
import {
  attacks,
  eventTime,
  outputTime,
  renderCard,
  renderGuide,
  renderNote,
  voiceBank,
} from '../src/school/drills/sound';
import { card, levels, tests } from '../src/school/drills/questions';
import {
  assess,
  calibrate,
  createRun,
  guideFor,
  median,
  renderCycle,
  renderRun,
  sampleAt,
  tipFor,
  type Cycle,
} from '../src/school/drills/pulse';

describe('Цикл, отсчёт и тишина', () => {
  const cycle: Cycle = {
    meter: meters[2],
    parts: 4,
    bpm: 173,
    volume: 80,
    accents: [true, false, false, true],
    bars: [true, false, true, false, false, true, true, false],
  };
  it('ставит клики по сетке с округлением границ от начала и оставляет немые такты пустыми', () => {
    for (const rate of [44100, 48000]) {
      const signal = renderCycle(cycle, rate);
      const at = (bar: number) => sampleAt(bar * cycle.meter.beats, cycle.bpm, rate);
      expect(signal.length).toBe(at(8));
      for (const [i, on] of cycle.bars.entries()) {
        if (!on) {
          expect(signal.subarray(at(i), at(i + 1)).some(Boolean)).toBe(false);
          continue;
        }
        for (let s = 0; s < 16; s++) {
          const index = at(i) + sampleAt(s / 4, cycle.bpm, rate);
          expect(signal[index]).toBe(0);
          expect(Math.abs(signal[index + 1])).toBeGreaterThan(0);
        }
      }
    }
    expect(() => renderCycle({ ...cycle, bars: [false] }, 48000)).toThrow();
    expect(() => renderCycle({ ...cycle, bars: Array(9).fill(true) }, 48000)).toThrow();
    expect(() => createRun(1, NaN)).toThrow();
    expect(() => createRun(2, 201)).toThrow();
  });
  it('в 6/8 при делении на три звучат шесть восьмых на две доли', () => {
    const signal = renderCycle(
      { ...cycle, meter: meters[3], parts: 3, bpm: 60, bars: [true], accents: [true, false] },
      48000,
    );
    expect(signal).toHaveLength(96000);
    for (let i = 0; i < 6; i++) expect(signal[i * 16000 + 2]).not.toBe(0);
  });
  it('задаёт отсчёт и два скрытых такта, но сохраняет для них все цели', () => {
    const run = createRun(4, 120);
    const output = renderRun(run, 8000);
    expect(output).toHaveLength(83600);
    expect(output.subarray(32000, 64000).some(Boolean)).toBe(false);
    expect(output.subarray(64000, 80000).some(Boolean)).toBe(true);
    expect(output.subarray(80000).some(Boolean)).toBe(false);
    expect(run.targets.map((t) => t.ms)).toEqual([
      2000, 2750, 3500, 4000, 4750, 5500, 6000, 6750, 7500, 8000, 8750, 9500,
    ]);
  });
});

describe('Простукивание и поправка на задержку', () => {
  it('исключает пересечения окон и принимает точные удары на каждом уровне при любом темпе', () => {
    for (const level of levels) {
      for (const bpm of [40, 93, 137, 200]) {
        const run = createRun(level, bpm);
        expect(run.targets.length).toBe(guideFor(level).length * 4);
        expect(run.targets.every((t, i) => i === 0 || t.ms - run.targets[i - 1].ms > run.window * 2)).toBe(
          true,
        );
        const v = assess(run, [NaN, 0, 100, ...run.targets.map((t) => t.ms + 130), Infinity], 130);
        expect(v).toMatchObject({
          score: 100,
          matched: run.targets.length,
          missed: 0,
          extra: 0,
          bias: 0,
          absolute: 0,
        });
        expect(tipFor(run, v)).toContain('сохраняется');
        expect(assess(run, [])).toMatchObject({ score: 0, matched: 0, missed: run.targets.length });
      }
    }
  });
  it('разбирает промахи, повторы и ранние или поздние касания независимо от порядка', () => {
    const run = createRun(1, 120);
    const taps = [0, 750, 1980, 2030, 2560, 2750, 3500, 4000, 10500];
    const v = assess(run, taps);
    expect(v).toEqual(assess(run, [...taps].reverse()));
    expect(v.offsets.slice(0, 5)).toEqual([-20, 60, null, 0, 0]);
    expect(v).toMatchObject({ extra: 2, early: 1, late: 1, missed: 12, bias: 0, absolute: 20 });
    expect(v.score).toBeLessThan(
      assess(
        run,
        taps.filter((t) => t !== 2030),
      ).score,
    );
    const max = run.targets.map((t) => t.ms + 18);
    expect(assess(run, max).score).toBe(100);
    expect(
      assess(
        run,
        max.map((t) => t + 110),
      ).score,
    ).toBeLessThan(80);
    expect(
      assess(
        run,
        max.map((t) => t + 182),
      ).score,
    ).toBe(0);
  });
  it('отклоняет неустойчивые, неполные и заведомо слишком сдвинутые пробы', () => {
    const run = createRun(4, 45, true);
    expect(run).toMatchObject({ bpm: 80, level: 1, beats: 16 });
    expect(run.targets).toHaveLength(12);
    const taps = run.targets.map((t) => t.ms);
    expect(calibrate(assess(run, taps.slice(0, 7)))).toHaveProperty('reason');
    expect(
      calibrate(
        assess(
          run,
          taps.map((x, i) => x + (i % 2 ? 84 : -84)),
        ),
      ),
    ).toHaveProperty('reason');
    expect(
      calibrate(
        assess(
          run,
          taps.map((t) => t + 230),
        ),
      ),
    ).toHaveProperty('reason');
    expect(
      calibrate(
        assess(
          run,
          taps.map((x, i) => x + (i === 1 ? -142 : 74)),
        ),
      ),
    ).toEqual({ ms: 74 });
    expect(
      calibrate(
        assess(
          run,
          taps.map((x) => x - 45),
        ),
      ),
    ).toEqual({ ms: -45 });
    expect(median([19, -123, 1, 39])).toBe(10);
  });
  it('приводит значения времени сенсора к часам вывода звука', () => {
    const now = 891,
      origin = 1700000000000;
    expect(eventTime(origin + 820, now, origin)).toBe(820);
    expect(eventTime(810, now, origin)).toBe(810);
    expect(eventTime(0, now, origin)).toBe(now);
    expect(eventTime(Infinity, now, origin)).toBe(now);
    expect(
      outputTime(
        { currentTime: 50, getOutputTimestamp: () => ({ contextTime: 49.9, performanceTime: 850 }) },
        810,
        now,
      ),
    ).toBeCloseTo(49.86);
    expect(outputTime({ currentTime: 50, baseLatency: 0.005, outputLatency: 0.01 }, 810, now)).toBeCloseTo(
      49.904,
    );
    expect(
      outputTime(
        { currentTime: 50, getOutputTimestamp: () => ({ contextTime: 10, performanceTime: 2 }) },
        1980,
        2000,
      ),
    ).toBeCloseTo(49.98);
  });
});

describe('Синтез учебных примеров', () => {
  it('отделяет последовательность от созвучия и держит одинаковое время при сравнении', () => {
    const first = card({ kind: 'chords', level: 1, seed: 8 });
    expect(attacks(first, first.answer).events.map((e) => e.tones.length)).toEqual([1, 1, 1, 3]);
    const last = card({ kind: 'intervals', level: 4, seed: 91 });
    expect(attacks(last, last.answer).events[0].tones).toHaveLength(2);
    const rhythm = card({ kind: 'rhythm', level: 3, seed: 0 });
    expect(attacks(rhythm, [0, 1, 9])).toEqual({
      beats: 8,
      events: [0, 1, 9].map((i) => ({ at: 4 + i / 3, length: 0.83 / 3, tones: [57] })),
    });
  });
  it('рендерит каждый тип в буфер с ограниченной амплитудой, без записи и скачивания', () => {
    const rate = 8000,
      bpm = 120,
      bank = voiceBank();
    const sound = (signal: Float32Array) => {
      expect(signal.some(Boolean)).toBe(true);
      expect(signal.every((v) => Number.isFinite(v) && Math.abs(v) <= 1)).toBe(true);
      expect(signal.at(-1)).toBe(0);
    };
    for (const kind of tests)
      for (const level of levels) {
        const q = card({ kind, level, seed: 99 });
        const out = renderCard(q, q.answer, rate, bpm, bank);
        expect(out.length).toBe(sampleAt(attacks(q, q.answer).beats, bpm, rate));
        sound(out);
      }
    sound(renderGuide(3, rate, bpm, bank));
    sound(renderNote(57, rate, bank));
    expect(bank(57, rate)).toBe(bank(57, rate));
    expect(bank(57, rate)).not.toBe(bank(57, 16000));
  });
});
