// Monophonic pitch in concert tuning. Input is mono PCM centred near 0.
export type Pitch = { hz: number; clarity: number; rms: number; peak: number };
export const frequency = (midi: number, a4 = 440) => a4 * 2 ** ((midi - 69) / 12);
export const cents = (hz: number, referenceHz: number) => 1200 * Math.log2(hz / referenceHz);
export const nearestMidi = (hz: number, a4 = 440) => Math.round(69 + 12 * Math.log2(hz / a4));
export const WINDOW_SECONDS = 0.112;
export const STEP_SECONDS = 0.04;
const MIN_HZ = 31,
  MAX_HZ = 1800;

// Normalise the overlapping windows separately. This lets the energy of a plucked
// note decay between repetitions. Remove DC so a biased input cannot look periodic.
function correlation(x: Float32Array, lag: number) {
  let dot = 0,
    left = 0,
    right = 0;
  for (let i = lag; i < x.length; i++) {
    const a = x[i - lag]!,
      b = x[i]!;
    dot += a * b;
    left += a * a;
    right += b * b;
  }
  return dot / Math.sqrt(left * right || 1);
}

export function detectPitch(samples: Float32Array, sampleRate: number): Pitch | null {
  if (
    !Number.isFinite(sampleRate) ||
    sampleRate < 8000 ||
    sampleRate > 384000 ||
    samples.length < sampleRate * 0.018
  )
    return null;
  // Bound cost for callers that pass an entire take. The streaming UI passes a window.
  if (samples.length > sampleRate * 0.15) samples = samples.subarray(-Math.round(sampleRate * WINDOW_SECONDS));
  // Very low-rate files need more than 4 samples/cycle for the parabolic peak fit.
  if (sampleRate < 16000) {
    const up = new Float32Array(samples.length * 2);
    for (let i = 0; i < samples.length; i++) {
      const a = samples[i - 1] ?? samples[i]!,
        b = samples[i]!,
        c = samples[i + 1] ?? b,
        d = samples[i + 2] ?? c;
      up[i * 2] = b;
      up[i * 2 + 1] = (9 * (b + c) - a - d) / 16;
    }
    samples = up;
    sampleRate *= 2;
  }
  let mean = 0,
    peak = 0,
    energy = 0;
  for (let i = 0; i < samples.length; i++) {
    mean += samples[i]!;
    peak = Math.max(peak, Math.abs(samples[i]!));
  }
  if (!Number.isFinite(mean) || peak < 0.002) return null;
  mean /= samples.length;
  const signal = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i]! - mean;
    signal[i] = x;
    energy += x * x;
  }
  const rms = Math.sqrt(energy / samples.length);
  if (rms < 0.0012) return null;
  // Coarse search after a box low pass, then refine a few samples at the original
  // rate. Keep at least 6 samples per cycle even at the top of the working range.
  const stride = Math.max(1, Math.floor(sampleRate / 11200));
  const bins = stride === 1 ? signal : new Float32Array(Math.floor(signal.length / stride));
  if (stride > 1) {
    for (let i = 0, k = 0; i < bins.length; i++) {
      let s = 0;
      for (let j = 0; j < stride; j++) s += signal[k++]!;
      bins[i] = s / stride;
    }
  }
  const limit = Math.min(Math.floor(bins.length * 0.44), Math.ceil(sampleRate / (MIN_HZ * stride)) + 1);
  const minLag = Math.max(2, Math.floor(sampleRate / (MAX_HZ * stride)));
  const peaks: { lag: number; v: number }[] = [];
  let prev = 1,
    before = 1,
    best = 0,
    crossed = false;
  for (let i = 1; i <= limit; i++) {
    const v = correlation(bins, i);
    if (v < 0.1) crossed = true;
    if (crossed && i - 1 >= minLag && prev > before && prev >= v && prev > 0.74) {
      peaks.push({ lag: (i - 1) * stride, v: prev });
      best = Math.max(best, prev);
    }
    before = prev;
    prev = v;
  }
  // Prefer the first plausible period over nearly equal integer multiples. Full
  // rate refinement matters for very small lags as well as strong upper partials.
  let top = 0;
  const refined: { lag: number; v: number }[] = [];
  for (const candidate of peaks) {
    if (candidate.v < best - 0.18) continue;
    let lag = candidate.lag,
      v = -1;
    for (let t = candidate.lag - stride; t <= candidate.lag + stride; t++) {
      const r = correlation(signal, t);
      if (r > v) {
        lag = t;
        v = r;
      }
    }
    const left = correlation(signal, lag - 1),
      right = correlation(signal, lag + 1);
    const delta = (0.5 * (left - right)) / (left - 2 * v + right || 1);
    if (!Number.isFinite(delta) || Math.abs(delta) > 0.6) continue;
    const clarity = Math.min(1, v + 0.25 * (right - left) * delta);
    const exact = lag + delta;
    const hz = sampleRate / exact;
    if (hz < MIN_HZ || hz > MAX_HZ || clarity < 0.79) continue;
    refined.push({ lag: exact, v: clarity });
    top = Math.max(top, clarity);
    if (clarity > 0.996) break;
  }
  const match = refined.find((r) => r.v >= top - 0.014);
  return match ? { hz: sampleRate / match.lag, clarity: match.v, rms, peak } : null;
}

export type Frame = { at: number; pitch: Pitch | null; peak: number };
export type Take = { pcm: Float32Array; rate: number; frames: Frame[] };

// Analysis time is the centre of the actual samples for both live and file input.
export function scanFrame(pcm: Float32Array, rate: number, offset: number): Frame {
  const samples = pcm.subarray(offset, offset + Math.round(rate * WINDOW_SECONDS));
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]!));
  return { at: (offset + samples.length / 2) / rate, pitch: detectPitch(samples, rate), peak };
}

export function scan(pcm: Float32Array, rate: number): Frame[] {
  const frames: Frame[] = [];
  const jump = Math.round(rate * STEP_SECONDS),
    size = Math.round(rate * WINDOW_SECONDS);
  if (!Number.isFinite(rate) || rate < 8000 || rate > 384000) return frames;
  for (let i = 0; i + size <= pcm.length; i += jump) frames.push(scanFrame(pcm, rate, i));
  return frames;
}
