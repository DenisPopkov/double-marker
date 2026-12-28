/** Propagation examples for the equipment books. Not a measured cab IR.
 * 343 m/s, free field, specified gains include the final mix normalisation.
 * angle: 9 equal in-phase sources equally spaced across a 24 cm line.
 * detour: two identical sources separated by a path difference in cm.
 * rear: polarity inversion after an additional 31 cm of travel.
 */
export const cabExamples = { angle: [10, 35, 65], detour: [4, 17, 43], rear: [0.1, 0.5, 1] } as const;
export type CabTrial = keyof typeof cabExamples;
export function foldFrequency(extraCm: number) {
  return 34300 / (2 * extraCm);
}
export function tapsForCabinet(rate: number, mode: CabTrial, v: number) {
  if (!(rate > 0 && rate <= 384000 && v >= 0 && v <= 100 && Number.isFinite(v)))
    throw Error('Проверьте путь и частоту');
  const shifts = new Float64Array(2 + Math.ceil(rate / 343));
  const add = (cm: number, g: number) => {
    const offset = (rate * cm) / 34300,
      i = Math.floor(offset);
    const frac = offset - i;
    shifts[i] += g * (1 - frac);
    shifts[i + 1] += g * frac;
  };
  if (mode === 'angle') {
    for (let j = 0; j < 9; j++) add(3 * j * Math.sin((v * Math.PI) / 180), 1 / 9);
  } else if (mode === 'rear') {
    add(0, 1 / (1 + v));
    add(31, -v / (1 + v));
  } else {
    add(0, 0.5);
    add(v, 0.5);
  }
  return Array.from(shifts, (gain, i) => ({ gain, i })).filter((t) => t.gain !== 0);
}
export function cabLevelAtHz(terms: ReturnType<typeof tapsForCabinet>, rate: number, hz: number) {
  const omega = (2 * Math.PI * hz) / rate;
  let re = 0,
    im = 0;
  for (const { gain, i } of terms) {
    re += gain * Math.cos(omega * i);
    im -= gain * Math.sin(omega * i);
  }
  return Math.hypot(re, im);
}
export function cabProjection(x: Float32Array, rate: number, mode: CabTrial, v: number) {
  const result = new Float32Array(x.length);
  for (const { gain, i } of tapsForCabinet(rate, mode, v)) {
    for (let t = i; t < x.length; t++) result[t] += gain * x[t - i];
  }
  return result;
}
