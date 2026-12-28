import type { Mix } from '../practice/player';
import { pcmWav, type Wave } from '../practice/recording';
import { beats, type Piece } from './spec';

export type Channel = { gain: number; pan: number; mute: boolean; solo: boolean };
export function channel(index: number): Channel {
  return {
    gain: [0.94, 0.83, 0.71, 0.92][index] ?? 0.72,
    pan: [0, -0.03, -0.3, 0.11][index] ?? 0,
    mute: false,
    solo: false,
  };
}
export function controls(n = 4) {
  return Array.from({ length: n }, (_, i) => channel(i));
}
export function settings(rows: Channel[], volume = 0.82, click = 0): Mix {
  const solo = rows.some((r) => r.solo);
  return {
    volume,
    click,
    tracks: rows.map((c) => (c.mute || (solo && !c.solo) ? 0 : c.gain)),
    pans: rows.map((c) => c.pan),
  };
}
export function accents(meter: Piece['meter']) {
  const length = beats[meter] / 2;
  const grouped = meter === '7/8' || meter === '6/8';
  const ticks = Array.from({ length: grouped ? length : length / 2 }, (_, i) => (grouped ? i : i * 2));
  return {
    length,
    ticks,
    strong: meter === '7/8' ? [0, 2, 4] : meter === '6/8' ? [0, 3] : meter === '5/4' ? [0, 6] : [0],
  };
}
export function stereo(waves: Wave[], mix: Mix) {
  const { samples, rate } = waves[0],
    n = samples.length;
  const left = new Float32Array(n),
    right = new Float32Array(n);
  waves.forEach(({ samples, rate: hz }, i) => {
    if (n !== samples.length || hz !== rate) throw Error('У дорожек разные сетки времени.');
    const level = mix.volume * (mix.tracks[i] ?? 0);
    if (!level) return;
    const a = ((1 + (mix.pans?.[i] ?? 0)) * Math.PI) / 4;
    const l = Math.cos(a) * level,
      r = Math.sin(a) * level;
    for (let j = 0; j < n; j++) {
      left[j] += samples[j] * l;
      right[j] += samples[j] * r;
    }
  });
  let peak = 0,
    rms = 0;
  for (let i = 0; i < n; i++) {
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
    rms += left[i] ** 2 + right[i] ** 2;
  }
  return { rate, left, right, peak, rms: Math.sqrt(rms / (n * 2)) };
}
export function master(waves: Wave[], mix: Mix) {
  const { rate, left, right, peak } = stereo(waves, mix);
  if (peak < 0.00001) throw Error('Микс без звука. Проверьте громкость и выбор дорожек.');
  if (peak > 0.985)
    for (let i = 0; i < left.length; i++) {
      left[i] *= 0.985 / peak;
      right[i] *= 0.985 / peak;
    }
  return pcmWav({ samples: left, rate }, right);
}
export function extract(waves: Wave[], from: number, until: number) {
  return waves.map((w) => ({
    samples: w.samples.subarray(Math.round(from * w.rate), Math.round(until * w.rate)),
    rate: w.rate,
  }));
}
export async function stems(waves: Wave[], labels: string[], info: string) {
  const { zipSync, strToU8 } = await import('fflate');
  const files: Record<string, Uint8Array> = {};
  for (const [i, w] of waves.entries()) {
    files['track-' + String(i + 1).padStart(2, '0') + '.wav'] = new Uint8Array(await pcmWav(w).arrayBuffer());
  }
  files['session.txt'] = strToU8(
    [
      info,
      '',
      ...labels.map((s, i) => i + 1 + ' · ' + s),
      '',
      'Все дорожки от начала выделения, без регуляторов микшера.',
    ].join('\n'),
  );
  const bytes = zipSync(files, { level: 0 });
  return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
}
