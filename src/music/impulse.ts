/** Linear finite filters built from numbers, independent of third-party recordings.
 * Coordinates are relative to the first sample. Returns are deliberately
 * unnormalised as a group so students can observe the effects of cancellation. */
export type ImpulseControl = 'irEdge' | 'irSlice' | 'irFold' | 'irStack';
export const edgeChoices = [700, 1800, 4300] as const;
export const windowChoices = [2, 12, 48] as const;
export const foldChoices = [0, 0.5, 1] as const;
export const ghosts = [
  [0, 1],
  [4, 0.45],
  [10, -0.32],
  [19, 0.27],
  [39, -0.22],
] as const;
export function convolve(x: Float32Array, h: Float32Array, trim = false) {
  if (!h.length || !x.length) return new Float32Array();
  const y = new Float32Array(x.length + (trim ? 0 : h.length - 1));
  for (let i = 0; i < h.length; i++) {
    const g = h[i];
    if (!g) continue;
    const count = Math.min(x.length, y.length - i);
    for (let j = 0; j < count; j++) y[j + i] += x[j] * g;
  }
  return y;
}
export function shapeIR(rate: number, edge: number, low = 82) {
  if (!Number.isFinite(rate) || rate < 8000 || rate > 192000 || !(edge > low && low > 0 && edge < rate / 2))
    throw Error('Проверьте границы фильтра');
  const n = Math.round(rate * 0.016);
  const a = Math.exp((-2 * Math.PI * edge) / rate),
    b = Math.exp((-2 * Math.PI * low) / rate);
  const out = new Float32Array(n);
  let h = (1 - a) / (1 - a ** n),
    l = (1 - b) / (1 - b ** n);
  for (let i = 0; i < n; i++) {
    out[i] = 0.5 * (h - l);
    h *= a;
    l *= b;
  }
  return out;
}
export function spacedIR(rate: number, mode: 'irSlice' | 'irFold', v: number) {
  if (!(rate >= 8000 && rate <= 192000 && v >= 0 && v <= 500)) throw Error('Проверьте окно');
  if (mode === 'irFold') {
    const result = new Float32Array(Math.round(rate * 0.0005) + 1);
    result[0] = 0.5;
    result[result.length - 1] = v * 0.5;
    return result;
  }
  const result = new Float32Array(Math.round((rate * v) / 1000));
  for (const [ms, g] of ghosts) {
    const index = Math.round((rate * ms) / 1000);
    if (index < result.length) result[index] = 0.44 * g;
  }
  return result;
}
export function irPass(x: Float32Array, rate: number, mode: ImpulseControl, value: number) {
  if (mode === 'irSlice' || mode === 'irFold') return convolve(x, spacedIR(rate, mode, value), true);
  if (mode === 'irEdge') return convolve(x, shapeIR(rate, value), true);
  const h = shapeIR(rate, 1800);
  let out = x.slice();
  if (![1, 2, 3].includes(value)) throw Error('Число блоков');
  for (let i = 0; i < value; i++) out = convolve(out, h, true).map((v) => 1.8 * v);
  return out;
}
/** Complex response sampled at a single frequency. */
export function spectrumAt(h: Float32Array, rate: number, hz: number) {
  let re = 0,
    im = 0;
  const omega = (Math.PI * 2 * hz) / rate;
  for (let i = 0; i < h.length; i++) {
    if (!h[i]) continue;
    re += Math.cos(i * omega) * h[i];
    im -= Math.sin(i * omega) * h[i];
  }
  return { re, im, level: Math.hypot(re, im) };
}
