import { describe, it, expect } from 'vitest';
import { works } from '../server/press';
import { playExample } from '../server/press/audio';
import { sessionExample } from '../server/press/lab';
import { duetGain, type Clip, type Tone } from '../src/academy/model';

// Measure the actual PCM at the fundamental and its neighbours independently
// of the synthesizer. Only compare single pitches: muted attacks intentionally
// have no fundamental, and a chord contains several competing harmonics.
function strength(data: Int16Array, rate: number, note: number) {
  const frequency = 440 * 2 ** ((note - 69) / 12);
  const weight = 2 * Math.cos((2 * Math.PI * frequency) / rate);
  let a = 0,
    b = 0;
  for (const value of data) {
    const sample = value + weight * a - b;
    b = a;
    a = sample;
  }
  return a * a + b * b - weight * a * b;
}

function listen(clip: Clip, part: 'first' | 'second', events: Tone[]): Int16Array {
  // Filter tails, fade-ins and isolated harmonics intentionally alter the
  // fundamental or span rests. Check the source score separately in that case.
  if (clip.process || clip.reference || clip.sourceBank) {
    const printed = playExample(clip, part);
    const dry = { ...clip, process: undefined, reference: undefined, sourceBank: undefined };
    const samples = listen(dry, part, events);
    expect(printed.readUInt32LE(40)).toBe(samples.byteLength);
    expect(printed.length).toBe(44 + samples.byteLength);
    const processed = new Int16Array(printed.buffer, printed.byteOffset + 44, samples.length);
    let peak = 0;
    for (const tick of processed) peak = Math.max(peak, Math.abs(tick));
    expect(peak, clip.label).toBeGreaterThan(20);
    expect(peak, clip.label).toBeLessThan(32767);
    return processed;
  }
  const wave = playExample(clip, part);
  const rate = wave.readUInt32LE(24);
  expect(wave.readUInt16LE(22)).toBe(1);
  expect(wave.readUInt16LE(34)).toBe(16);
  expect(wave.readUInt32LE(40)).toBe(wave.length - 44);
  const samples = new Int16Array(wave.buffer, wave.byteOffset + 44, (wave.length - 44) / 2);
  let time = 0;
  const offset = () => Math.round((time * rate * 30) / clip.bpm);
  for (const [notes, duration, volume = 1] of events) {
    const start = offset();
    time += duration;
    const sound = samples.subarray(start, offset());
    let peak = 0;
    for (const value of sound) peak = Math.max(peak, Math.abs(value));
    if (!notes.length) {
      expect(peak, clip.label + ' · пауза').toBe(0);
      continue;
    }
    expect(peak, clip.label).toBeGreaterThan(300);
    expect(peak, clip.label).toBeLessThan(32767);
    if (notes.length !== 1 || volume < 0) continue;
    const sample = sound.subarray(Math.round(rate * 0.015), Math.round(rate * 0.265));
    const note = notes[0];
    const actual = strength(sample, rate, note);
    expect(actual, clip.label + ' · MIDI ' + note).toBeGreaterThan(
      Math.max(strength(sample, rate, note - 1), strength(sample, rate, note + 1)),
    );
  }
  expect(offset(), clip.label).toBe(samples.length);
  return samples;
}
describe.each(works)('Звук в $id', (work) => {
  it('Длина файла, паузы, высота одиночных нот и уровень обеих партий', () => {
    for (const [index, u] of work.units.entries()) {
      const lab = sessionExample(work.id.toLowerCase(), index + 1, u);
      const clips = [...u.audio, ...(lab?.audio ?? []), ...u.tasks.flatMap((q) => (q.ear ? [q.ear] : []))];
      for (const clip of clips) {
        const one = listen(clip, 'first', clip.events);
        if (clip.second) {
          const two = listen(clip, 'second', clip.second);
          expect(two.length).toBe(one.length);
          let combined = 0;
          for (let i = 0; i < one.length; i++)
            combined = Math.max(combined, Math.abs(one[i] + two[i]) * duetGain);
          expect(combined, clip.label + ' · уровень микса').toBeLessThan(32767);
        }
      }
    }
  }, 25_000);
});
