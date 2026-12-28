import { connectRig } from './rig-dsp';
import { toGain } from './rig-signal';
import type { Rig } from './rig';

export type LiveMode = 'interactive' | 'balanced';
export type InputSide = 'mix' | 'left' | 'right';
export type AudioRoute = { device: string; channel: InputSide; latency: LiveMode };
export type MeterSample = { dry: number; wet: number };
export type SessionInfo = {
  name: string;
  rate: number;
  channels?: number;
  capture?: number;
  base?: number;
  output?: number;
  sources: { id: string; name: string }[];
  filtered: boolean;
};
export function audioTiming(value?: number) {
  return value != null && Number.isFinite(value) && value >= 0 ? Math.round(value * 10000) / 10 : undefined;
}
function inputLevel(analyser: AnalyserNode, buf: Float32Array<ArrayBuffer>) {
  analyser.getFloatTimeDomainData(buf);
  let v = 0;
  for (const n of buf) v = Math.max(v, Math.abs(n));
  return v;
}
export function curveForMonitor() {
  return Float32Array.from({ length: 4097 }, (_, i) => {
    const x = i / 2048 - 1;
    const k = Math.abs(x);
    return k <= 0.65 ? x : Math.sign(x) * (0.65 + 0.32 * Math.tanh((k - 0.65) / 0.32));
  });
}
type Part = ReturnType<typeof connectRig> & { gain: GainNode };
// Nothing is written to disk or sent over the network. Both analysers sit before
// the final volume control so the user can check levels with monitoring muted.
export class InputRack {
  private live = true;
  private stream?: MediaStream;
  private ctx?: AudioContext;
  private dry?: AnalyserNode;
  private wet?: AnalyserNode;
  private trim?: GainNode;
  private level?: GainNode;
  private input?: MediaStreamAudioSourceNode;
  private splitter?: ChannelSplitterNode;
  private part?: Part;
  private retiring = new Map<Part, number>();
  private buf = new Float32Array(2048);
  private onChange = () =>
    this.lost('Состав звуковых устройств изменился. Проверьте выход и заново включите вход.');
  private ended = () => this.lost('Источник отключился. Подключите устройство и выберите его ещё раз.');
  private onState = () => {
    if (this.live && this.ctx?.state !== 'running')
      this.lost('Браузер приостановил звук. Проверьте наушники перед повторным запуском.');
  };
  constructor(private lost: (message: string) => void) {}
  async open(route: AudioRoute) {
    if (!this.live) throw Error('Запуск отменён.');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
      throw Error('Для живого входа откройте школу по HTTPS или на localhost.');
    if (!window.AudioContext) throw Error('Браузер не поддерживает обработку входа.');
    const ctx = (this.ctx = new AudioContext({ latencyHint: route.latency }));
    const resumed = ctx.resume().catch(() => null);
    const constraints: MediaTrackConstraints & { latency?: { ideal: number } } = {
      echoCancellation: false,
      autoGainControl: false,
      noiseSuppression: false,
      channelCount: { ideal: 2 },
      latency: { ideal: route.latency === 'interactive' ? 0.004 : 0.025 },
      ...(route.device ? { deviceId: { exact: route.device } } : {}),
    };
    const stream = await navigator.mediaDevices.getUserMedia({ audio: constraints, video: false });
    if (!this.live) {
      for (const track of stream.getTracks()) track.stop();
      throw Error('Запуск отменён.');
    }
    this.stream = stream;
    const track = stream.getAudioTracks()[0];
    if (!track || track.readyState !== 'live') throw Error('У выбранного источника нет активной аудиодорожки.');
    track.addEventListener('ended', this.ended);
    await resumed;
    if (!this.live || ctx.state !== 'running')
      throw Error('Браузер не запустил звук. Коснитесь кнопки ещё раз.');
    const settings = track.getSettings() as MediaTrackSettings & { latency?: number };
    this.input = ctx.createMediaStreamSource(stream);
    this.splitter = ctx.createChannelSplitter(2);
    this.trim = ctx.createGain();
    this.dry = ctx.createAnalyser();
    this.dry.channelCount = 1;
    this.dry.channelCountMode = 'explicit';
    this.wet = ctx.createAnalyser();
    this.dry.fftSize = this.wet.fftSize = this.buf.length;
    this.dry.connect(this.trim);
    this.channel(settings.channelCount === 1 ? 'mix' : route.channel);
    const soft = ctx.createWaveShaper();
    soft.curve = curveForMonitor();
    this.level = ctx.createGain();
    this.level.gain.value = 0;
    this.wet.connect(soft).connect(this.level).connect(ctx.destination);
    ctx.addEventListener('statechange', this.onState);
    const devices = (await navigator.mediaDevices.enumerateDevices?.().catch(() => [])) ?? [];
    if (!this.live) throw Error('Запуск отменён.');
    navigator.mediaDevices.addEventListener?.('devicechange', this.onChange);
    const info: SessionInfo = {
      name: track.label || 'Выбранный аудиовход',
      rate: ctx.sampleRate,
      channels: settings.channelCount,
      capture: audioTiming(settings.latency),
      base: audioTiming(ctx.baseLatency),
      output: audioTiming(ctx.outputLatency),
      filtered: !!(settings.echoCancellation || settings.noiseSuppression || settings.autoGainControl),
      sources: devices
        .filter((d) => d.kind === 'audioinput' && !!d.deviceId && d.deviceId !== 'default')
        .map((d, i) => ({ id: d.deviceId, name: d.label || 'Вход ' + (i + 1) })),
    };
    return info;
  }
  channel(side: InputSide) {
    if (!this.live || !this.input || !this.splitter || !this.dry) return;
    this.input.disconnect();
    this.splitter.disconnect();
    if (side === 'mix') this.input.connect(this.dry);
    else {
      this.input.connect(this.splitter);
      this.splitter.connect(this.dry, side === 'left' ? 0 : 1);
    }
  }
  volume(on: boolean, db: number, trim: number) {
    if (!this.live || !this.ctx || !this.level || !this.trim) return;
    const t = this.ctx.currentTime;
    this.trim.gain.setTargetAtTime(toGain(Math.max(-18, Math.min(12, trim))), t, 0.012);
    this.level.gain.setTargetAtTime(on ? toGain(Math.max(-48, Math.min(-9, db))) : 0, t, on ? 0.025 : 0.004);
  }
  measure(): MeterSample {
    return this.live && this.dry && this.wet
      ? { dry: inputLevel(this.dry, this.buf), wet: inputLevel(this.wet, this.buf) }
      : { dry: 0, wet: 0 };
  }
  private remove(part: Part) {
    part.gain.disconnect();
    part.output.disconnect();
    part.dispose();
  }
  wire(rig: Rig, ir?: AudioBuffer) {
    const ctx = this.ctx;
    if (!this.live || !ctx || !this.trim || !this.wet) return;
    const next = { ...connectRig(ctx, this.trim, rig, ir), gain: ctx.createGain() };
    const t = ctx.currentTime;
    const previous = this.part;
    // Changing a rack never leaves a feedback delay or modulator running.
    next.gain.gain.setValueAtTime(0, t);
    next.output.connect(next.gain).connect(this.wet);
    next.gain.gain.linearRampToValueAtTime(1, t + 0.025);
    if (previous) {
      const v = previous.gain.gain;
      v.cancelScheduledValues(t);
      v.setValueAtTime(v.value, t);
      v.linearRampToValueAtTime(0, t + 0.025);
      this.retiring.set(
        previous,
        window.setTimeout(() => {
          this.retiring.delete(previous);
          this.remove(previous);
        }, 80),
      );
    }
    this.part = next;
  }
  close() {
    if (!this.live) return;
    this.live = false;
    navigator.mediaDevices?.removeEventListener?.('devicechange', this.onChange);
    this.ctx?.removeEventListener('statechange', this.onState);
    this.level?.disconnect();
    this.input?.disconnect();
    this.splitter?.disconnect();
    this.dry?.disconnect();
    this.trim?.disconnect();
    this.wet?.disconnect();
    for (const track of this.stream?.getTracks() ?? []) {
      track.removeEventListener('ended', this.ended);
      track.stop();
    }
    if (this.part) this.remove(this.part);
    for (const [part, timer] of this.retiring) {
      window.clearTimeout(timer);
      this.remove(part);
    }
    this.retiring.clear();
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close().catch(() => {});
  }
}
