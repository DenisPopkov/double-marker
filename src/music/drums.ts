// Procedural kit shared by the backing tracks and the rhythm workbooks.
const tau = 2 * Math.PI;
export function random(seed = 7) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
}
export function percussion(
  kind: 'kick' | 'snare' | 'rim' | 'hat' | 'ride' | 'open' | 'shaker',
  seed: number,
  rate: number,
) {
  const kick = kind === 'kick',
    rim = kind === 'rim',
    snare = kind === 'snare',
    ride = kind === 'ride',
    soft = kind === 'shaker';
  const n = Math.round(
    rate * (kick ? 0.42 : rim ? 0.112 : snare ? 0.27 : ride ? 0.54 : kind === 'open' ? 0.27 : 0.128),
  );
  const out = new Float32Array(n);
  const noise = random(seed);
  let phase = 0,
    low = 0,
    prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const x = noise(),
      high = x - prev;
    low += 0.32 * (x - low);
    prev = x;
    let v = 0;
    if (kick) {
      phase += (tau * (51 + 117 * Math.exp(-36 * t))) / rate;
      v = (Math.sin(phase) + 0.15 * Math.sin(2 * phase)) * Math.exp(-12 * t) + high * 0.26 * Math.exp(-192 * t);
    } else if (rim || snare) {
      phase += (tau * (rim ? 452 : 179 + 59 * Math.exp(-38 * t))) / rate;
      v =
        (0.61 * Math.sin(phase) + 0.28 * Math.sin(phase * 1.68)) * Math.exp(-(rim ? 65 : 26) * t) +
        (x - low) * (rim ? 0.8 : 0.61) * Math.exp(-(rim ? 94 : 18) * t) +
        0.35 * high * Math.exp(-160 * t);
    } else {
      const body =
        0.19 * Math.sin(tau * 4387 * t) + 0.115 * Math.sin(tau * 6104 * t) + 0.14 * Math.sin(tau * 8173 * t);
      const decay = ride ? 9 : kind === 'open' ? 19 : soft ? 42 : 62;
      v = (high * 0.45 + (soft ? 0 : body)) * Math.exp(-decay * t);
    }
    out[i] = v * Math.min(i / (soft ? 185 : 16), 1, (n - 1 - i) / 130);
  }
  return out;
}

export type Pattern = 'pulsekit' | 'blastkit' | 'kickkit' | 'stepkit';
export type DrumVoice = 'hat' | 'kick' | 'snare';
export const kitRows: DrumVoice[] = ['hat', 'snare', 'kick'];
export function drumSlots(kit: Pattern, variant: number, slots: number) {
  if (!Number.isInteger(variant) || variant < 0 || variant > 2 || !Number.isInteger(slots) || slots < 1)
    throw Error('Сетка ударных');
  const every = (step: number, start = 0) =>
    Array.from({ length: Math.max(0, Math.ceil((slots - start) / step)) }, (_, i) => start + step * i);
  const hat = every(2);
  if (kit === 'stepkit') return { hat: every(4), kick: every(variant + 3), snare: every(16, 8) };
  if (kit === 'kickkit') return { hat, kick: every([4, 2, 1][variant]), snare: every(8, 4) };
  if (kit === 'blastkit')
    return { hat, kick: every(variant === 2 ? 1 : 2), snare: every(2, variant === 0 ? 1 : 0) };
  const gap = [8, 4, 2][variant];
  return { hat, kick: every(gap), snare: every(gap, gap / 2) };
}
export function backingKit(kit: Pattern, variant: number, length: number, rate: number, eighth: number) {
  if (!(rate > 0 && eighth > 0 && Number.isFinite(rate + eighth))) throw Error('Темп ударных');
  const slots = drumSlots(kit, variant, Math.round((2 * length) / eighth));
  const bus = new Float32Array(length);
  const level = { kick: 0.245, snare: 0.193, hat: 0.105 };
  for (const [i, voice] of kitRows.entries()) {
    const waves = [0, 1, 2].map((j) => percussion(voice, 6098 + 117 * i + 311 * j, rate));
    slots[voice].forEach((n, j) => {
      const at = Math.round((n * eighth) / 2),
        wave = waves[j % waves.length];
      const gain = level[voice] * (n % 4 ? 1 : 1.13);
      for (let k = 0; k < Math.min(wave.length, bus.length - at); k++) bus[at + k] += wave[k] * gain;
    });
  }
  return bus;
}
