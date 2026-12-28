import type { Rig } from './rig';

export type Level = { rms: number; peak: number };
export function measure(signal: Float32Array): Level {
  let square = 0,
    peak = 0;
  for (let i = 0; i < signal.length; i++) {
    const value = signal[i];
    if (!Number.isFinite(value)) throw Error('Некорректный уровень сигнала. Проверьте звуковой файл.');
    square += value * value;
    peak = Math.max(peak, Math.abs(value));
  }
  return { rms: Math.sqrt(square / Math.max(signal.length, 1)), peak };
}
export const toGain = (db: number) => 10 ** (db / 20);
export const toDb = (gain: number) => (gain > 0 ? 20 * Math.log10(gain) : -Infinity);
export const peakLimit = 0.82;
// Match the full rendered segment, including both tails. Avoid independently
// clipping the higher crest factor side, which would undo the RMS comparison.
export function compare(a: Level, b: Level, match: boolean) {
  const equal = match && a.rms > 1e-6 && b.rms > 1e-6;
  const target = equal ? Math.min(0.115, (peakLimit * a.rms) / a.peak, (peakLimit * b.rms) / b.peak) : 0;
  const common = Math.min(1, peakLimit / Math.max(1e-8, a.peak, b.peak));
  return { equal, A: equal ? target / a.rms : common, B: equal ? target / b.rms : common };
}
export function peaks(signal: Float32Array, buckets = 170) {
  const summary: number[] = [];
  let max = 1e-5;
  for (let step = 0; step < buckets; step++) {
    const left = Math.floor((signal.length * step) / buckets),
      right = Math.floor((signal.length * (step + 1)) / buckets);
    let y = 0;
    for (let i = left; i < right; i++) y = Math.max(y, Math.abs(signal[i]));
    max = Math.max(max, y);
    summary.push(y);
  }
  return summary.map((y) => Math.round((y / max) * 94) / 100);
}
export function normalizeIR(data: Float32Array) {
  const { peak } = measure(data);
  if (peak < 1e-6) throw Error('Импульс почти пустой. Выберите другой WAV.');
  const start = data.findIndex((v) => Math.abs(v) >= peak * 0.001);
  let energy = 0;
  for (let i = start; i < data.length; i++) energy += data[i] ** 2;
  const gain = 1 / Math.sqrt(energy);
  return Float32Array.from(data.subarray(start), (y) => y * gain);
}
export function shape(drive: number, model: 'soft' | 'clip' | 'fuzz', gate = 0) {
  const curve = new Float32Array(8193);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 4096 - 1;
    curve[i] =
      model === 'soft'
        ? Math.tanh(drive * x)
        : model === 'clip'
          ? Math.max(-1, Math.min(1, drive * x))
          : Math.tanh(drive * Math.max(Math.abs(x) - gate, 0)) * Math.sign(x) * (x < 0 ? 0.74 : 1);
  }
  return curve;
}
// An original, repeatable diffuse response. No external room recordings.
export function chamber(rate: number, decay: number) {
  const samples = new Float32Array(Math.round(rate * decay));
  let seed = 19471,
    filtered = 0;
  for (let i = 0; i < samples.length; i++) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    filtered = 0.62 * filtered + 0.38 * (seed / 2147483648 - 1);
    const t = i / rate;
    samples[i] = filtered * Math.exp((-6.908 * t) / decay) * Math.min(1, t / 0.018);
  }
  return normalizeIR(samples);
}
// A compact speaker approximation using damped modes and a few early
// reflections. A user-supplied IR replaces this stage entirely.
export const speakers = {
  open: { bottom: 93, top: 5600, body: 151, focus: 2480 },
  pair: { bottom: 79, top: 5100, body: 123, focus: 1860 },
  stack: { bottom: 70, top: 4460, body: 106, focus: 1550 },
};
export function speakerImpulse(rate: number, model: keyof typeof speakers, mic: Rig['mic']) {
  const { body, focus } = speakers[model];
  const impulse = new Float32Array(Math.floor(rate * (mic === 'room' ? 0.086 : 0.031)));
  impulse[0] = 1;
  for (let i = 1; i < impulse.length; i++) {
    const t = i / rate;
    impulse[i] =
      (48000 / rate) *
      (0.006 * Math.sin(2 * Math.PI * body * t) * Math.exp(-t / 0.006) +
        0.054 * Math.sin(2 * Math.PI * focus * t) * Math.exp(-t / 0.0006));
  }
  if (model !== 'open') impulse[Math.round(0.00032 * rate)] -= 0.16;
  if (model === 'stack') impulse[Math.round(0.00059 * rate)] += 0.18;
  if (mic === 'room')
    for (const [ms, gain] of [
      [9, 0.31],
      [13.5, -0.17],
      [23, 0.18],
      [34, -0.11],
      [51, 0.07],
      [67, 0.045],
    ])
      impulse[Math.round(ms * 0.001 * rate)] += gain;
  return normalizeIR(impulse);
}
export function tail(rig: Rig, custom = 0) {
  let seconds = rig.cabinet === 'ir' ? custom : rig.cabinet === 'off' ? 0 : rig.mic === 'room' ? 0.086 : 0.031;
  for (const {
    type,
    on,
    values: [first, second, third],
  } of rig.pedals) {
    if (!on) continue;
    if (type === 'reverb' && third > 0) seconds += first + second / 1000;
    if ((type === 'delay' || type === 'echo') && third > 0)
      seconds += (first / 1000) * (second === 0 ? 1 : Math.ceil(Math.log(0.02) / Math.log(second / 100)));
    if (type === 'chorus' || type === 'flanger' || type === 'vibrato') seconds += 0.1;
  }
  return Math.min(4, seconds);
}
