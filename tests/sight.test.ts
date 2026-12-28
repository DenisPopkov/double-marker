import { test, expect } from 'vitest';
import { meters, beatsIn, makeReading, locate, practiceAudio } from '../src/school/reading/phrase';
import { pitch } from '../src/academy/model';
test('во всех режимах начало долей привязано к записи и сыгранным нотам на гитаре', () => {
  for (const meter of meters)
    for (const level of [0, 1, 2])
      for (let seed = 23; seed <= 65; seed++) {
        const bars = makeReading(seed * 631, level, meter);
        const bpm = 77,
          duration = 60000 / bpm,
          beat = meter === '6/8' ? 3 : meter === '7/8' ? 1 : 2;
        const total = beatsIn(bars[0]);
        expect(locate(bars, bpm, duration * (total - 0.5)).index).toBe(-1);
        bars.forEach((bar, j) => {
          let elapsed = 0,
            found = 0;
          bar.beats.forEach(([s, f, t], i) => {
            if (s) {
              found++;
              expect(f).toBeLessThanOrEqual(4);
              expect(pitch(s, f)).toBeGreaterThanOrEqual(43);
            }
            const loc = locate(bars, bpm, ((j + 1) * total + (elapsed + t / 2) / beat) * duration);
            expect([loc.index, loc.event]).toEqual([j, i]);
            elapsed += t;
          });
          expect(elapsed).toBe(total * beat);
          expect(found).toBeGreaterThan(0);
        });
      }
});
test('метроном и мелодия начинаются после одного одинакового такта отсчёта', () => {
  const rate = 12000;
  for (const meter of meters) {
    const row = makeReading(5, 1, meter);
    const expected = beatsIn(row[0]) * rate;
    const click = practiceAudio(row, 60, rate, false),
      tune = practiceAudio(row, 60, rate, true);
    expect(click.length).toBe(expected * 5);
    expect(tune.length).toBe(click.length);
    expect(click.every((x, i) => i >= expected || tune[i] === x)).toBe(true);
    expect(tune.some((x, i) => i > expected && Math.abs(x - click[i]) > 0.05)).toBe(true);
  }
});
test('на границе начинается новый такт даже при дробном числе миллисекунд', () => {
  for (const meter of meters) {
    const row = makeReading(5161, 0, meter);
    for (let tempo = 40; tempo <= 240; tempo++)
      for (let i = 1; i <= 4; i++) {
        const t = (i * beatsIn(row[0]) * 60000) / tempo;
        expect(locate(row, tempo, t)).toEqual({ index: i - 1, event: 0, mark: 1 });
        expect(locate(row, tempo, t - 0.01).index).toBe(i - 2);
      }
  }
});
