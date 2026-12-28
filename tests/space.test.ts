import { it, expect } from 'vitest';
import { reflections, spacePass } from '../src/music/space';
import { processStudy } from '../server/press/study-effects';
import type { StudyProcess } from '../server/press/study-effects';
const rate = 24000,
  s = rate;
const click = new Float32Array(4 * s);
click[s] = 0.58;
const energy = (a: Float32Array, l: number, h = a.length) => {
  let sum = 0;
  for (let i = l; i < h; i++) sum += a[i] ** 2;
  return sum;
};
it('Первая отражённая атака приходит на заданном отсчёте при любом темпе', () => {
  for (const hz of [16000, 24000, 44100, 48000]) {
    const hit = new Float32Array(hz);
    hit[399] = 1;
    for (const ms of [0, 12, 85, 210]) {
      const wet = reflections(hit, hz, { seconds: 1.6, preMs: ms });
      expect(wet.findIndex((x) => x !== 0)).toBe(399 + Math.round((ms * hz) / 1000));
      expect(energy(wet, Math.floor(hz * 0.55))).toBeGreaterThan(0);
    }
  }
});
it('Шлейф затухает, фильтр не раскачивает петли, предэхо обращает лишь отражения', () => {
  const powers = [];
  for (const seconds of [0.32, 1.35, 5.4]) {
    const buf = reflections(click, rate, { preMs: 18, seconds });
    const beg = energy(buf, s, s * 2),
      mid = energy(buf, s * 2, 3 * s);
    expect(mid).toBeLessThan(beg * 0.18);
    expect(energy(buf, 3 * s)).toBeLessThan(mid);
    powers.push(mid);
  }
  expect(powers[2]).toBeGreaterThan(powers[1] * 10);
  expect(powers[1]).toBeGreaterThan(powers[0] * 10);
  const pre = spacePass(click, rate, 'roomReverse', 1.35);
  expect(energy(pre, 0, s)).toBeGreaterThan(0);
  expect(pre[s]).toBeCloseTo(0.58 * 0.24);
  expect(energy(pre, s + 1)).toBe(0);
  expect(click[s]).toBeCloseTo(0.58);
});
it('Процент эффекта относится к соотношению отсчётов, а не к громкости на слух', () => {
  const all = spacePass(click, rate, 'roomMix', 100);
  const pure = spacePass(click, rate, 'roomMix', 0);
  const half = spacePass(click, rate, 'roomMix', 50);
  expect(pure.every((x, i) => x === click[i])).toBe(true);
  expect(half.every((x, i) => Math.abs(x - (click[i] + all[i]) * 0.5) < 1e-6)).toBe(true);
});
it('Порядок цепи проверен отдельно от эффекта одной педали', () => {
  const drive = (x: number) => 0.195 * Math.tanh(x * 15);
  const clean = click.map((x, i) => x + 0.15 * Math.cos(i * 0.12));
  const routes = [0, 1, 2].map((i) => spacePass(clean, rate, 'roomRoute', i));
  const values = [clean.map(drive), clean, clean].map((d) => reflections(d, rate, { preMs: 18, seconds: 1.9 }));
  for (let i = 200; i < clean.length; i += 251) {
    expect(routes[0][i]).toBeCloseTo(0.36 * drive(clean[i]) + 0.64 * values[0][i]);
    expect(routes[1][i]).toBeCloseTo(0.36 * drive(clean[i]) + 0.64 * values[1][i]);
    expect(routes[2][i]).toBeCloseTo(drive(0.36 * clean[i] + 0.64 * values[2][i]));
  }
  for (const buf of routes) expect(buf.every(Number.isFinite)).toBe(true);
  for (const fx of [
    ['roomLag', 210],
    ['roomMix', 90],
    ['roomTone', 800],
    ['roomRoute', 2],
  ] as StudyProcess[]) {
    const out = processStudy(clean, rate, fx);
    expect(out.every((x) => Math.abs(x) <= 0.841)).toBe(true);
  }
});
