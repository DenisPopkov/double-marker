import { scan, scanFrame, STEP_SECONDS, WINDOW_SECONDS, type Frame, type Take } from './pitch';
import { target, type Settings } from './settings';

export const MAX_SECONDS = 30;
export const MAX_BYTES = 8 * 1024 * 1024;
export type Clip = { pcm: Float32Array; rate: number };
export type Source = 'file' | 'microphone' | 'good' | 'mistake';
export type Recording = Take & { source: Source };
export const isDemo = (source: Source) => source === 'good' || source === 'mistake';

function oscillator(base: number, duration: number, deviation: (t: number) => number): Clip {
  const rate = 24000;
  let phase = 0;
  const pcm = Float32Array.from({ length: Math.round(duration * rate) }, (_, i) => {
    const t = i / rate;
    phase += (2 * Math.PI * base * 2 ** (deviation(t) / 1200)) / rate;
    const envelope = Math.min(1, t / 0.015, (duration - t) / 0.09) * Math.exp(-0.26 * t);
    return (
      envelope *
      (0.26 * Math.sin(phase) +
        0.094 * Math.sin(phase * 2 + 0.34) +
        0.05 * Math.sin(phase * 3) +
        0.013 * Math.sin(phase * 4))
    );
  });
  return { rate, pcm };
}
export function reference(hz: number): Clip {
  return oscillator(hz, 1.65, () => 0);
}
// All examples are single original exercise tones. Feed the same pitch detector
// used for imported recordings rather than drawing the intended trajectory.
export function demonstration(s: Settings, mistake = false): Recording {
  const t = target(s);
  const audio = oscillator(t.startHz, s.mode === 'stability' ? s.hold + 1.1 : 2.65, (time) => {
    const ripple = Math.sin(11 * time) * 1.7 + 0.8 * Math.sin(time * 25);
    if (s.mode === 'bend') {
      const u = Math.max(0, Math.min(1, (time - 0.58) / 0.88));
      return ripple + (0.5 - 0.5 * Math.cos(Math.PI * u)) * (s.interval * 100 - (mistake ? 32 : 0));
    }
    if (s.mode === 'stability')
      return ripple + (mistake ? Math.sin(2 * Math.PI * 2.2 * time) * 24 + time * 3 : 0);
    if (s.mode === 'accuracy') return ripple + 10 * Math.exp(-time * 7) + (mistake ? -23 : 0);
    return ripple + (mistake ? 19 : 0) + 11 * Math.exp(-time * 3.4);
  });
  return { ...audio, source: mistake ? 'mistake' : 'good', frames: scan(audio.pcm, audio.rate) };
}

export function mono(source: AudioBuffer): Clip {
  if (![1, 2].includes(source.numberOfChannels)) throw Error('Выберите запись с одним или двумя каналами.');
  if (!Number.isFinite(source.duration) || source.duration > MAX_SECONDS + 0.001 || source.duration < 0.45)
    throw Error('Нужна запись от 0,45 до ' + MAX_SECONDS + ' секунд.');
  let samples = source.getChannelData(0);
  let best = -1;
  for (let channel = 0; channel < source.numberOfChannels; channel++) {
    const data = source.getChannelData(channel);
    let energy = 0;
    for (let i = 0; i < data.length; i++) energy += data[i]! ** 2;
    if (!Number.isFinite(energy)) throw Error('В записи повреждены отсчёты. Выберите другой файл.');
    if (energy > best) {
      samples = data;
      best = energy;
    }
  }
  return { rate: source.sampleRate, pcm: samples.slice() };
}
export function checkFile(file: File) {
  if (!file.size || file.size > MAX_BYTES) throw Error('Выберите непустой аудиофайл объёмом до 8 МБ.');
  if (!/\.(wav|mp3|m4a|ogg|oga|aac|webm|flac|opus)$/i.test(file.name) && !/^audio\//i.test(file.type))
    throw Error('Выберите аудиофайл, например WAV, MP3 или M4A.');
}
export async function scanInChunks(audio: Clip, active: () => boolean) {
  const frames: Frame[] = [];
  const { pcm, rate } = audio;
  const size = Math.round(rate * WINDOW_SECONDS),
    jump = Math.round(rate * STEP_SECONDS);
  let started = performance.now();
  for (let i = 0; i + size <= pcm.length; i += jump) {
    if (!active()) return null;
    frames.push(scanFrame(pcm, rate, i));
    if (performance.now() - started > 16) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      started = performance.now();
    }
  }
  return frames;
}
