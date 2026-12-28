/** Articulations for a light palm contact, a fingertip tap, and damped strings.
 * A few short inharmonic resonances, with a repeatable transient. No samples. */
export const bodyNames = {
  K: 'Низкий стук ладонью',
  T: 'Лёгкое касание подушечкой',
  R: 'Щелчок по заглушённым струнам',
} as const;
export type BodyMark = keyof typeof bodyNames;
export function bodyHit(s?: string): s is BodyMark {
  return !!s && Object.hasOwn(bodyNames, s);
}
export const bodyRow = (m: BodyMark) => ({ K: 6, T: 2, R: 4 })[m];
const modes = {
  K: [
    [96, 0.52, 15],
    [187, 0.34, 24],
    [237, 0.14, 30],
    [423, 0.06, 63],
  ],
  T: [
    [237, 0.21, 37],
    [508, 0.39, 52],
    [881, 0.32, 51],
    [1447, 0.18, 79],
  ],
  R: [
    [274, 0.13, 29],
    [1733, 0.09, 39],
    [3160, 0.12, 47],
    [4983, 0.09, 60],
  ],
};
export function resonate(m: BodyMark, rate = 24000) {
  let seed = 1613 + 17 * m.charCodeAt(0),
    previous = 0;
  const data = new Float32Array(Math.round(0.43 * rate));
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    seed = (1664525 * seed + 1013904223) >>> 0;
    const n = seed / 2147483648 - 1,
      hi = n - previous;
    previous = n;
    const pop =
      m === 'R'
        ? 0.35 * hi * Math.exp(-60 * t)
        : m === 'T'
          ? 0.15 * hi * Math.exp(-128 * t)
          : 0.078 * n * Math.exp(-95 * t);
    let v = 0;
    for (const [f, g, a] of modes[m])
      v +=
        g * Math.sin(2 * Math.PI * f * t + (m === 'K' ? 0.78 * (1 - Math.exp(-80 * t)) : 0)) * Math.exp(-t * a);
    data[i] = 0.35 * (v + pop) * Math.min(1, t * 2600);
  }
  return data;
}
