import { frequency } from './guitar';

/**
 * A flexible string fixed at both ends. Public inputs use the units on the
 * instrument panel (mm, g/m, N). Conversion to SI happens once per formula.
 * https://kirkmcd.princeton.edu/examples/Ph205/ph205l21.pdf
 * https://www.acs.psu.edu/drussell/guitars/pickups.html
 */
export const poundPerInch = 453.59237 / 0.0254;
export const forceUnits = { N: 1, kgf: 9.80665, lbf: 4.4482216152605 };

function positive(value: number) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError('Нужно положительное число');
  return value;
}

/** For plain, homogeneous round wire only. */
export function solidMass(mm: number, kgM3: number) {
  return positive(kgM3) * Math.PI * (positive(mm) / 2000) ** 2 * 1000;
}

export function waveSpeed(gramsPerMetre: number, newtons: number) {
  return Math.sqrt((positive(newtons) * 1000) / positive(gramsPerMetre));
}

export function fundamental(mm: number, gramsPerMetre: number, newtons: number) {
  return (waveSpeed(gramsPerMetre, newtons) * 500) / positive(mm);
}

export function requiredForce(mm: number, gramsPerMetre: number, hz: number) {
  return (positive(gramsPerMetre) / 1000) * ((positive(hz) * positive(mm)) / 500) ** 2;
}

export function equivalentMass(mm: number, newtons: number, hz: number) {
  return (positive(newtons) * 1000) / ((positive(hz) * positive(mm)) / 500) ** 2;
}

export function nearestPitch(hz: number) {
  const midi = Math.round(69 + 12 * Math.log2(positive(hz) / 440));
  if (midi < 0 || midi > 127) return;
  return { midi, cents: Math.round(1200 * Math.log2(hz / frequency(midi))) };
}

export type Observation = 'magnetic' | 'optical';
export type Experiment = {
  mm: number;
  mass: number;
  force: number;
  /** Distances from the bridge as fractions of the vibrating length. */
  pluck: number;
  sensor: number;
  observation: Observation;
};
export const modes = 48;

/**
 * Signed displacement coefficient for an initial triangular pluck of height 1.
 * The displacement starts at its maximum. Velocity starts at 0, hence the
 * separate sine phase in synthesis. Remove the common 2πf gain for matched A/B.
 */
export function harmonics(x: Experiment, sampleRate = 44100) {
  const base = fundamental(x.mm, x.mass, x.force);
  if (!(x.pluck > 0 && x.pluck < 1 && x.sensor > 0 && x.sensor < 1))
    throw new RangeError('Щипок и датчик должны находиться между опорами');
  const maxHz = 0.45 * positive(sampleRate);
  return Array.from({ length: modes }, (_, i) => {
    const n = i + 1;
    const angle = n * Math.PI;
    const sin = (ratio: number) => {
      const y = Math.sin(angle * ratio);
      return Math.abs(y) < 1e-10 ? 0 : y;
    };
    const displacement = (2 * sin(x.pluck)) / (angle ** 2 * x.pluck * (1 - x.pluck));
    const sampling = sin(x.sensor);
    const signal = displacement * sampling * (x.observation === 'magnetic' ? n : 1);
    const hz = base * n;
    return { n, hz, displacement, sampling, signal, inBand: hz <= maxHz };
  });
}
export type Harmonic = ReturnType<typeof harmonics>[number];

/** Normalised positions strictly between the two fixed ends. */
export function nodes(n: number) {
  if (!Number.isInteger(n) || n < 1 || n > modes) throw new RangeError('Номер гармоники');
  return Array.from({ length: n - 1 }, (_, i) => (i + 1) / n);
}

/**
 * Displacement during one period. Cache the spatial sine terms and reuse
 * the output in the animation loop. A single isolated mode is enlarged.
 */
export function shape(components: Harmonic[], solo: number, steps = 240) {
  const parts = components
    .filter((h) => h.displacement && (!solo || h.n === solo))
    .map((h) => ({
      n: h.n,
      samples: Float64Array.from({ length: steps + 1 }, (_, i) =>
        i === steps
          ? 0
          : Math.sin((Math.PI * h.n * i) / steps) * (solo ? Math.sign(h.displacement) : h.displacement),
      ),
    }));
  const points = new Float64Array(steps + 1);
  return (phase: number) => {
    points.fill(0);
    for (const { n, samples } of parts) {
      const amp = Math.cos(2 * Math.PI * n * phase);
      for (let i = 1; i < steps; i++) points[i] = points[i]! + samples[i]! * amp;
    }
    return points;
  };
}

/**
 * Generate an isolated measurement tone at the actual sample rate. Both
 * trials have the same attack, decay, duration, RMS and peak limit. A solo
 * uses the gain of the corresponding full signal, so spectral nulls stay null.
 */
export function renderComparison(a: Experiment, b: Experiment, rate: number, solo = 0) {
  if (!Number.isFinite(rate) || rate < 8000 || rate > 192000) throw new RangeError('Частота дискретизации');
  const length = Math.round(rate * 1.8);
  const envelope = Float32Array.from({ length }, (_, i) => {
    const t = i / rate;
    return Math.min(1, t / 0.007, (length - i - 1) / (rate * 0.07)) * Math.exp(-1.35 * t);
  });
  function render(trial: Experiment) {
    const full = new Float32Array(length);
    const out = solo ? new Float32Array(length) : full;
    for (const h of harmonics(trial, rate)) {
      if (!h.signal || !h.inBand) continue;
      const delta = (2 * Math.PI * h.hz) / rate;
      const k = 2 * Math.cos(delta);
      const velocity = trial.observation === 'magnetic';
      // y[i + 1] = 2 cos(ω) y[i] − y[i − 1]. Avoid per-sample trig.
      let prev = h.signal * (velocity ? Math.sin(delta) : Math.cos(delta));
      let sample = velocity ? 0 : h.signal;
      for (let i = 0; i < length; i++) {
        full[i] = full[i]! + sample;
        if (solo === h.n) out[i] = sample;
        const next = k * sample - prev;
        prev = sample;
        sample = next;
      }
    }
    let power = 0;
    let peak = 0;
    for (let i = 0; i < length; i++) {
      full[i] = full[i]! * envelope[i]!;
      if (solo) out[i] = out[i]! * envelope[i]!;
      power += full[i]! ** 2;
      peak = Math.max(peak, Math.abs(full[i]!), Math.abs(out[i]!));
    }
    const rms = Math.sqrt(power / length);
    return { out, rms, peak };
  }
  const trials = [render(a), render(b)] as const;
  const target = Math.min(0.075, ...trials.map((c) => (c.peak ? (0.5 * c.rms) / c.peak : Infinity)));
  for (const { out, rms } of trials)
    if (rms) {
      const gain = target / rms;
      for (let i = 0; i < length; i++) out[i] = out[i]! * gain;
    }
  return { a: trials[0].out, b: trials[1].out };
}
