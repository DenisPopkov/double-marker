import { meters, type Meter } from './rhythm';
import { integer, practicePath } from './practice';

export type ClickSettings = { meter: Meter; bpm: number; parts: number; accents: boolean[]; volume: number };
export const minimumTempo = 30;
export const maximumTempo = 240;
export const accentsFor = (meter: Meter) => Array.from({ length: meter.beats }, (_, i) => i === 0);

export function readClick(params: URLSearchParams): ClickSettings {
  const meter = meters.find((m) => m.name === params.get('meter')) ?? meters[2];
  const accents = params.get('accents') ?? '';
  return {
    meter,
    bpm: integer(params.get('bpm'), minimumTempo, maximumTempo, 80),
    parts: integer(params.get('parts'), 1, 4, meter.name === '6/8' ? 3 : 1),
    volume: integer(params.get('volume'), 0, 100, 55),
    accents:
      /^[01]{2,4}$/.test(accents) && accents.length === meter.beats
        ? [...accents].map((s) => s === '1')
        : accentsFor(meter),
  };
}
export function clickPath(s: ClickSettings) {
  return practicePath('/tools/metronome/', {
    meter: s.meter.name,
    bpm: s.bpm,
    parts: s.parts,
    accents: s.accents.map(Number).join(''),
    volume: s.volume,
  });
}

export function nextTap(taps: number[], now: number) {
  if (!Number.isFinite(now) || now < 0) throw new RangeError('Проверьте время нажатия');
  const prior = taps.at(-1);
  const gap = prior === undefined ? Infinity : now - prior;
  if (gap > 2250 || gap < 0) return { taps: [now], bpm: undefined };
  if (gap < 185) return { taps, bpm: undefined };
  const next = [...taps.slice(-7), now];
  const samples = next
    .slice(1)
    .map((t, i) => t - next[i])
    .sort((a, b) => a - b);
  const middle = samples.length >> 1;
  const median = (samples[middle] + samples[samples.length - middle - 1]) / 2;
  const kept = samples.filter((n) => Math.abs(n - median) < 0.28 * median);
  const average = kept.length ? kept.reduce((s, n) => s + n, 0) / kept.length : median;
  const bpm = Math.max(minimumTempo, Math.min(maximumTempo, Math.round(60000 / average)));
  return { taps: next, bpm };
}

// A full measure is one audio buffer. The browser loops it sample-accurately,
// independently of render frames, event-loop delays and screen refresh rate.
export function clickBuffer(s: ClickSettings, rate: number) {
  if (
    !meters.includes(s.meter) ||
    !Number.isInteger(s.bpm) ||
    s.bpm < minimumTempo ||
    s.bpm > maximumTempo ||
    !Number.isInteger(s.parts) ||
    s.parts < 1 ||
    s.parts > 4 ||
    s.accents.length !== s.meter.beats ||
    !Number.isInteger(s.volume) ||
    s.volume < 0 ||
    s.volume > 100 ||
    !Number.isInteger(rate) ||
    rate < 8000 ||
    rate > 192000
  )
    throw new RangeError('Некорректные настройки метронома');
  const length = (rate * 60 * s.meter.beats) / s.bpm;
  const data = new Float32Array(Math.round(length));
  if (!s.volume) return data;
  const pulses = s.meter.beats * s.parts;
  for (let n = 0; n < pulses; n++) {
    const start = Math.round((length * n) / pulses);
    const full = n % s.parts === 0;
    const accent = full && s.accents[n / s.parts];
    const hz = accent ? 1650 : full ? 1160 : 760;
    const amp = (accent ? 0.5 : full ? 0.32 : 0.16) * (s.volume / 100);
    const hit = Math.round(rate * 0.033);
    for (let i = 0; i < hit; i++) {
      const t = i / rate;
      const env = Math.exp(-123 * t) * Math.min(1, t / 0.0007, (hit - i - 1) / (rate * 0.004));
      data[start + i] = amp * env * Math.sin(2 * Math.PI * hz * t);
    }
  }
  return data;
}
