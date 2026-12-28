import { checkFile, MAX_SECONDS, mono, scanInChunks, type Clip, type Recording } from './source';
import { scanFrame, STEP_SECONDS, WINDOW_SECONDS, type Frame } from './pitch';

export function micUnavailable() {
  if (!window.isSecureContext)
    return 'Для микрофона нужен HTTPS или localhost. По обычному HTTP откройте запись или запустите пример.';
  if (!navigator.mediaDevices?.getUserMedia)
    return 'В этом браузере нет доступа к микрофону. Откройте файл или запустите пример.';
  if (!window.AudioContext)
    return 'Здесь недоступен живой звук. Попробуйте пример или откройте другой браузер.';
  return '';
}
export function describeError(error: unknown) {
  switch ((error as Error)?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Доступ к микрофону закрыт. Проверьте разрешение для этого сайта в браузере и системе либо откройте файл.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Микрофон не найден. Подключите вход и попробуйте ещё раз или выберите файл.';
    case 'NotReadableError':
    case 'AbortError':
      return 'Не удалось получить звук с устройства. Проверьте, не занят ли вход другим приложением.';
    case 'EncodingError':
    case 'NotSupportedError':
      return 'Браузер не смог прочитать формат записи. Попробуйте короткий файл WAV или MP3.';
    default:
      return error instanceof Error && error.name === 'Error' && error.message
        ? error.message
        : 'Звук недоступен. Проверьте вход или попробуйте другой файл.';
  }
}
// The render clock can advance by a quantum between reading currentTime and
// copying the analyser. Recover the exact splice point from the shared suffix
// instead of repeating/dropping a block at that boundary.
export function spliceOffset(previous: Float32Array, written: number, window: Float32Array, estimate: number) {
  const size = 96;
  if (written < size || estimate < size) return estimate;
  const matches = (i: number) => {
    if (i < size || i > window.length) return false;
    for (let k = 1; k <= size; k++) if (previous[written - k] !== window[i - k]) return false;
    return true;
  };
  if (matches(estimate)) return estimate;
  for (let shift = 1; shift <= 1024; shift++) {
    if (matches(estimate - shift)) return estimate - shift;
    if (matches(estimate + shift)) return estimate + shift;
  }
  return estimate;
}

function release(stream: MediaStream) {
  for (const track of stream.getTracks()) {
    track.onended = null;
    track.stop();
  }
}

// One short-lived owner per permission request, decode or playback. Dismissing a
// permission prompt is not required for cleanup. A late stream is stopped before
// it can become the next recording.
export class Session {
  private dead = false;
  private context?: AudioContext;
  private stream?: MediaStream;
  private nodes: AudioNode[] = [];
  private timer?: number;
  private playing?: AudioBufferSourceNode;
  private finalize?: (reason: string) => void;
  private open() {
    if (!window.AudioContext)
      throw Error('Звуковой модуль браузера недоступен. Для разбора без звука можно открыть демо.');
    return (this.context = new AudioContext());
  }
  private closeContext() {
    if (this.context) {
      this.context.onstatechange = null;
      if (this.context.state !== 'closed') void this.context.close().catch(() => {});
      this.context = undefined;
    }
  }
  cancel() {
    if (this.dead) return;
    this.dead = true;
    this.finalize = undefined;
    window.clearInterval(this.timer);
    if (this.playing) {
      this.playing.onended = null;
      try {
        this.playing.stop();
      } catch {
        /* It can already be over. */
      }
      this.playing = undefined;
    }
    if (this.stream) release(this.stream);
    this.stream = undefined;
    this.nodes.forEach((node) => node.disconnect());
    this.nodes = [];
    this.closeContext();
  }
  finish(reason = '') {
    if (this.finalize) this.finalize(reason);
    else this.cancel();
  }
  async decode(file: File): Promise<Recording | null> {
    checkFile(file);
    const bytes = await file.arrayBuffer();
    if (this.dead) return null;
    const ctx = this.open();
    let audio: Clip;
    try {
      const buffer = await ctx.decodeAudioData(bytes);
      if (this.dead) return null;
      audio = mono(buffer);
    } finally {
      this.closeContext();
    }
    const frames = await scanInChunks(audio, () => !this.dead);
    return frames && !this.dead ? { ...audio, frames, source: 'file' } : null;
  }
  async play(sound: Clip, offset: number, position: (seconds: number) => void, done: () => void) {
    const ctx = this.open();
    await ctx.resume();
    if (this.dead) return;
    if (ctx.state !== 'running')
      throw Error('Запуск звука приостановлен браузером. Ещё раз нажмите воспроизведение.');
    const buffer = ctx.createBuffer(1, sound.pcm.length, sound.rate);
    buffer.getChannelData(0).set(sound.pcm);
    const source = ctx.createBufferSource();
    const level = ctx.createGain();
    this.nodes.push(source, level);
    this.playing = source;
    source.buffer = buffer;
    source.connect(level);
    level.connect(ctx.destination);
    let peak = 0;
    for (let i = 0; i < sound.pcm.length; i++) peak = Math.max(peak, Math.abs(sound.pcm[i]!));
    const volume = Math.min(2, 0.35 / Math.max(0.001, peak));
    const start = ctx.currentTime;
    const from = offset >= 0 && offset < buffer.duration - 0.02 ? offset : 0;
    const stop = start + buffer.duration - from;
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(volume, start + 0.006);
    level.gain.setValueAtTime(volume, stop - 0.012);
    level.gain.linearRampToValueAtTime(0, stop);
    this.finalize = () => {
      if (this.dead) return;
      this.cancel();
      done();
    };
    source.onended = () => this.finish();
    ctx.onstatechange = () => {
      if (ctx.state !== 'running') this.finish();
    };
    source.start(start, from);
    position(from);
    this.timer = window.setInterval(
      () => position(Math.min(buffer.duration, from + ctx.currentTime - start)),
      40,
    );
  }
  async record(
    onStart: (clock:AudioContext,started:number) => void,
    onData: (frames: Frame[], seconds: number, capture:Clip) => void,
    onDone: (take: Recording | null, reason: string) => void,
  ) {
    const unavailable = micUnavailable();
    if (unavailable) throw Error(unavailable);
    const ctx = this.open();
    const pending = navigator.mediaDevices
      .getUserMedia({
        audio: { echoCancellation: false, autoGainControl: false, noiseSuppression: false, channelCount: 1 },
        video: false,
      })
      .then((stream) => {
        if (this.dead) release(stream);
        else this.stream = stream;
      });
    await Promise.all([ctx.resume(), pending]);
    const stream = this.stream;
    if (this.dead || !stream) return;
    if (ctx.state !== 'running' || !stream.getAudioTracks().some((t) => t.readyState === 'live'))
      throw Error('Нет активного звукового входа. Проверьте выбор микрофона и повторите.');
    const rate = ctx.sampleRate;
    const input = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    this.nodes.push(input, analyser);
    analyser.fftSize = 32768;
    input.connect(analyser);
    // This branch ends at the analyser. In particular there is no live connection
    // to the speakers. The context clock gives the number of fresh PCM samples
    // in each overlapping window, independent of timer jitter.
    const recent = new Float32Array(analyser.fftSize);
    const pcm = new Float32Array(Math.round(MAX_SECONDS * rate));
    const frames: Frame[] = [];
    let written = 0,
      offset = 0,
      ended = false;
    const started = ctx.currentTime;
    const jump = Math.round(rate * STEP_SECONDS),
      size = Math.round(rate * WINDOW_SECONDS);
    const pull = () => {
      const total = Math.min(Math.round((ctx.currentTime - started) * rate), pcm.length);
      if (total <= written) return true;
      const fresh = total - written;
      if (fresh > recent.length) return false;
      analyser.getFloatTimeDomainData(recent);
      const at = spliceOffset(pcm, written, recent, recent.length - fresh);
      const next = recent.subarray(at, at + pcm.length - written);
      pcm.set(next, written);
      written += next.length;
      while (offset + size <= written) {
        frames.push(scanFrame(pcm, rate, offset));
        offset += jump;
      }
      return true;
    };
    this.finalize = (reason) => {
      if (this.dead || ended) return;
      ended = true;
      if (!reason && ctx.state === 'running' && !pull())
        reason = 'Ввод прервался. Оставили часть записи до разрыва.';
      this.cancel();
      onDone(written > 0 ? { pcm: pcm.slice(0, written), rate, frames, source: 'microphone' } : null, reason);
    };
    stream
      .getAudioTracks()
      .forEach(
        (t) =>
          (t.onended = () => this.finish('Микрофон отключён. Проверьте устройство перед следующим дублем.')),
      );
    ctx.onstatechange = () => {
      if (ctx.state !== 'running') this.finish('Браузер приостановил микрофон. Запись остановлена.');
    };
    onStart(ctx,started);
    this.timer = window.setInterval(() => {
      if (this.dead) return;
      if (!pull()) this.finish('Возник перерыв на входе. Сохранили звук до разрыва.');
      else if (written >= pcm.length) this.finish('Запись остановлена через ' + MAX_SECONDS + ' секунд.');
      else onData(frames.slice(), written / rate,{rate,pcm:pcm.subarray(0,written)});
    }, 40);
  }
}
