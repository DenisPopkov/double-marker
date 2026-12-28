import { readFileSync } from 'node:fs';
import type { PitchMove, Tone } from '../../src/academy/model';
import { gesturePitch } from './gesture';
import cents from './instruments/cents.json' with { type: 'json' };
import mapping from './instruments/mapping.json' with { type: 'json' };

export type Timbre = 'model' | 'electric' | 'nylon' | 'direct';
const cache = new Map<string, Float32Array>();
// Source recordings are single plucks, CC0. See docs/academy/sound.md.
// Resample a nearby calibrated note, never change the score or the BPM.
export function sampleNote(
  bank: keyof typeof mapping,
  n: number,
  len: number,
  colour: Tone[3],
  motion?: PitchMove,
  travel = len,
) {
  const notes = mapping[bank];
  const key = notes.reduce((a, b) => (Math.abs(a - n) <= Math.abs(b - n) ? a : b));
  const id = bank + '/' + key;
  let pcm = cache.get(id);
  if (!pcm) {
    const buf = readFileSync(new URL('./instruments/' + id + '.pcm', import.meta.url));
    pcm = new Float32Array(buf.length / 2);
    for (let i = 0; i < pcm.length; i++) pcm[i] = buf.readInt16LE(2 * i) / 62000;
    cache.set(id, pcm);
  }
  const out = new Float32Array(len);
  const base = key + ((cents as Record<string, number>)[id] ?? 0) / 100;
  const ratio = 2 ** ((n - base) / 12);
  let x = 0;
  for (let i = 0; i < len; i++) {
    const a = Math.floor(x);
    if (a + 1 >= pcm.length) break;
    const v = pcm[a] + (pcm[a + 1] - pcm[a]) * (x - a);
    const envelope = colour === 'muted' ? Math.exp(-Math.max(0, i / 24000 - 0.085) * 36) : 1;
    out[i] = envelope * (colour === 'overdrive' ? 0.28 * Math.tanh(v * 5.6) : v);
    x += motion
      ? 2 **
        ((gesturePitch(
          n,
          motion,
          motion.carry ? i / (motion.kind === 'glide' ? travel : travel * 2) : i / len,
          i / 24000,
        ) -
          base) /
          12)
      : ratio;
  }
  return out;
}
