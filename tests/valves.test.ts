import { expect, it } from 'vitest';
import { processStudy } from '../server/press/study-effects';
import { recovery, transfer, valveScales, valveStage, type ValveKey } from '../src/music/valves';
const fs = 24000;
const clean = Float32Array.from({ length: fs }, (_, i) => 0.21 * Math.sin((440 * Math.PI * i) / fs));
const level = (d: Float32Array) => Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length);
const tone = (wave: Float32Array, k: number) => {
  let c = 0,
    s = 0;
  for (let i = 12000; i < wave.length; i++) {
    const p = (k * 2 * Math.PI * 220 * i) / fs;
    c += wave[i] * Math.cos(p);
    s += wave[i] * Math.sin(p);
  }
  return Math.hypot(c, s) / 6000;
};
for (const key of Object.keys(valveScales) as ValveKey[])
  it('сравнение на одном действующем уровне · ' + key, () => {
    for (const amount of valveScales[key]) {
      const y = processStudy(clean, fs, [key, amount]);
      expect(level(y)).toBeCloseTo(level(clean), 5);
      expect(y.length).toBe(clean.length);
      expect(level(valveStage(new Float32Array(999), fs, key, amount))).toBe(0);
      expect(y.every((x) => Math.abs(x) < 0.86)).toBe(true);
    }
  });
it('связывает изгиб с ростом третьей гармоники и нарушением симметрии', () => {
  const [a, b, c] = valveScales.driveIn.map((v) => tone(valveStage(clean, fs, 'driveIn', v), 3));
  expect(c).toBeGreaterThan(b);
  expect(b).toBeGreaterThan(a);
  const [x, y, z] = valveScales.asym.map((v) => tone(valveStage(clean, fs, 'asym', v), 2));
  expect(x).toBeLessThan(1e-6);
  expect(y).toBeGreaterThan(0.002);
  expect(z).toBeGreaterThan(y);
  for (const n of [0.05, 0.25, 0.7]) expect(-transfer(-n, 5, 0)).toBeCloseTo(transfer(n, 5, 0), 8);
});
it('после паузы сильнее первая атака, без просадки ровные звуки совпадают', () => {
  const two = clean.slice();
  two.fill(0, fs / 4, (fs * 3) / 4);
  const [a, b, c] = valveScales.droop.map((v) => {
    const q = valveStage(two, fs, 'droop', v);
    const r = level(q.slice(0, 480)),
      s = level(q.slice(4800, 5280)),
      t = level(q.slice(18000, 18480));
    expect(t / r).toBeGreaterThan(0.92);
    return s / r;
  });
  expect(a).toBeCloseTo(1, 1);
  expect(b).toBeLessThan(a);
  expect(c).toBeLessThan(b);
  expect(recovery(0.4, 0.17)).toBeCloseTo(0.4 / Math.E);
});
