import { percussion } from './drums';
export function directional(mode: number, degrees: number) {
  const side = Math.abs(degrees) % 360;
  const c = side === 90 || side === 270 ? 0 : Math.cos((degrees * Math.PI) / 180);
  return mode === 0 ? 1 : mode === 1 ? (1 + c) / 2 : c;
}
/** Three plane waves at one capsule, equal input per comparison, dry mono. */
export function capsuleLesson(input: Float32Array, rate: number, mode: number) {
  const out = input.map((x) => x * 0.62);
  for (const [j, angle] of [90, 180].entries()) {
    const level = directional(mode, angle);
    const track = percussion(j ? 'hat' : 'rim', 1279, rate);
    for (let pos = 0.12 + j * 0.25; pos < out.length / rate; pos += 0.5) {
      const start = Math.round(rate * pos);
      for (let k = 0; k < track.length && start + k < out.length; k++)
        out[start + k] += 0.33 * track[k] * level;
    }
  }
  return out;
}
export function proximityTrial(data: Float32Array, rate: number, db: number) {
  const a = 1 - Math.exp((-2 * Math.PI * 210) / rate);
  const g = 10 ** (db / 20);
  let memory = 0;
  return data.map((x) => {
    memory += a * (x - memory);
    return 0.31 * (x + (g - 1) * memory);
  });
}
export function sumTracks(signal: Float32Array, ms: number, rate: number, second: number) {
  const samples = Math.round((rate * ms) / 1000);
  return signal.map((x, i) => 0.5 * (x + second * (signal[i - samples] ?? 0)));
}
