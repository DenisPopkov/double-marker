/** One-dimensional listening experiments. Distances in metres, time in seconds. */
export type MonitorControl = 'wallReturn' | 'deskMix' | 'roomMode';
export const velocity = 343;
export const excessDesk = Math.hypot(1, 0.8) - 1;
export const dipHz = (d: number) => velocity / (4 * d);
export const arrival = (extra: number) => extra / velocity;
export const decayFactor = (rate: number, ms: number) => Math.pow(0.001, 1000 / (rate * ms));
export function monitorPass(data: Float32Array, rate: number, type: MonitorControl, v: number) {
  if (!(Number.isFinite(rate) && rate > 220 && Number.isFinite(v) && v >= 0))
    throw Error('Уточните параметры комнаты');
  if (type === 'roomMode') {
    if (!v) throw Error('Время затухания должно быть положительным');
    // A single rotating pole. At resonance the driven real component
    // approaches A/2 for a sine of amplitude A, before wet scaling.
    const r = decayFactor(rate, v),
      a = (2 * Math.PI * 110) / rate,
      c = r * Math.cos(a),
      s = r * Math.sin(a);
    let f = 0,
      q = 0;
    return data.map((x) => {
      const y = c * f - s * q + (1 - r) * x;
      q = s * f + c * q;
      f = y;
      return 0.32 * x + 1.3 * y;
    });
  }
  if (type === 'deskMix' && v > 100) throw Error('Доля отражения');
  const desk = type === 'deskMix',
    samples = rate * arrival(desk ? excessDesk : (2 * v) / 100),
    mix = desk ? v / 100 : 0.65;
  const lag = Math.floor(samples),
    frac = samples - lag;
  return data.map(
    (x, i) => 0.55 * (x + mix * ((1 - frac) * (data[i - lag] ?? 0) + frac * (data[i - lag - 1] ?? 0))),
  );
}
