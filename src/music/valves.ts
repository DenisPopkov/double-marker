/** A teaching model, not a circuit simulation. Each of the three experiments
 * varies one independent control. The input is normalised guitar voltage.
 * The output is not a measurement of SPL or the voltage on a valve pin. */
export const valveScales = { driveIn: [1, 5, 18], asym: [0, 0.55, 1.2], droop: [0, 0.55, 0.92] } as const;
export type ValveKey = keyof typeof valveScales;
export function transfer(x: number, drive: number, bias: number) {
  return Math.tanh(x * drive + bias) - Math.tanh(bias);
}
export function recovery(initial: number, seconds: number) {
  return initial * Math.exp(-seconds / 0.17);
}
export function valveStage(data: Float32Array, rate: number, what: ValveKey, amount: number) {
  if (!(rate > 0 && Number.isFinite(rate + amount))) throw Error('Проверьте частоту и регулятор');
  const drive = what === 'driveIn' ? amount : 5;
  const bias = what === 'asym' ? amount : 0;
  const depth = what === 'droop' ? amount : 0;
  // Four linear sub-steps, two low-pass sections before decimation, DC blocker.
  const pole = 1 - Math.exp((-2 * Math.PI * Math.min(5000, rate * 0.23)) / (4 * rate));
  const dcPole = 1 - Math.exp((-2 * Math.PI * 16) / rate);
  const att = 1 - Math.exp(-1 / (rate * 0.025)),
    rel = 1 - recovery(1, 1 / rate);
  let last = 0,
    mem = 0,
    lo = 0,
    hi = 0,
    dc = 0,
    energy = 0,
    top = 0,
    raw = 0;
  const y = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    for (let k = 1; k <= 4; k++) {
      const u = last + (x - last) * (k / 4);
      const v = transfer(u, drive, bias);
      lo += pole * (v - lo);
      hi += pole * (lo - hi);
    }
    last = x;
    dc += dcPole * (hi - dc);
    const e = Math.min(1, Math.abs(x) * 4);
    mem += (e > mem ? att : rel) * (e - mem);
    const sample = (hi - dc) * (1 - depth * mem);
    raw += x * x;
    energy += sample * sample;
    top = Math.max(top, Math.abs(sample));
    y[i] = sample;
  }
  // Match energy if there is enough peak headroom.
  const level = energy > 0 ? Math.min(Math.sqrt(raw / energy), 0.85 / top) : 0;
  for (let i = 0; i < y.length; i++) y[i] *= level;
  return y;
}
