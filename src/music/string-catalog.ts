import { frequency, OPEN_MIDI } from './guitar';
import { equivalentMass, poundPerInch, requiredForce, solidMass } from './string-physics';

/**
 * Selected historical measurements, not current retail specifications.
 * D’Addario String Tension Guide, columns Item # / UW (lb per inch).
 * https://www.daddario.com/globalassets/pdfs/accessories/tension_chart_13934.pdf
 * Key = thousandths of an inch. Value = published UW × 10^8.
 */
const historical = {
  PL: {
    7: 1085,
    8: 1418,
    8.5: 1601,
    9: 1794,
    9.5: 1999,
    10: 2215,
    10.5: 2442,
    11: 2680,
    11.5: 2930,
    12: 3190,
    13: 3744,
    14: 4342,
    15: 4984,
    16: 5671,
    17: 6402,
    18: 7177,
    19: 7997,
    20: 8861,
    22: 10722,
    24: 12760,
    26: 14975,
  },
  NW: {
    17: 5524,
    18: 6215,
    20: 7495,
    22: 9184,
    24: 10857,
    26: 12671,
    28: 14666,
    30: 17236,
    32: 19347,
    34: 21590,
    36: 23964,
    38: 26471,
    39: 27932,
    42: 32279,
    44: 35182,
    46: 38216,
    48: 41382,
    49: 43014,
    52: 48109,
    54: 53838,
    56: 57598,
    59: 64191,
    60: 66542,
    62: 70697,
    64: 74984,
    66: 79889,
    68: 84614,
    70: 89304,
    72: 94124,
    74: 98869,
    80: 115011,
  },
  PB: {
    20: 8106,
    22: 9876,
    23: 10801,
    24: 11682,
    25: 12686,
    26: 13640,
    27: 14834,
    29: 17381,
    30: 18660,
    32: 21018,
    34: 23887,
    35: 25365,
    36: 26830,
    39: 31125,
    42: 36722,
    45: 41751,
    47: 45289,
    49: 49151,
    52: 55223,
    53: 56962,
    59: 70535,
    60: 73039,
    64: 82780,
    70: 96833,
  },
  NYL: {
    24: 1628,
    27: 2060,
    28: 2216,
    29: 2377,
    30: 2543,
    31: 2716,
    32: 2894,
    33: 3078,
    34: 3267,
    38: 4081,
    39: 4298,
    40: 4522,
    41: 4751,
  },
  NYLW: {
    24: 7408,
    26: 9438,
    28: 10511,
    29: 11667,
    30: 12419,
    31: 12821,
    33: 17913,
    34: 19270,
    35: 20667,
    36: 22105,
    40: 28260,
    41: 28319,
    42: 30466,
    43: 33302,
    45: 36470,
    48: 41400,
  },
};

export type Material = keyof typeof historical;
export type Wire = {
  kind: Material;
  gauge: number;
  mass: number; // g/m
  origin: 'guide' | 'manual' | 'solid';
  density?: number;
};
export const materials = {
  PL: 'Сталь без обмотки',
  NW: 'Сталь в никелированной обмотке',
  PB: 'Сталь в фосфорной бронзе',
  NYL: 'Нейлон без обмотки',
  NYLW: 'Нейлон в посеребрённой меди',
};
export const isNylon = (kind: Material) => kind === 'NYL' || kind === 'NYLW';
export const isPlain = (kind: Material) => kind === 'PL' || kind === 'NYL';
export const inMillimetres = (wire: Wire) => wire.gauge * 0.0254;
export const gaugeText = (gauge: number) => (gauge / 1000).toFixed(Number.isInteger(gauge) ? 3 : 4);
export function wireCode(w: Wire) {
  return (w.kind === 'NYLW' ? 'NYL' : w.kind) + gaugeText(w.gauge).slice(2) + (w.kind === 'NYLW' ? 'W' : '');
}
export function choices(kind: Material): Wire[] {
  return Object.entries(historical[kind])
    .map(([g, mass]) => ({
      kind,
      gauge: +g,
      mass: mass * 1e-8 * poundPerInch,
      origin: 'guide' as const,
    }))
    .sort((a, b) => a.gauge - b.gauge);
}
export function fromGuide(kind: Material, gauge: number): Wire {
  const picked = choices(kind).find((w) => w.gauge === gauge);
  if (!picked) throw new RangeError('Нет данных для этого калибра');
  return picked;
}
export function fromDensity(kind: Material, gauge: number, density: number): Wire {
  if (!isPlain(kind)) throw new RangeError('Для обмотки нужна масса всей струны');
  return { kind, gauge, density, mass: solidMass(gauge * 0.0254, density), origin: 'solid' };
}
export function fromMeasurement(kind: Material, gauge: number, mass: number): Wire {
  if (!(Number.isFinite(mass) && mass > 0 && Number.isFinite(gauge) && gauge > 0))
    throw new RangeError('Проверьте калибр и массу');
  return { kind, gauge, mass, origin: 'manual' };
}

export type Count = 6 | 7 | 8;
export type Bundle = { name: string; wires: Wire[]; scale: number };
export type Rig = {
  count: Count;
  treble: number; // speaking lengths in mm at the two edges
  bass: number;
  pitches: number[];
  wires: Wire[];
};
const defaults = [...OPEN_MIDI, 35, 30];
export function tunings(count: Count) {
  const standard = defaults.slice(0, count);
  const drop = [...standard.slice(0, -1), standard[count - 1]! - 2];
  const lower = (arr: number[], n: number) => arr.map((p) => p - n);
  const names = {
    6: ['Ми', 'Ре', 'До'],
    7: ['Си', 'Ля', 'Соль'],
    8: ['Фа♯', 'Ми', 'Ре'],
  } as const;
  const [root, down, low] = names[count];
  const list = [
    { name: root + ' стандарт', pitches: standard },
    { name: 'Ниже на полтона', pitches: lower(standard, 1) },
    { name: down + ' стандарт', pitches: lower(standard, 2) },
    { name: 'Дроп ' + down.toLowerCase(), pitches: drop },
    { name: 'Дроп ' + low.toLowerCase(), pitches: lower(drop, 2) },
  ];
  if (count === 6)
    list.push(
      { name: 'DADGAD', pitches: [62, 57, 55, 50, 45, 38] },
      { name: 'Открытый соль', pitches: [62, 59, 55, 50, 43, 38] },
    );
  return list;
}

// Teaching examples assembled from single strings, not branded product sets.
export function bundles(count: Count): Bundle[] {
  function build(name: string, plain: number[], bass: number[], kind: Material = 'NW', scale = 647.7) {
    return {
      name,
      scale,
      wires: [
        ...plain.map((g) => fromGuide(isNylon(kind) ? 'NYL' : 'PL', g)),
        ...bass.map((g) => fromGuide(kind, g)),
      ],
    };
  }
  if (count === 7)
    return [
      build('Электро · 10–59', [10, 13, 17], [26, 36, 46, 59]),
      build('Электро · 9–54', [9, 11, 16], [24, 32, 42, 54]),
      build('Электро · 11–64', [11, 14, 18], [30, 42, 52, 64]),
    ];
  if (count === 8)
    return [
      build('Электро · 10–74', [10, 13, 17], [30, 42, 54, 64, 74], 'NW', 685.8),
      build('Электро · 9–70', [9, 11, 16], [24, 32, 42, 56, 70], 'NW', 685.8),
      build('Электро · 10–80', [10, 13, 17], [28, 38, 48, 62, 80], 'NW', 685.8),
    ];
  return [
    build('Электро · 10–46', [10, 13, 17], [26, 36, 46]),
    build('Электро · 9–42', [9, 11, 16], [24, 32, 42]),
    build('Электро · 11–49', [11, 14, 18], [28, 38, 49]),
    build('Фосфорная бронза · 10–47', [10, 14], [23, 30, 39, 47], 'PB'),
    build('Фосфорная бронза · 12–53', [12, 16], [24, 32, 42, 53], 'PB'),
    build('Нейлон · 28–42', [28, 32, 40], [28, 34, 42], 'NYLW', 650),
  ];
}

export function newRig(count: Count, bundle = bundles(count)[0]!): Rig {
  if (bundle.wires.length !== count) throw new RangeError('Проверьте число струн');
  return {
    count,
    treble: bundle.scale,
    bass: bundle.scale,
    pitches: tunings(count)[0]!.pitches,
    wires: bundle.wires,
  };
}

export function measure(rig: Rig) {
  const rows = rig.wires.map((wire, i) => {
    const mm = rig.treble + ((rig.bass - rig.treble) * i) / (rig.count - 1);
    const midi = rig.pitches[i]!;
    const hz = frequency(midi);
    const force = requiredForce(mm, wire.mass, hz);
    return { wire, mm, midi, hz, force };
  });
  return { rows, total: rows.reduce((sum, r) => sum + r.force, 0) };
}

/** Compare by string number. Keep the construction selected for B, choose the
 * closest documented linear density. No extrapolation beyond the catalogue. */
export function compare(a: Rig, b: Rig) {
  if (a.count !== b.count) throw new RangeError('Для сравнения нужно одинаковое число струн');
  const left = measure(a);
  const right = measure(b);
  const rows = right.rows.map((current, i) => {
    const ref = left.rows[i]!;
    const target = equivalentMass(current.mm, ref.force, current.hz);
    const variants = choices(current.wire.kind);
    const closest = variants.reduce((best, next) =>
      Math.abs(next.mass - target) < Math.abs(best.mass - target) ? next : best,
    );
    const outside =
      target < variants[0]!.mass * (1 - 1e-9) || target > variants[variants.length - 1]!.mass * (1 + 1e-9);
    return {
      ref,
      ...current,
      target,
      closest,
      outside,
      change: current.force / ref.force - 1,
      residual: closest.mass / target - 1,
    };
  });
  return { rows, left: left.total, right: right.total, change: right.total / left.total - 1 };
}

/** An explicit user measurement takes priority over any catalogue guess. */
export function matchRig(a: Rig, b: Rig): Rig {
  return { ...b, wires: compare(a, b).rows.map((r) => (r.wire.origin === 'guide' ? r.closest : r.wire)) };
}
