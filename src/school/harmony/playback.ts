import { renderPluck } from '../../music/strings';
import { meters, type Progression } from './model';

export const patterns = {
  strum: 'Удар в начале такта',
  beats: 'Удары по долям',
  picked: 'Перебор восьмыми',
  bass: 'Только бас',
};
export type Pattern = keyof typeof patterns;
type Attack = { time: number; duration: number; voices: number[]; accent: boolean; click: boolean };
export function score(progression: Progression, pattern: Pattern, click: boolean) {
  const eighth = 30 / progression.bpm;
  const perBeat = progression.meter === '6/8' ? 3 : 2;
  const barTime = meters[progression.meter] * eighth;
  const events: Attack[] = [];
  for (const [bar, item] of progression.bars.entries()) {
    for (let step = 0; step < item.eighths; step++) {
      const time = bar * barTime + step * eighth;
      const beat = step % perBeat === 0;
      if (click && beat) events.push({ time, duration: 0.065, voices: [-1], accent: step === 0, click: true });
      if (pattern === 'picked') {
        const top = item.midi.length - 1;
        const string = top - Math.abs(top - (step % (top * 2)));
        events.push({
          time,
          duration: Math.min(3, item.eighths - step) * eighth,
          voices: [item.midi[string]],
          accent: beat,
          click: false,
        });
      } else if (step === 0 || (beat && pattern === 'beats')) {
        events.push({
          time,
          duration: pattern === 'beats' ? perBeat * eighth : barTime,
          voices: pattern === 'bass' ? [item.midi[0]] : item.midi,
          accent: step === 0,
          click: false,
        });
      }
    }
  }
  return { duration: progression.bars.length * barTime, barTime, eighth, perBeat, events };
}

type Cursor = (bar: number, beat: number) => void;
const sampleRate = 24000;
export function harmonyPlayer() {
  let ctx: AudioContext | undefined;
  const cache = new Map<number, AudioBuffer>();
  const playing = new Set<AudioBufferSourceNode>();
  let output: GainNode | undefined;
  let generation = 0;
  let interval: number | undefined;
  let volume = 0.72;

  function setVolume(gain: number) {
    volume = Math.max(0, Math.min(gain, 1));
    if (ctx && output) output.gain.setTargetAtTime(volume, ctx.currentTime, 0.015);
  }
  function stop() {
    generation++;
    if (interval !== undefined) window.clearInterval(interval);
    interval = undefined;
    if (output && ctx) {
      const old = output;
      output = undefined;
      old.gain.setTargetAtTime(0, ctx.currentTime, 0.006);
      for (const source of playing) source.stop(ctx.currentTime + 0.04);
      playing.clear();
      window.setTimeout(() => old.disconnect(), 70);
    }
  }
  function dispose() {
    stop();
    cache.clear();
    if (ctx) {
      void ctx.close().catch(() => {});
      ctx = undefined;
    }
  }
  async function play(track: ReturnType<typeof score>, loop: boolean, update: Cursor, finish: () => void) {
    stop();
    const id = generation;
    const audio = (ctx ??= new AudioContext());
    if (audio.state !== 'running') await audio.resume();
    if (generation !== id) return;
    const pitches = new Set(track.events.flatMap((e) => e.voices));
    let rendered = 0;
    for (const midi of pitches) {
      if (cache.has(midi)) continue;
      const wave = renderPluck(
        { label: '', midi: midi === -1 ? 70 : midi, colour: midi === -1 ? 'attack' : 'plain' },
        sampleRate,
        4,
      );
      const buffer = audio.createBuffer(1, wave.length, sampleRate);
      buffer.copyToChannel(wave, 0);
      cache.set(midi, buffer);
      if (++rendered % 3 === 0) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
        if (generation !== id) return;
      }
    }
    const bus = audio.createGain();
    bus.gain.value = volume;
    bus.connect(audio.destination);
    output = bus;
    function attack(event: Attack, start: number) {
      const end = start + event.duration;
      for (const [index, midi] of event.voices.entries()) {
        const begin = start + index * 0.014;
        const source = audio.createBufferSource();
        source.buffer = cache.get(midi)!;
        const gain = audio.createGain();
        const level = (event.click ? 1.75 : 0.73 / Math.sqrt(event.voices.length)) * (event.accent ? 1 : 0.72);
        gain.gain.setValueAtTime(level, begin);
        gain.gain.setValueAtTime(level, Math.max(begin, end - 0.045));
        gain.gain.linearRampToValueAtTime(0, end);
        source.connect(gain).connect(bus);
        playing.add(source);
        source.onended = () => {
          playing.delete(source);
          source.disconnect();
          gain.disconnect();
        };
        source.start(begin);
        source.stop(end + 0.001);
      }
    }
    const zero = audio.currentTime + 0.055;
    let index = 0,
      cycle = 0,
      lastBar = -1,
      lastBeat = -1;
    // UI timers only extend the scheduling horizon. The audio clock controls
    // every pluck and the exact gap-free boundary of each repeat.
    function tick() {
      if (generation !== id) return;
      const elapsed = audio.currentTime - zero;
      if (!loop && elapsed >= track.duration) {
        stop();
        finish();
        return;
      }
      if (loop && elapsed > (cycle + 1) * track.duration) {
        cycle = Math.floor(elapsed / track.duration);
        index = 0;
      }
      while (index < track.events.length) {
        const event = track.events[index];
        const offset = cycle * track.duration + event.time;
        if (offset > elapsed + 0.22) break;
        if (offset >= elapsed - 0.035) attack(event, zero + offset);
        index++;
        if (loop && index === track.events.length) {
          cycle++;
          index = 0;
        }
      }
      if (elapsed < 0) return;
      const pos = elapsed % track.duration;
      const bar = Math.floor(pos / track.barTime);
      const beat = Math.floor((pos % track.barTime) / (track.eighth * track.perBeat));
      if (lastBar !== bar || lastBeat !== beat) {
        lastBar = bar;
        lastBeat = beat;
        update(bar, beat);
      }
    }
    tick();
    interval = window.setInterval(tick, 38);
  }
  return { stop, dispose, setVolume, play };
}
