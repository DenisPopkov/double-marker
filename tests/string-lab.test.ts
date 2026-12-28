import { describe, expect, it } from 'vitest';
import { frequency } from '../src/music/guitar';
import {
  equivalentMass,
  forceUnits,
  fundamental,
  harmonics,
  nearestPitch,
  nodes,
  poundPerInch,
  renderComparison,
  requiredForce,
  shape,
  solidMass,
  waveSpeed,
  type Experiment,
} from '../src/music/string-physics';
import {
  bundles,
  choices,
  compare,
  fromDensity,
  fromGuide,
  fromMeasurement,
  matchRig,
  measure,
  newRig,
  tunings,
  wireCode,
  type Material,
} from '../src/music/string-catalog';

const sample: Experiment = {
  mm: 647.7,
  force: 80,
  mass: equivalentMass(647.7, 80, 110),
  sensor: 0.15,
  pluck: 0.2,
  observation: 'magnetic',
};
describe('Струна между двумя опорами', () => {
  it('согласует частоту, скорость волны, массу и силу в единицах СИ', () => {
    expect(waveSpeed(1, 40)).toBeCloseTo(200, 10);
    expect(fundamental(500, 1, 40)).toBeCloseTo(200, 10);
    expect(fundamental(250, 1, 40)).toBeCloseTo(400, 10);
    expect(fundamental(500, 1, 160)).toBeCloseTo(400, 10);
    expect(fundamental(500, 4, 40)).toBeCloseTo(100, 10);
    expect(equivalentMass(500, 40, 200)).toBeCloseTo(1, 10);
    expect(requiredForce(500, 1, 200)).toBeCloseTo(40, 10);
    expect(solidMass(1, 1000)).toBeCloseTo(Math.PI / 4, 10);
    expect(nearestPitch(110)).toEqual({ midi: 45, cents: 0 });
    expect(nearestPitch(440 * 2 ** (-25 / 1200))).toEqual({ midi: 69, cents: -25 });
    expect(nearestPitch(1)).toBeUndefined();
  });
  it('проверяет физические параметры и тип проволоки', () => {
    expect(() => fundamental(0, 1, 50)).toThrow();
    expect(() => waveSpeed(-1, 50)).toThrow();
    expect(() => requiredForce(600, 3, NaN)).toThrow();
    expect(() => harmonics({ ...sample, sensor: 1 })).toThrow();
    expect(() => harmonics({ ...sample, pluck: 0 })).toThrow();
    expect(() => fromDensity('NW', 36, 8000)).toThrow();
    expect(() => fromGuide('PB', 56)).toThrow();
    expect(() => fromMeasurement('PL', 9, 0)).toThrow();
  });
  it('различает отсутствие моды и узел над датчиком', () => {
    const center = harmonics({ ...sample, pluck: 0.5 });
    const node = harmonics({ ...sample, sensor: 0.5 });
    expect(center.filter((h) => h.n % 2 === 0).every((h) => !h.displacement)).toBe(true);
    expect(node[1]!.displacement).not.toBe(0);
    expect(node[1]!.sampling).toBe(0);
    expect(node[1]!.signal).toBe(0);
    const optical = harmonics({ ...sample, observation: 'optical' });
    expect(harmonics(sample)[2]!.signal).toBeCloseTo(optical[2]!.signal * 3, 12);
    expect(nodes(4)).toEqual([0.25, 0.5, 0.75]);
  });
  it('восстанавливает треугольный щипок, закреплённые концы и положение узлов', () => {
    const parts = harmonics(sample);
    const graph = shape(parts, 0);
    const start = graph(0).slice();
    expect(start[0]).toBe(0);
    expect(start[240]).toBe(0);
    expect(start[48]).toBeCloseTo(1, 1);
    expect(start[144]).toBeCloseTo(0.5, 2);
    expect(graph(1)[144]).toBeCloseTo(start[144]!, 12);
    const mode = shape(parts, 2);
    expect(mode(0.25)[120]).toBeCloseTo(0, 12);
    expect(mode(0.25)[60]).toBeCloseTo(-1, 12);
    expect(mode(0.125)[60]).toBeCloseTo(0, 12);
    expect(shape(harmonics({ ...sample, pluck: 0.5 }), 2)(0).every((v) => v === 0)).toBe(true);
  });
  it('сравнивает равные RMS и длительность с запасом по пику и без щелчков на концах', () => {
    const { a, b } = renderComparison(sample, { ...sample, pluck: 0.05, mm: 323.85 }, 44100);
    const rms = (xs: Float32Array) => Math.sqrt(xs.reduce((sum, n) => sum + n * n, 0) / xs.length);
    expect(a.length).toEqual(79380);
    expect(a.length).toEqual(b.length);
    expect(rms(a)).toBeGreaterThan(0.01);
    expect(rms(a)).toBeCloseTo(rms(b), 7);
    for (const xs of [a, b]) {
      expect(Math.abs(xs[0]!)).toBe(0);
      expect(Math.abs(xs.at(-1)!)).toBe(0);
      expect(xs.every((v) => Math.abs(v) <= 0.50001)).toBe(true);
    }
  });
  it('рендерит реальную вторую гармонику на 220 Гц, отбрасывает верх полосы и пустую моду', () => {
    const { a, b } = renderComparison(sample, { ...sample, sensor: 0.5 }, 48000, 2);
    const crossings = a.slice(0, 48000).filter((x, i) => x > 0 && (a[i - 1] ?? 0) <= 0).length;
    expect(Math.abs(crossings - 220)).toBeLessThanOrEqual(1);
    expect(b.every((v) => v === 0)).toBe(true);
    expect(renderComparison(sample, sample, 8000, 33).a.every((v) => v === 0)).toBe(true);
  });
});
describe('Натяжение гитарных комплектов', () => {
  it('проверяет PL010 по справочнику D’Addario для E4 на 25,5 дюйма', () => {
    const plain = fromGuide('PL', 10);
    expect(plain.mass / poundPerInch).toBeCloseTo(0.00002215, 12);
    expect(requiredForce(25.5 * 25.4, plain.mass, frequency(64)) / forceUnits.lbf).toBeCloseTo(16.2, 1);
    expect(wireCode(fromGuide('PL', 8.5))).toBe('PL0085');
    expect(wireCode(fromGuide('NYLW', 28))).toBe('NYL028W');
    expect(fromGuide('NW', 52).mass / poundPerInch).toBeCloseTo(0.00048109, 12);
    for (const kind of ['PL', 'NW', 'PB', 'NYL', 'NYLW'] as Material[]) {
      const list = choices(kind);
      expect(list.every((w, i) => w.mass > 0 && (!i || w.mass > list[i - 1]!.mass))).toBe(true);
    }
  });
  it('проверяет все комплекты и строи на 6, 7 и 8 струн', () => {
    for (const size of [6, 7, 8] as const) {
      for (const kit of bundles(size)) {
        const a = newRig(size, kit);
        const base = measure(a);
        expect(base.rows).toHaveLength(size);
        expect(base.rows.every((r) => r.force > 10 && r.force < 200)).toBe(true);
        expect(matchRig(a, a)).toEqual(a);
        for (const t of tunings(size)) {
          expect(t.pitches).toHaveLength(size);
          const b = { ...a, pitches: t.pitches, bass: 730 };
          const changed = compare(a, b);
          const picked = compare(a, matchRig(a, b));
          expect(changed.rows.at(-1)!.mm).toBeCloseTo(730, 10);
          for (const [i, row] of picked.rows.entries()) {
            expect(Math.abs(row.change)).toBeLessThanOrEqual(Math.abs(changed.rows[i]!.change) + 1e-9);
            expect(row.change).toBeCloseTo(row.residual, 10);
          }
        }
      }
    }
  });
  it('подбирает NW052 вместо NW046 в дроп ре, сохраняя введённую вручную массу', () => {
    const a = newRig(6);
    const b = { ...a, pitches: tunings(6)[3]!.pitches };
    const match = matchRig(a, b);
    expect(match.wires.slice(0, 5)).toEqual(a.wires.slice(0, 5));
    expect(wireCode(match.wires[5]!)).toBe('NW052');
    expect(compare(a, b).rows[5]!.change).toBeCloseTo(2 ** (-4 / 12) - 1, 10);
    const custom = fromMeasurement('NW', 46, 7);
    b.wires = [...b.wires.slice(0, 5), custom];
    expect(matchRig(a, b).wires[5]).toEqual(custom);
    expect(compare(a, { ...b, bass: 400 }).rows[5]!.outside).toBe(true);
    expect(() => compare(a, newRig(7))).toThrow();
  });
});
