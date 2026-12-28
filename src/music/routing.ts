/** Mono desk exercises. One read/write head, a fixed delay of 240 ms.
 * No modelling of particular hardware or its parameter scales. */
export const routes = {
  driveMix: [0.15, 0.5, 0.95],
  exitTrail: [0, 0.5, 1],
  reserve: [0.05, 0.22, 0.68],
} as const;
export type RouteControl = keyof typeof routes;
export function drivenVoice(x: number) {
  return 0.31 * Math.tanh(11 * x);
}
export function routePass(data: Float32Array, rate: number, trial: RouteControl, value: number) {
  if (!(value >= 0 && value <= 1 && Number.isFinite(rate) && rate > 0 && rate <= 384000))
    throw Error('Проверьте тракт');
  const mid = Math.floor(data.length / 2);
  if (trial === 'driveMix') return data.map((x) => 0.9 * ((1 - value) * x + value * drivenVoice(x)));
  const delay = new Float32Array(Math.max(1, Math.round(rate * 0.24)));
  let cursor = 0;
  const y = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) {
    const x = data[i],
      tap = delay[cursor];
    const old = trial === 'exitTrail';
    const feed = old && i >= mid ? 0 : x;
    const fb = old ? 0.58 : value;
    delay[cursor] = feed + fb * tap;
    cursor = (cursor + 1) % delay.length;
    // 0 mutes old repeats, .5 fades them over one delay, 1 lets them decay naturally
    const level =
      !old || i < mid || value === 1 ? 1 : value === 0 ? 0 : Math.max(0, 1 - (i - mid) / delay.length);
    y[i] = 0.48 * x + 0.2 * level * tap;
  }
  return y;
}
