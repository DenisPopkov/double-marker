import { pitch, type Tone } from '../../academy/model';
import type { Chart, Line } from '../../score/model';
import { phraseBuffer } from '../../music/sequence';
import { kit, grooves, order, slotCount, bassPart, drumParts } from './section';

export const rate = 24000;
export const roles = [...kit, 'bass', 'guitar'] as const;
export type Role = (typeof roles)[number];
export type StemSet = Record<Role, Float32Array>;
export type Span = 0 | 1 | 2 | 3;
export const channels = ['Бочка', 'Малый', 'Хай-хэт', 'Бас', 'Гитара'];
const pattern = (track: Line, index: number) => track.bars[index].map((c) => c.at + 1);
function events(track: Line, index: number, slots: number): Tone[] {
  const row: Tone[] = [];
  let at = 0;
  for (const c of track.bars[index]) {
    if (c.at > at) row.push([[], (c.at - at) / 2]);
    row.push([
      c.fingers.map(([s, f]) => pitch(s, f, track.tuning)),
      c.len / 2,
      c.fx === 'accent' ? 1 : c.fx === 'soft' ? 0.38 : 0.75,
    ]);
    at = c.at + c.len;
  }
  if (at < slots) row.push([[], (slots - at) / 2]);
  return row;
}
export function partsFor(c: Chart, chapter: number, span: Span) {
  const bars =
    span === 3
      ? order.map((k, i) => [k, i])
      : span === 2
        ? [
            [chapter, 0],
            [chapter, 1],
          ]
        : [[chapter, span]];
  return bars.map(([k, i]) => ({
    chapter: k,
    index: i,
    bass: events(c.tracks[1], i, slotCount(k)),
    lead: events(c.tracks[0], i, slotCount(k)),
    hits: [...grooves[k - 1], pattern(c.tracks[1], i), pattern(c.tracks[0], i)],
  }));
}
export type Segment = ReturnType<typeof partsFor>;
export function studioParts(segments: Segment, tempo: number, shift: number): StemSet {
  const bars = segments.length;
  const samples = Math.round(((rate * 15) / tempo) * slotCount(segments[0].chapter));
  const mix = Object.fromEntries(roles.map((r) => [r, new Float32Array(samples * bars)])) as StemSet;
  const guitar = new Map<string, Float32Array>();
  const bass = new Map<string, Float32Array>();
  const drums = new Map<number, Float32Array[]>();
  for (const [i, bar] of segments.entries()) {
    const hit = drums.get(bar.chapter) ?? drumParts(bar.chapter, tempo, rate);
    drums.set(bar.chapter, hit);
    kit.forEach((r, j) => mix[r].set(hit[j], samples * i));
    const l = JSON.stringify(bar.lead),
      b = JSON.stringify(bar.bass);
    if (!guitar.has(l)) {
      let at = 0;
      const sec = 30 / tempo;
      const events = bar.lead.map(([notes, len, v]) => {
        const row = { notes, length: len * sec, start: at * sec, level: v };
        at += len;
        return row;
      });
      guitar.set(l, phraseBuffer(events, at * sec, rate));
    }
    mix.guitar.set(guitar.get(l)!.subarray(0, samples), samples * i);
    const bottom = bass.get(b) ?? bassPart(bar.bass, tempo, rate);
    bass.set(b, bottom);
    mix.bass.set(bottom, samples * i);
  }
  const offset = Math.round((shift * rate) / 1000);
  if (offset) {
    const n = mix.bass.length;
    const source = mix.bass;
    mix.bass = source.map((_, i) => source[(i + n - offset) % n]);
  }
  // Leave headroom for any subset of the five parts.
  const level = [0.82, 0.83, 0.9, 0.93, 0.65];
  let peak = 0;
  for (const [j, key] of roles.entries()) {
    let max = 0;
    const lane = mix[key];
    for (let i = 0; i < lane.length; i++) max = Math.max(max, Math.abs((lane[i] *= level[j])));
    peak += max;
  }
  const gain = 0.89 / Math.max(1, peak);
  for (const k of roles) for (let i = 0; i < mix[k].length; i++) mix[k][i] *= gain;
  return mix;
}
export function sum(bus: StemSet, on: readonly Role[]) {
  const samples = new Float32Array(bus.bass.length);
  for (const id of on) for (let j = 0; j < samples.length; j++) samples[j] += bus[id][j];
  return { samples, rate };
}
