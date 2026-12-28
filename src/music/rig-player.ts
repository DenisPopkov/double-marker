import {studyFetch} from '../lib/host';
import { renderRig, type Rendered } from './rig-dsp';
import { compare, measure, normalizeIR, tail } from './rig-signal';
import type { Guitar, Phrase, Rig, Side } from './rig';

export type Channel = { rig: Rig; guitar: Guitar };
export type AudioFile = { name: string; audio: AudioBuffer };
export type RigPlan = {
  A: Channel;
  B: Channel;
  phrase: Phrase;
  track?: AudioFile;
  ir?: AudioFile;
  quiz?: boolean;
};
export type Pair = Record<Side, Rendered> & { duration: number };
type Stem = { source: AudioBufferSourceNode; gain: GainNode };
type Playing = Record<Side, Stem> & { pair: Pair; start: number; offset: number };
type Mix = { side: Side; volume: number; loop: boolean; match: boolean };
type Cached = { input: AudioBuffer; ir?: AudioBuffer; rig: Rig; length: number; data: Rendered };
export const sides: Side[] = ['A', 'B'];

function mono(ctx: AudioContext, source: AudioBuffer, ir: boolean) {
  if (source.numberOfChannels < 1 || source.numberOfChannels > 2) throw Error('Подходит моно или стерео.');
  if (source.duration > (ir ? 1 : 20))
    throw Error(
      ir ? 'Нужен WAV-импульс не длиннее секунды.' : 'Выберите отрывок продолжительностью до 20 секунд.',
    );
  if (!ir && source.duration < 0.1) throw Error('Выберите фрагмент длиннее 0,1 секунды.');
  const a = source.getChannelData(0),
    b = source.numberOfChannels === 2 ? source.getChannelData(1) : a;
  const input = Float32Array.from(a, (x, i) => (x + b[i]) * 0.5);
  const data = ir ? normalizeIR(input) : input;
  if (!ir && measure(data).peak < 1e-6)
    throw Error('В этом фрагменте нет слышимого звука после сведения в моно.');
  const output = ctx.createBuffer(1, data.length, ctx.sampleRate);
  output.copyToChannel(data, 0);
  return output;
}
function fade(node: GainNode, target: number, at: number) {
  const volume = node.gain;
  const start = volume.value;
  volume.cancelScheduledValues(at);
  volume.setValueAtTime(start, at);
  volume.linearRampToValueAtTime(target, at + 0.016);
}
export function localKind(bytes: Uint8Array) {
  const header = String.fromCharCode(...bytes.subarray(0, 12));
  if (header.startsWith('RIFF') && header.slice(8, 12) === 'WAVE') return 'wav';
  if (
    header.startsWith('ID3') ||
    (bytes.length >= 4 &&
      bytes[0] === 255 &&
      (bytes[1] & 230) === 226 &&
      (bytes[1] & 24) !== 8 &&
      (bytes[2] & 12) !== 12 &&
      (bytes[2] & 240) !== 240)
  )
    return 'mp3';
}

export class RigPlayer {
  private ctx?: AudioContext;
  private active?: Playing;
  private sources = new Map<string, Promise<AudioBuffer>>();
  private cache: Partial<Record<Side, Cached>> = {};
  private abort = new AbortController();
  private mix: Mix = { side: 'A', volume: 55, loop: true, match: true };
  constructor(private readonly ended: () => void) {}
  private context() {
    if (!window.AudioContext || !window.OfflineAudioContext)
      throw Error('Для лаборатории нужен браузер с поддержкой Web Audio.');
    return (this.ctx ??= new AudioContext());
  }
  async importFile(file: File, ir: boolean): Promise<AudioFile> {
    if (!file.size || file.size > (ir ? 2 : 8) * 1024 * 1024)
      throw Error(ir ? 'Нужен импульс WAV до 2 МБ.' : 'Нужен WAV или MP3 до 8 МБ.');
    const raw = await file.arrayBuffer();
    const kind = localKind(new Uint8Array(raw));
    if (!kind || (ir && kind !== 'wav'))
      throw Error(ir ? 'Выберите импульс в формате WAV.' : 'Выберите файл WAV или MP3.');
    const ctx = this.context();
    const decoded = await ctx.decodeAudioData(raw).catch(() => {
      throw Error('Не удалось прочитать аудио. Проверьте формат файла.');
    });
    return { name: file.name, audio: mono(ctx, decoded, ir) };
  }
  private source(ctx: AudioContext, guitar: Guitar, phrase: Phrase) {
    const path = '/api/school/rig/' + guitar + '/' + phrase + '.wav';
    const cached = this.sources.get(path);
    if (cached) return cached;
    const pending = studyFetch(path, {
      signal: this.abort.signal,
      cache: 'no-store',
      credentials: 'omit',
      mode: 'same-origin',
      referrerPolicy: 'strict-origin',
      redirect: 'error',
    })
      .then(async (res) => {
        if (!res.ok) throw Error('Не удалось открыть пример. Проверьте соединение или выберите свой файл.');
        return mono(ctx, await ctx.decodeAudioData(await res.arrayBuffer()), false);
      })
      .catch((e) => {
        this.sources.delete(path);
        throw e;
      });
    this.sources.set(path, pending);
    return pending;
  }
  async prepare(plan: RigPlan): Promise<Pair> {
    const ctx = this.context();
    if (ctx.state !== 'running') await ctx.resume();
    if (ctx.state !== 'running')
      throw Error('Браузер приостановил звук. Снова нажмите кнопку воспроизведения.');
    if (!plan.ir && sides.some((s) => plan[s].rig.cabinet === 'ir'))
      throw Error(
        'Выбран свой кабинет. Подключите WAV-импульс или выберите встроенный кабинет на обоих каналах.',
      );
    const [a, b] = await Promise.all(
      sides.map((k) => plan.track?.audio ?? this.source(ctx, plan[k].guitar, plan.phrase)),
    );
    const room = plan.quiz
      ? 3.5
      : Math.max(tail(plan.A.rig, plan.ir?.audio.duration), tail(plan.B.rig, plan.ir?.audio.duration));
    const length = Math.max(a.length, b.length) + Math.round(room * ctx.sampleRate);
    const render = async (side: Side, input: AudioBuffer) => {
      const rig = plan[side].rig,
        ir = plan.ir?.audio,
        old = this.cache[side];
      if (old?.input === input && old.rig === rig && old.length === length && old.ir === ir) return old.data;
      const data = await renderRig(input, rig, length, ir);
      if (!this.abort.signal.aborted) this.cache[side] = { input, rig, length, ir, data };
      return data;
    };
    const [A, B] = await Promise.all([render('A', a), render('B', b)]);
    return { A, B, duration: length / ctx.sampleRate };
  }
  position() {
    const s = this.active;
    if (!s || !this.ctx) return 0;
    const elapsed = Math.max(0, this.ctx.currentTime - s.start) + s.offset;
    return this.mix.loop ? elapsed % s.pair.duration : Math.min(elapsed, s.pair.duration);
  }
  private levels(pair: Pair) {
    const gains = compare(pair.A.level, pair.B.level, this.mix.match);
    return { A: gains.A * (this.mix.volume / 100) ** 1.5, B: gains.B * (this.mix.volume / 100) ** 1.5 };
  }
  update(next: Mix) {
    const wasLoop = this.mix.loop;
    const current = this.position();
    this.mix = next;
    const session = this.active;
    if (!session || !this.ctx) return;
    if (wasLoop !== next.loop) {
      this.start(session.pair, current);
      return;
    }
    const gains = this.levels(session.pair);
    for (const side of sides)
      fade(session[side].gain, side === next.side ? gains[side] : 0, this.ctx.currentTime);
  }
  start(pair: Pair, offset = 0) {
    const ctx = this.context();
    this.stop();
    const start = ctx.currentTime + 0.012;
    const position = Math.max(0, Math.min(pair.duration - 0.001, offset));
    const gains = this.levels(pair);
    const track = (side: Side): Stem => {
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = pair[side].buffer;
      source.loop = this.mix.loop;
      gain.gain.value = 0;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(this.mix.side === side ? gains[side] : 0, start + 0.012);
      source.connect(gain).connect(ctx.destination);
      return { source, gain };
    };
    const session = (this.active = { A: track('A'), B: track('B'), pair, start, offset: position });
    for (const k of sides) {
      const stem = session[k];
      stem.source.onended = () => {
        stem.source.disconnect();
        stem.gain.disconnect();
        if (k === 'A' && this.active === session) {
          this.active = undefined;
          this.ended();
        }
      };
      // Both sides share the exact audio-clock start time and offset. Only
      // the two gains change when choosing A, B or the concealed X and Y.
      stem.source.start(start, position);
    }
  }
  stop() {
    const before = this.active;
    this.active = undefined;
    if (!before || !this.ctx) return;
    const at = this.ctx.currentTime;
    for (const side of sides) {
      fade(before[side].gain, 0, at);
      before[side].source.stop(at + 0.02);
    }
  }
  forget() {
    this.stop();
    this.cache = {};
    this.sources.clear();
  }
  dispose() {
    this.abort.abort();
    this.forget();
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close();
    this.ctx = undefined;
  }
}
