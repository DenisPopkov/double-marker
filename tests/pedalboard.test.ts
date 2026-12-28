import { expect, it } from 'vitest';
import { processStudy } from '../server/press/study-effects';
const r = 1000;
const a = new Float32Array(2000);
a[900] = 0.4;
a[1000] = -0.6;
it('отличает убранный вход от глушения выхода и прохода мимо тюнера', () => {
  const [by, front, end] = [0, 1, 2].map((k) => processStudy(a, r, ['footMute', k]));
  expect(by[1000]).toBeCloseTo(-0.27);
  expect(front[1000]).toBe(0);
  expect(front[1150]).toBeCloseTo(0.4 * 0.45 * 0.58);
  expect(front[1250]).toBe(0);
  expect(end[900]).toBeCloseTo(0.4 * 0.45);
  expect(end.slice(1000).every((x) => x === 0)).toBe(true);
});
it('переносит перегруз до, после эха и в прямую ветвь', () => {
  const [pre, post, side] = [0, 1, 2].map((k) => processStudy(a, r, ['footOrder', k]));
  expect(pre[900]).toBeCloseTo(post[900]);
  expect(pre[900]).toBeCloseTo(side[900]);
  expect(pre[1150]).toBeCloseTo(pre[900] * 0.58);
  expect(post[1150]).toBeGreaterThan(pre[1150]);
  expect(side[1150]).toBeCloseTo(0.8 * 0.45 * 0.58 * 0.4);
});
it('удвоение перед ограничителем и после него по-разному меняет уровень', () => {
  const [base, before, after] = [0, 1, 2].map((k) => processStudy(a, r, ['footBoost', k]));
  expect(before[900]).toBeGreaterThan(base[900]);
  expect(after[900]).toBeCloseTo(2 * base[900]);
  expect(after[900]).toBeGreaterThan(before[900]);
});
