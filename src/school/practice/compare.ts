import { detectPitch, frequency, cents } from '../tuner/pitch';
import type { Expected } from './model';
import type { Wave } from './recording';

const median = (values: number[]) => {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b),
    n = Math.floor(s.length / 2);
  return s.length % 2 ? s[n] : (s[n] + s[n - 1]) / 2;
};
export function onsets({ rate, samples }: Wave) {
  // A slowly decaying note can ring across a new attack. Combine absolute
  // and differentiated energy, looking for a local rise above its own floor.
  const size = Math.round(rate * 0.005),
    hop = size / rate;
  const envelope: number[] = [];
  let peak = 0;
  for (let i = 0; i < samples.length; i += size) {
    let sum = 0;
    for (let j = i; j < Math.min(i + size, samples.length); j++) {
      const v = samples[j],
        high = v - (samples[j - 1] || 0);
      sum += v * v + high * high * 7;
    }
    const value = Math.sqrt(sum / size);
    peak = Math.max(peak, value);
    envelope.push(value);
  }
  if (peak < 0.0009) return [];
  const power = envelope.map((x, i) => Math.max(x, envelope[i + 1] ?? 0, envelope[i + 2] ?? 0));
  const candidates: { time: number; value: number }[] = [];
  for (let k = 0; k < power.length; k++) {
    const local = power.slice(Math.max(0, k - 12), k);
    const low = local.length ? median(local) : 0;
    const before = Math.max(power[k - 1] || 0, power[k - 2] || 0);
    const now = power[k];
    if (now < peak * 0.038 || now < before * 1.18 || now < low * 1.36 || now - low < peak * 0.028) continue;
    const index = Math.min(k + 2, envelope.length - 1);
    let onset = index;
    while (onset > Math.max(0, index - 3) && envelope[onset - 1] > now * 0.18) onset--;
    const mark = { time: onset * hop, value: now - low };
    const prev = candidates.at(-1);
    if (!prev || mark.time - prev.time >= 0.061) candidates.push(mark);
    else if (mark.value > prev.value * 1.5 && mark.time - prev.time > 0.022)
      candidates[candidates.length - 1] = mark;
  }
  return candidates.map((c) => c.time);
}
export type Assessment = Expected & { actual?: number; offset?: number; pitch?: number; window: number };
export function compare(wave: Wave, targets: Expected[], shift: number, limit = 70) {
  const found = onsets(wave);
  let pos = 0;
  const rows: Assessment[] = targets.map((target, i) => {
    const next = targets[i + 1]?.at ?? Infinity,
      prev = targets[i - 1]?.at ?? -Infinity;
    const focus = target.at + shift;
    const reach = Math.max(0.05, Math.min(0.23, (next - target.at) * 0.49, (target.at - prev) * 0.49));
    const hit: Assessment = { ...target, window: Math.min(limit, Math.round(reach * 850)) };
    while (pos < found.length && found[pos] < focus - reach) pos++;
    if (pos >= found.length || found[pos] > focus + reach) return hit;
    while (pos + 1 < found.length && Math.abs(found[pos + 1] - focus) < Math.abs(found[pos] - focus)) pos++;
    const actual = found[pos++];
    hit.actual = actual;
    hit.offset = Math.round((actual - focus) * 1000);
    if (target.note !== undefined && target.span >= 0.092 && targets.length <= 96) {
      const from = Math.round((actual + 0.026) * wave.rate);
      const end = Math.round((actual + Math.min(0.144, target.span * 0.94)) * wave.rate);
      const pitch = detectPitch(wave.samples.subarray(from, end), wave.rate);
      if (pitch && pitch.clarity > 0.74) hit.pitch = Math.round(cents(pitch.hz, frequency(target.note)));
    }
    return hit;
  });
  const matched = rows.filter((r) => r.offset !== undefined),
    intonated = matched.filter((r) => r.pitch !== undefined);
  const offsets = matched.map((r) => r.offset!);
  const pulse = matched.filter((r) => Math.abs(r.offset!) <= r.window).length;
  const inTune = intonated.filter((r) => Math.abs(r.pitch!) <= 35).length;
  const score = Math.round((100 * pulse) / Math.max(1, rows.length));
  return {
    rows,
    pulse,
    score,
    matched: matched.length,
    count: rows.length,
    extra: found.length - matched.length,
    inTune,
    judged: intonated.length,
    latency: Math.round(median(offsets)),
    deviation: Math.round(median(offsets.map(Math.abs))),
    earliest: found[0],
    peaks: found,
  };
}
