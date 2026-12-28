import {studyFetch} from '../../lib/host';
import type { Entry, Loop, Score } from './model';
import { microphone, maximumTime, type Wave, type Microphone } from './recording';
export type Mix = { tracks: number[]; click: number; volume: number; pans?: number[] };
export type Run = {
  loops: Loop[];
  pick: (ctx: AudioContext, tempo: number, signal: AbortSignal) => Promise<AudioBuffer[]>;
  // A band answer keeps the accompaniment. Offsets are in eighth notes.
  responseMute?: number;
  accents?: { length: number; ticks: number[]; strong: number[] };
  count: number;
  pulse: number;
  record: boolean;
  mix: Mix;
  finish: (wave?: Wave) => void;
  tick: (elapsed: number, level: number) => void;
  failure: (why: string) => void;
};
export type Timbre = 'model' | 'electric' | 'nylon';
export async function loadStems(
  ctx: AudioContext,
  score: Entry,
  timbre: Timbre,
  bpm: number,
  signal: AbortSignal,
) {
  const url = '/api/editions/' + score.id + '/chapters/' + score.chapter + '/audio/' + score.key + '.wav?';
  const lanes = score.duet ? ['first', 'second'] : ['both'];
  return Promise.all(
    lanes.map(async (part) => {
      const query = new URLSearchParams({ tempo: String(bpm), part, timbre });
      const res = await studyFetch(url + query, {
        mode: 'same-origin',
        credentials: 'omit',
        cache: 'no-store',
        signal,
      });
      if (!res.ok) throw Error('Не получилось загрузить звук. Проверьте соединение.');
      const samples = await res.arrayBuffer();
      signal.throwIfAborted();
      return ctx.decodeAudioData(samples);
    }),
  );
}
function trigger(ctx: AudioContext, accent: boolean) {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.06), ctx.sampleRate),
    pcm = b.getChannelData(0);
  for (let i = 0; i < pcm.length; i++) {
    const t = i / ctx.sampleRate;
    pcm[i] = Math.sin(Math.PI * 2 * (accent ? 1550 : 1030) * t) * Math.exp(-102 * t) * 0.52;
  }
  return b;
}
// Schedule on the hardware audio clock; drawing frames never advance the beat.
export class Conductor {
  private ctx?: AudioContext;
  private ctrl?: AbortController;
  private nodes: AudioBufferSourceNode[] = [];
  private gains: GainNode[] = [];
  private pans: StereoPannerNode[] = [];
  private master?: GainNode;
  private click?: GainNode;
  private mic?: Microphone;
  private frame = 0;
  private timeout?: number;
  private release?: () => void;
  context() {
    if (!this.ctx || this.ctx.state === 'closed') this.ctx = new AudioContext({ latencyHint: 'interactive' });
    return this.ctx;
  }
  stop() {
    this.ctrl?.abort();
    this.ctrl = undefined;
    if (this.timeout) clearTimeout(this.timeout);
    this.release = undefined;
    cancelAnimationFrame(this.frame);
    this.mic?.close();
    this.mic = undefined;
    for (const node of this.nodes) {
      node.onended = null;
      node.stop();
      node.disconnect();
    }
    this.nodes = [];
    for (const n of this.gains) n.disconnect();
    for (const p of this.pans) p.disconnect();
    this.pans = [];
    this.gains = [];
    this.master?.disconnect();
    this.click?.disconnect();
    this.click = undefined;
    this.master = undefined;
  }
  close() {
    this.stop();
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close();
    this.ctx = undefined;
  }
  finishEarly() {
    this.release?.();
  }
  setMix(settings: Mix, live = true) {
    const ctx = this.ctx;
    if (!ctx) return;
    function ramp(node: GainNode | undefined, g: number) {
      if (!node) return;
      if (live) node.gain.setTargetAtTime(g, ctx!.currentTime, 0.009);
      else node.gain.value = g;
    }
    ramp(this.master, settings.volume);
    ramp(this.click, settings.click);
    this.gains.forEach((g, i) => ramp(g, settings.tracks[i] ?? 0));
    this.pans.forEach((p, i) => {
      const v = settings.pans?.[i] ?? 0;
      if (live) p.pan.setTargetAtTime(v, ctx.currentTime, 0.009);
      else p.pan.value = v;
    });
  }
  async start(run: Run) {
    this.stop();
    const ctrl = new AbortController();
    this.ctrl = ctrl;
    const { signal } = ctrl;
    const end = run.loops.at(-1)?.end ?? 0;
    const finish = () => {
      if (signal.aborted) return;
      try {
        const result = this.mic?.take();
        this.stop();
        run.finish(result);
      } catch {
        this.stop();
        run.failure('Микрофон не прислал звук. Проверьте вход или откройте свой файл.');
      }
    };
    try {
      if (end <= 0 || end > 900) throw Error('Сократите число повторов до 15 минут или меньше.');
      if (run.record && end > maximumTime)
        throw Error('Одна запись длится до трёх минут. Выберите меньше повторов.');
      const ctx = this.context();
      await ctx.resume();
      signal.throwIfAborted();
      const tempi = [...new Set(run.loops.map((l) => l.bpm))];
      const buffers = new Map<number, AudioBuffer[]>();
      // A few concurrent requests keep latency bounded without a burst of dozens.
      const worker = async () => {
        while (tempi.length) {
          const bpm = tempi.shift()!;
          signal.throwIfAborted();
          buffers.set(bpm, await run.pick(ctx, bpm, signal));
        }
      };
      await Promise.all([worker(), worker()]);
      signal.throwIfAborted();
      if (run.record) {
        const input = await microphone(ctx, signal);
        if (signal.aborted) {
          input.close();
          return;
        }
        this.mic = input;
      }
      if (ctx.state !== 'running') await ctx.resume();
      signal.throwIfAborted();
      const first = run.loops[0];
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.gains = buffers.get(first.bpm)!.map(() => {
        const gain = ctx.createGain();
        if (run.mix.pans) {
          const pan = ctx.createStereoPanner();
          this.pans.push(pan);
          gain.connect(pan).connect(this.master!);
        } else gain.connect(this.master!);
        return gain;
      });
      this.click = ctx.createGain();
      this.click.connect(this.master);
      const intro = ctx.createGain();
      intro.gain.value = 0.55;
      intro.connect(this.master);
      this.setMix(run.mix, false);
      const clicks = [trigger(ctx, false), trigger(ctx, true)];
      const origin = ctx.currentTime + 0.16;
      this.mic?.arm(origin, end + 0.18);
      const fire = (buffer: AudioBuffer, dest: GainNode, at: number, offset = 0, duration?: number) => {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(dest);
        source.start(origin + at, offset, duration);
        this.nodes.push(source);
      };
      const countBeat = first.start / Math.max(1, run.count);
      if (run.accents && run.count) {
        for (const tick of run.accents.ticks)
          fire(clicks[Number(run.accents.strong.includes(tick))], intro, (tick * 30) / first.bpm);
      } else for (let i = 0; i < run.count; i++) fire(clicks[Number(i === 0)], intro, countBeat * i);
      for (const pass of run.loops) {
        const pack = buffers.get(pass.bpm)!;
        pack.forEach((buffer, i) => {
          if (pass.response && (run.responseMute === undefined || i === run.responseMute)) return;
          const gain = ctx.createGain();
          gain.connect(this.gains[i]);
          const start = origin + pass.start,
            end = origin + pass.end,
            fade = Math.min(0.004, pass.length / 8);
          // A cropped note must not pop. Preserve its original transient at a clean onset.
          gain.gain.setValueAtTime(pass.from > 0 ? 0 : 1, start);
          gain.gain.linearRampToValueAtTime(1, start + fade);
          gain.gain.setValueAtTime(1, end - fade);
          gain.gain.linearRampToValueAtTime(0, end);
          fire(buffer, gain, pass.start, pass.from, pass.length);
        });
        const interval = (run.pulse * 30) / pass.bpm;
        if (run.accents) {
          const { length, ticks, strong } = run.accents;
          for (let bar = 0; (bar * 30) / pass.bpm < pass.length - 0.0001; bar += length) {
            for (const tick of ticks) {
              const time = ((bar + tick) * 30) / pass.bpm;
              if (time < pass.length - 0.0001)
                fire(
                  clicks[Number(strong.includes(tick))],
                  this.click!,
                  pass.start + time,
                  0,
                  Math.min(0.058, pass.length - time),
                );
            }
          }
        } else if (interval > 0)
          for (let i = 0; interval * i < pass.length - 0.0001; i++)
            fire(
              clicks[Number(!i)],
              this.click!,
              pass.start + interval * i,
              0,
              Math.min(0.058, pass.length - interval * i),
            );
      }
      this.release = finish;
      let previous = -1;
      const update = () => {
        if (signal.aborted) return;
        const t = ctx.currentTime - origin;
        if (t >= end + (run.record ? 0.29 : 0.03)) {
          finish();
          return;
        }
        if (t >= 0 && t - previous > 1 / 55) {
          run.tick(t, this.mic?.level() ?? 0);
          previous = t;
        }
        this.frame = requestAnimationFrame(update);
      };
      this.frame = requestAnimationFrame(update);
      this.timeout = window.setTimeout(
        () => {
          if (!signal.aborted) {
            this.stop();
            run.failure('Воспроизведение прервано. Запустите ещё раз.');
          }
        },
        (end + 15) * 1000,
      );
    } catch (e) {
      if (signal.aborted) return;
      this.stop();
      run.failure(
        e instanceof Error && /^[А-ЯЁ]/.test(e.message)
          ? e.message
          : 'Браузер не запустил звук. Проверьте соединение и нажмите ещё раз.',
      );
    }
  }
}
export const pulseFor = (score: Score) => (score.meter === '6/8' ? 3 : 2);
