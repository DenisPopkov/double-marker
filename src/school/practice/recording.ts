import {siteUrl} from '../../lib/host';
export type Wave = { rate: number; samples: Float32Array };
export const maximumTime = 180;
export function canRecord() {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof AudioWorkletNode !== 'undefined'
  );
}
export const fileHelp =
  'Для микрофона нужен HTTPS или localhost и разрешение браузера. Запишите звук на диктофон и откройте файл здесь.';
export async function importWave(ctx: BaseAudioContext, file: File): Promise<Wave> {
  if (!file.size || file.size > 32 * 1024 * 1024) throw Error('Выберите аудиофайл до 32 МБ.');
  const bytes = await file.arrayBuffer();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(bytes);
  } catch {
    throw Error('Браузер не прочитал запись. Попробуйте WAV PCM или MP3.');
  }
  if (decoded.numberOfChannels > 2 || decoded.duration < 0.16 || decoded.duration > maximumTime)
    throw Error('Подойдёт моно или стерео от 0,16 секунды до трёх минут.');
  const a = decoded.getChannelData(0),
    b = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : a;
  return {
    rate: decoded.sampleRate,
    samples: Float32Array.from(a, (v, i) => Math.max(-1, Math.min(1, (v + b[i]) * 0.5)) || 0),
  };
}
export function pcmWav(wave: Wave, right?: Float32Array) {
  const { samples, rate } = wave;
  const channels = right ? 2 : 1,
    step = 2 * channels;
  if (right && right.length !== samples.length) throw Error('Длины каналов не совпали.');
  const buf = new ArrayBuffer(44 + samples.length * step);
  const view = new DataView(buf);
  function word(at: number, s: string) {
    for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i));
  }
  word(0, 'RIFF');
  view.setUint32(4, buf.byteLength - 8, true);
  word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * step, true);
  view.setUint16(32, step, true);
  view.setUint16(34, 16, true);
  word(36, 'data');
  view.setUint32(40, step * samples.length, true);
  const pcm = (v: number) => Math.round(Math.min(1, Math.max(-1, v)) * (v < 0 ? 32768 : 32767));
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(44 + i * step, pcm(samples[i]), true);
    if (right) view.setInt16(46 + i * step, pcm(right[i]), true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}
export function download(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export function audioBuffer(ctx: BaseAudioContext, wave: Wave) {
  const out = ctx.createBuffer(1, wave.samples.length, wave.rate);
  out.getChannelData(0).set(wave.samples);
  return out;
}
export function envelope(wave: Wave, bars = 140) {
  const step = Math.ceil(wave.samples.length / bars);
  const points = new Float32Array(bars);
  for (let i = 0; i < wave.samples.length; i++) {
    const n = Math.floor(i / step);
    points[n] = Math.max(points[n], Math.abs(wave.samples[i]));
  }
  return points;
}
export function measured(wave: Wave) {
  let top = 0,
    sum = 0;
  for (const v of wave.samples) {
    top = Math.max(top, Math.abs(v));
    sum += v * v;
  }
  const power = Math.sqrt(sum / Math.max(1, wave.samples.length));
  return {
    top,
    power,
    seconds: wave.samples.length / wave.rate,
    gain: Math.min(4, 0.88 / Math.max(0.001, top), 0.102 / Math.max(0.001, power)),
  };
}
const installed = new WeakMap<AudioContext, Promise<void>>();
export async function microphone(ctx: AudioContext, signal: AbortSignal) {
  if (!canRecord()) throw Error(fileHelp);
  let mic: MediaStream;
  try {
    const pending = installed.get(ctx) ?? ctx.audioWorklet.addModule(siteUrl('/record-pcm.js'));
    installed.set(ctx, pending);
    await pending;
    signal.throwIfAborted();
    mic = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      video: false,
    });
  } catch (e) {
    installed.delete(ctx);
    if (signal.aborted) throw e;
    throw Error('Микрофон недоступен. Проверьте разрешение сайта или откройте аудиофайл.');
  }
  const release = () => mic.getTracks().forEach((t) => t.stop());
  if (signal.aborted) {
    release();
    signal.throwIfAborted();
  }
  try {
    const input = ctx.createMediaStreamSource(mic);
    const tap = new AudioWorkletNode(ctx, 'dm-local-input', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      channelCount: 1,
      channelCountMode: 'explicit',
    });
    const silent = ctx.createGain();
    silent.gain.value = 0;
    input.connect(tap).connect(silent).connect(ctx.destination);
    let start = Infinity,
      pcm: Float32Array | undefined,
      peak = 0,
      written = 0;
    let off = false;
    const close = () => {
      if (off) return;
      off = true;
      release();
      tap.port.onmessage = null;
      tap.port.close();
      input.disconnect();
      tap.disconnect();
      silent.disconnect();
      signal.removeEventListener('abort', close);
    };
    signal.addEventListener('abort', close, { once: true });
    tap.port.onmessage = ({ data }: { data: { frame: number; pcm: Float32Array } }) => {
      if (off) return;
      const at = data.frame - start;
      let blockPeak = 0;
      for (const v of data.pcm) blockPeak = Math.max(blockPeak, Math.abs(v));
      peak = Math.max(blockPeak, peak * 0.78);
      if (!pcm || at >= pcm.length || at + data.pcm.length <= 0) return;
      pcm.set(data.pcm.subarray(Math.max(0, -at), Math.min(data.pcm.length, pcm.length - at)), Math.max(0, at));
      written = Math.min(pcm.length, at + data.pcm.length);
    };
    return {
      arm: (when: number, length: number) => {
        if (!(length > 0 && length <= maximumTime + 1))
          throw Error('Ограничьте длительность записи тремя минутами.');
        start = Math.round(when * ctx.sampleRate);
        pcm = new Float32Array(Math.round(length * ctx.sampleRate));
      },
      level: () => peak,
      take: (): Wave => {
        close();
        if (!pcm || !written)
          throw Error('Не получен сигнал с микрофона. Проверьте вход и попробуйте ещё раз.');
        return { rate: ctx.sampleRate, samples: written === pcm.length ? pcm : pcm.slice(0, written) };
      },
      close,
    };
  } catch (e) {
    release();
    throw e;
  }
}
export type Microphone = Awaited<ReturnType<typeof microphone>>;
