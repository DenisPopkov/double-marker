/** Mono demonstrations for the amp-simulator book. Not a hardware emulation. */
export type PluginControl = 'monitorPath' | 'extraRate' | 'rideLevel';
export const monitorDelay = 12;
export function faderShape(mode: number, t: number) {
  return 0.17 + 0.83 * (mode === 0 ? Math.min(1, Math.max(0, (t - 0.492) / 0.016)) : mode === 1 ? t : 1 - t);
}
function sinc(x: number) {
  return x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
}
function sincBank(factor: number, width: number, edge: number) {
  const taps = new Float64Array(2 * width + 1);
  let sum = 0;
  for (let i = -width; i <= width; i++) {
    const phi = (Math.PI * i) / width;
    const w = 0.42 + 0.5 * Math.cos(phi) + 0.08 * Math.cos(2 * phi);
    sum += taps[i + width] = sinc((i * edge) / factor) * w;
  }
  return taps.map((v) => v / sum);
}
export function overdrive(data: Float32Array, factor: number) {
  if (![1, 2, 4].includes(factor)) throw Error('Кратность частоты');
  const clip = (x: number) => 0.31 * Math.tanh(23 * x);
  if (factor === 1) return data.map(clip);
  // Bandlimited interpolation onto the finer grid, saturation, reconstruction
  // with a guard band. Both symmetric filters are centred for offline alignment.
  const width = 10 * factor;
  const hi = new Float32Array(data.length * factor);
  const interpolate = sincBank(factor, width, 0.98);
  for (let i = 0; i < data.length; i++) {
    const x = data[i] * factor;
    if (!x) continue;
    const at = i * factor;
    for (let j = Math.max(0, at - width); j <= Math.min(hi.length - 1, at + width); j++)
      hi[j] += x * interpolate[j - at + width];
  }
  for (let i = 0; i < hi.length; i++) hi[i] = clip(hi[i]);
  const low = sincBank(factor, width, 0.88);
  const result = new Float32Array(data.length);
  for (let i = 0; i < result.length; i++) {
    let value = 0;
    const at = i * factor;
    for (let j = Math.max(0, at - width); j <= Math.min(hi.length - 1, at + width); j++)
      value += hi[j] * low[j - at + width];
    result[i] = value;
  }
  return result;
}
export function pluginPass(data: Float32Array, rate: number, type: PluginControl, mode: number) {
  if (!Number.isFinite(rate) || rate <= 0) throw Error('Проверьте частоту');
  if (type === 'extraRate') return overdrive(data, mode);
  if (![0, 1, 2].includes(mode)) throw Error('Проверьте переключатель');
  if (type === 'rideLevel') return data.map((x, i) => x * faderShape(mode, i / Math.max(1, data.length - 1)));
  const delay = Math.round((rate * monitorDelay) / 1000);
  return data.map((x, i) => {
    const dry = 0.52 * x,
      returned = 0.31 * Math.tanh(10 * (data[i - delay] ?? 0));
    return mode === 0 ? dry : mode === 1 ? returned : dry + returned;
  });
}
