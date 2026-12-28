import { renderPluck } from '../../music/strings';
import { meters } from '../../music/rhythm';
import { pitches, type Card, type Level } from './questions';
import { guideFor, renderCycle, sampleAt } from './pulse';

type Attack = { at: number; length: number; tones: number[] };
export const attacks = (q: Card, entry: number[]): { beats: number; events: Attack[] } => {
  const notes = pitches(q, entry);
  if (q.kind === 'rhythm')
    return {
      beats: 8,
      events: entry.map((step, i) => ({ at: 4 + step / q.level, length: 0.83 / q.level, tones: [notes[i]] })),
    };
  const together = q.kind === 'chords' || (q.kind === 'intervals' && q.level === 4);
  const separate = !together || (q.kind === 'chords' && q.level === 1);
  const events: Attack[] = separate ? notes.map((n, i) => ({ at: i, length: 0.92, tones: [n] })) : [];
  const end = separate ? notes.length : 0;
  if (together) events.push({ at: end, length: 1.95, tones: notes });
  return { beats: end + (together ? 2 : 0), events };
};

// The same isolated string model as the rest of the school. Cache only a few
// notes in the currently open exercise. No server round trip or audio files.
export function voiceBank() {
  const samples = new Map<string, Float32Array>();
  return (midi: number, rate: number) => {
    const key = rate + '-' + midi;
    const existing = samples.get(key);
    if (existing) return existing;
    if (samples.size >= 18) samples.delete(samples.keys().next().value!);
    const v = renderPluck({ midi, label: '', colour: 'plain' }, rate);
    samples.set(key, v);
    return v;
  };
}
export type Voice = ReturnType<typeof voiceBank>;
export function renderNote(midi: number, rate: number, voice: Voice) {
  return mix(
    new Float32Array(Math.round(0.95 * rate)),
    [{ at: 0, length: 0.95, tones: [midi] }],
    rate,
    60,
    voice,
  );
}
export function renderGuide(level: Level, rate: number, bpm: number, voice: Voice) {
  const out = renderCycle(
    { meter: meters[2], parts: 1, bpm, bars: [true, true], accents: [true, false, false, false], volume: 45 },
    rate,
  );
  const events = [0, 4].flatMap((bar) =>
    guideFor(level).map((step) => ({ at: bar + step / 2, length: 0.4, tones: [57] })),
  );
  return mix(out, events, rate, bpm, voice);
}
export function renderCard(q: Card, entry: number[], rate: number, bpm: number, voice: Voice = voiceBank()) {
  const { beats, events } = attacks(q, entry);
  const out =
    q.kind === 'rhythm'
      ? renderCycle(
          {
            meter: meters[2],
            parts: 1,
            bpm,
            bars: [true, true],
            accents: [true, false, false, false],
            volume: 38,
          },
          rate,
        )
      : new Float32Array(sampleAt(beats, bpm, rate));
  return mix(out, events, rate, bpm, voice);
}
function mix(out: Float32Array, events: Attack[], rate: number, bpm: number, voice: Voice) {
  for (const { at, length, tones } of events) {
    const start = sampleAt(at, bpm, rate);
    const until = Math.min(out.length - start, sampleAt(at + length, bpm, rate) - start);
    const gain = 1 / Math.sqrt(tones.length);
    for (const n of tones) {
      const note = voice(n, rate);
      const size = Math.min(until, note.length);
      for (let j = 0; j < size; j++)
        out[start + j] += note[j] * gain * Math.min(1, (size - j - 1) / (0.025 * rate));
    }
  }
  return out;
}

// DOM event timestamps and getOutputTimestamp().performanceTime share the
// Performance clock. Convert epoch-style timestamps before comparing them.
export function eventTime(stamp: number, now: number, origin: number) {
  const relative = stamp > 1e12 ? stamp - origin : stamp;
  return Number.isFinite(relative) && relative > 0 && relative <= now + 20 && relative >= now - 10000
    ? relative
    : now;
}
export function outputTime(
  clock: {
    currentTime: number;
    outputLatency?: number;
    baseLatency?: number;
    getOutputTimestamp?: () => AudioTimestamp;
  },
  when: number,
  now: number,
) {
  const stamp = clock.getOutputTimestamp?.();
  if (stamp?.performanceTime && stamp.contextTime && Math.abs(now - stamp.performanceTime) < 1000) {
    return stamp.contextTime + (when - stamp.performanceTime) / 1000;
  }
  return clock.currentTime + (when - now) / 1000 - ((clock.baseLatency ?? 0) + (clock.outputLatency ?? 0));
}
