import { bassPart, drumParts, slotCount } from '../../src/school/pocket/section';
import { bodyHit, resonate } from '../../src/music/body';
import { harmonic, orderOf } from '../../src/music/partials';
import { referencePluck } from './partials';
import { processStudy } from './study-effects';
import { sampleNote, type Timbre } from './sample-bank';
import type { Clip, Tone } from '../../src/academy/model';
import { renderGesture } from './gesture';
import { renderPluck } from '../../src/music/strings';

// All the phrases are educational examples written here. Reuse the site's isolated
// string model so print notation, playback and the reader cursor share one score.
const rate = 24000;
const plucks = new Map<number, Float32Array>();
function pluck(n: number, samples: number, colour: Tone[3] = 'plain') {
  if (bodyHit(colour)) return resonate(colour, rate);
  const ring =
    (colour !== 'plain' && colour !== 'tap' && !harmonic(colour)) || n < 0 || samples / rate <= 1
      ? 0
      : Math.min(32, 2 ** Math.ceil(Math.log2(samples / rate)));
  const key =
    n +
    128 * ring +
    (colour === 'tap'
      ? 24576
      : colour === 'muted'
        ? 8192
        : colour === 'overdrive'
          ? 16384
          : harmonic(colour)
            ? 32768 * orderOf(colour)
            : 0);
  if (!plucks.has(key))
    plucks.set(
      key,
      renderPluck({ midi: n < 0 ? 52 : n, colour: n < 0 ? 'attack' : colour, label: '' }, rate, ring),
    );
  return plucks.get(key)!;
}

export type Part = 'both' | 'first' | 'second';
export function playExample(
  clip: Clip,
  part: Part = 'both',
  tempo = clip.bpm,
  click: number | number[] = 0,
  timbre: Timbre | ((midi: number, size: number, rate: number) => Float32Array) = 'model',
) {
  // Keep the reference timbre identical across an A/B experiment.
  if (clip.sourceBank) timbre = clip.sourceBank;
  const step = (30 * rate) / tempo;
  const end = Math.round(clip.events.reduce((pos, [, length]) => pos + length, 0) * step);
  const mix = new Float32Array(end);
  function add(events: Tone[]) {
    let pos = 0;
    for (let e = 0; e < events.length; e++) {
      const [notes, length, volume = 1, colour, motion] = events[e];
      const start = Math.round(pos * step);
      pos += length;
      const travel = Math.round(pos * step) - start;
      if (
        motion?.carry &&
        events[e + 1]?.[0][0] === motion.to &&
        !events[e + 1]?.[4] &&
        events[e + 1]?.[0].length === 1 &&
        !clip.reference
      )
        pos += events[++e][1];
      const stop = Math.round(pos * step);
      for (const [j, note] of notes.entries()) {
        const wave =
          clip.reference && volume >= 0
            ? referencePluck(clip.reference, note, stop - start, rate)
            : typeof timbre === 'function'
              ? timbre(note, stop - start, rate)
              : timbre !== 'model' && !harmonic(colour) && volume >= 0 && note >= 0 && stop > start
                ? sampleNote(timbre, note, stop - start, colour, motion, travel)
                : motion
                  ? renderGesture(note, motion, stop - start, rate, travel)
                  : pluck(volume < 0 ? -1 : note, stop - start, colour);
        const at = start + j * Math.round(0.007 * rate);
        const duration = Math.min(wave.length, stop - at);
        const gain = (volume < 0 ? 2 : volume) / Math.sqrt(notes.length);
        for (let i = 0; i < duration; i++)
          mix[at + i] += wave[i] * gain * Math.min(1, (duration - i - 1) / Math.round(rate * 0.04));
      }
    }
  }
  if (clip.rhythmSection) {
    const { chapter, isolated } = clip.rhythmSection;
    const boost = (audio: Float32Array) => {
      if (audio.length !== end) throw Error('Длина партии ритм-секции');
      for (let i = 0; i < end; i++) mix[i] += audio[i];
    };
    if (!isolated && part !== 'second') add(clip.events);
    if (isolated ? part !== 'second' : part !== 'first')
      boost(bassPart(isolated ? clip.events : clip.second!, tempo, rate));
    if (part !== 'first') {
      const bars = Math.round((2 * end) / step / slotCount(chapter));
      for (const track of drumParts(chapter, tempo, rate, bars)) boost(track);
    }
  } else {
    if (part !== 'second') add(clip.events);
    if (part !== 'first' && clip.second) add(clip.second);
  }
  const processed = clip.process
    ? processStudy(
        mix.map((x) => (Math.tanh(x * 1.5) * 28000) / 32768),
        rate,
        clip.process,
        step,
      )
    : undefined;
  if (processed) mix.fill(0);
  if (Array.isArray(click) || click > 0) {
    const pulses = Array.isArray(click)
      ? click
      : Array.from({ length: Math.ceil((end - 0.5) / step / click) }, (_, i) => i * click);
    for (const n of pulses) {
      if (n < 0 || n * step >= end - 0.5) continue;
      const tick = Math.round(n * step);
      for (let i = 0; i < rate * 0.045 && i + tick < end; i++) {
        const t = i / rate;
        mix[tick + i] += Math.sin(t * Math.PI * 2 * (n ? 1400 : 1900)) * Math.exp(-130 * t) * 0.24;
      }
    }
  }
  const pcm = Buffer.alloc(44 + end * 2);
  pcm.write('RIFF', 0);
  pcm.writeUInt32LE(pcm.length - 8, 4);
  pcm.write('WAVEfmt ', 8);
  pcm.writeUInt32LE(16, 16);
  pcm.writeUInt16LE(1, 20);
  pcm.writeUInt16LE(1, 22);
  pcm.writeUInt32LE(rate, 24);
  pcm.writeUInt32LE(rate * 2, 28);
  pcm.writeUInt16LE(2, 32);
  pcm.writeUInt16LE(16, 34);
  pcm.write('data', 36);
  pcm.writeUInt32LE(end * 2, 40);
  for (let j = 0; j < end; j++) {
    const tick = Math.tanh(mix[j] * 1.5) * 28000;
    pcm.writeInt16LE(
      Math.round(processed ? Math.max(-31200, Math.min(31200, processed[j] * 32768 + tick)) : tick),
      44 + 2 * j,
    );
  }
  return pcm;
}
