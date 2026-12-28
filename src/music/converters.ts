/** Intentionally simplified faults for classroom listening. */
export function crossover(x: number, gap: number) {
  return x > gap ? x - gap : x < -gap ? x + gap : 0;
}
export function foldHz(f: number, fs: number) {
  if (!(fs > 0) || !Number.isFinite(fs + f)) throw Error('Проверьте частоту отсчётов');
  return Math.abs(f - fs * Math.round(f / fs));
}
export function sampleAndHold(x: Float32Array, step: number) {
  if (!Number.isInteger(step) || step < 1) throw Error('Шаг должен быть целым и положительным');
  return x.map((_, i) => x[i - (i % step)]);
}
export function bufferMs(frames: number, rate: number) {
  return (1000 * frames) / rate;
}
