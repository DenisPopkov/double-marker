import { it, expect } from 'vitest';
import { Group, Box3 } from 'three';
import { vi } from 'vitest';
import { instrument } from '../src/school/anatomy/model';
import {
  pieces,
  catalog,
  fretCount,
  fretY,
  demo,
  remove,
  restore,
  reveal,
  scale,
  strings,
  startOfBoard,
  cableX,
  boardHalf,
  type Perspective,
} from '../src/school/anatomy/instrument';
import { disposeTree } from '../src/school/models/world';

it('Мензура, последовательность ладов и ширина накладки согласованы с шестью струнами', () => {
  expect(fretY(0)).toBeCloseTo(6.48);
  expect(fretY(12)).toBeCloseTo(scale / 2, 10);
  expect(fretY(fretCount)).toBeGreaterThan(startOfBoard);
  expect(strings.map((s) => s.number)).toEqual([6, 5, 4, 3, 2, 1]);
  for (let f = 0; f <= fretCount; f++) {
    const y = fretY(f);
    expect(y / fretY(f + 1)).toBeCloseTo(2 ** (1 / 12), 10);
    const x = strings.map((_, i) => cableX(i, y));
    expect(x.slice().sort((a, b) => a - b)).toEqual(x);
    expect(x.every((v) => Math.abs(v) < boardHalf(y))).toBe(true);
  }
});
it('У каждого из 20 узлов своя геометрия, вопрос и безопасная последовательность снятия', () => {
  expect(new Set(pieces.map((p) => catalog[p].clue)).size).toBe(20);
  let model: Perspective = demo;
  for (let i = 1; i < pieces.length; i++) {
    model = remove(model);
    expect(model.hidden).toHaveLength(i);
    expect(model.hidden).not.toContain(model.part);
  }
  expect(remove(model)).toEqual(model);
  expect(reveal(model, 'rod')).toMatchObject({ part: 'rod', view: 'near', distance: 76 });
  expect(reveal(model, 'rod').hidden).not.toContain('rod');
  while (model.hidden.length) model = restore(model);
  expect(model).toEqual(demo);
});
it('В модели нет потерянных деталей или бесконечных координат', () => {
  const mock = new Proxy({}, { get: () => () => mock }) as unknown as CanvasRenderingContext2D;
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => mock }) });
  const root = new Group();
  try {
    const parts = instrument(root);
    for (const code of pieces) {
      const g = parts[code],
        box = new Box3().setFromObject(g);
      expect(g.children.length).toBeGreaterThan(0);
      expect(box.isEmpty()).toBe(false);
      expect(
        [...box.min.toArray(), ...box.max.toArray()].every((x) => Number.isFinite(x) && x > -2 && x < 8.7),
      ).toBe(true);
    }
    expect(parts.frets.children).toHaveLength(fretCount);
  } finally {
    disposeTree(root);
    vi.unstubAllGlobals();
  }
});
