import { chain, preamp, type Pedal, type Rig } from './rig';
import { chamber, measure, peaks, shape, speakerImpulse, speakers, toGain, type Level } from './rig-signal';

export type Rendered = { buffer: AudioBuffer; level: Level; peaks: number[] };
// Shared signal path for microphone monitoring, the A/B player and exported exercises.
// The caller owns the source and output. Detach a live rack after its level fades out.
export function connectRig(
  ctx: BaseAudioContext,
  input: AudioNode,
  rig: Rig,
  custom?: AudioBuffer,
  duration?: number,
) {
  const rate = ctx.sampleRate;
  if (rig.cabinet === 'ir' && !custom)
    throw Error('Сначала загрузите импульс кабинета или выберите встроенный кабинет.');
  const oscillators: OscillatorNode[] = [];
  const delays: DelayNode[] = [];
  const source = ctx.createGain();
  input.connect(source);
  let active = true;
  function dispose() {
    if (!active) return;
    active = false;
    try {
      input.disconnect(source);
    } catch {}
    source.disconnect();
    for (const osc of oscillators) {
      osc.stop();
      osc.disconnect();
    }
    for (const d of delays) d.disconnect();
  }
  function gain(from: AudioNode, value: number) {
    const node = ctx.createGain();
    node.gain.value = value;
    from.connect(node);
    return node;
  }
  function filter(from: AudioNode, type: BiquadFilterType, freq: number, q = 0.7, amount = 0) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = Math.min(freq, rate * 0.47);
    node.Q.value = q;
    node.gain.value = amount;
    from.connect(node);
    return node;
  }
  function drive(from: AudioNode, factor: number, kind: 'clip' | 'soft' | 'fuzz', gate = 0) {
    const node = ctx.createWaveShaper();
    node.oversample = '2x';
    node.curve = shape(factor, kind, gate);
    from.connect(node);
    return node;
  }
  function mix(from: AudioNode, effect: AudioNode, percent: number) {
    const m = percent / 100;
    const output = ctx.createGain();
    gain(from, 1 - m).connect(output);
    gain(effect, m).connect(output);
    return output;
  }
  function lfo(speed: number, depth: number, to: AudioParam, type: OscillatorType = 'sine') {
    if (!depth) return;
    const osc = ctx.createOscillator();
    osc.frequency.value = speed;
    osc.type = type;
    gain(osc, depth).connect(to);
    osc.start();
    oscillators.push(osc);
    if (duration != null) osc.stop(duration);
  }
  function lag(from: AudioNode, seconds: number) {
    const d = ctx.createDelay(1.1);
    delays.push(d);
    d.delayTime.value = seconds;
    from.connect(d);
    return d;
  }
  function buffer(samples: Float32Array<ArrayBuffer>) {
    const b = ctx.createBuffer(1, samples.length, rate);
    b.copyToChannel(samples, 0);
    return b;
  }
  function convolve(from: AudioNode, response: AudioBuffer) {
    const node = ctx.createConvolver();
    node.normalize = false;
    node.buffer = response;
    from.connect(node);
    return node;
  }
  function pickup(from: AudioNode) {
    switch (rig.pickup) {
      case 'single':
        return filter(filter(from, 'lowshelf', 280, 0.7, -3.5), 'peaking', 3800, 1.2, 4.5);
      case 'double':
        return gain(filter(filter(from, 'lowpass', 4100, 0.5), 'peaking', 1120, 0.85, 4.1), 1.48);
      case 'wide':
        return filter(filter(from, 'lowshelf', 140, 0.7, 1.5), 'peaking', 1860, 0.9, 5);
      case 'active':
        return drive(filter(filter(from, 'highpass', 92), 'highshelf', 3700, 0.7, 2), 2.8, 'soft');
      case 'source':
        return from;
    }
  }
  function pre(from: AudioNode) {
    const a = rig.amp;
    if (a.type === 'off') return from;
    const pre = filter(from, 'highpass', a.type === 'clean' ? 44 : a.type === 'edge' ? 79 : 105);
    const intensity = a.type === 'clean' ? 0.35 : a.type === 'edge' ? 1.65 : 4.6;
    const clipped = drive(pre, a.gain * intensity, 'soft');
    const voiced = a.type === 'lead' ? drive(filter(clipped, 'lowpass', 6700), 2.2, 'soft') : clipped;
    const bass = filter(voiced, 'lowshelf', 110, 0.7, 2.1 * (a.bass - 5));
    const mid = filter(bass, 'peaking', 760, 0.85, 2.6 * (a.middle - 5));
    return filter(mid, 'highshelf', 2100, 0.7, 2.1 * (a.treble - 5));
  }
  function power(from: AudioNode) {
    const amp = rig.amp;
    if (amp.type === 'off') return from;
    const saturated = drive(from, amp.type === 'clean' ? 1 : 1.25, 'soft');
    return gain(filter(saturated, 'highshelf', 3900, 0.7, 1.9 * (amp.presence - 5)), amp.master / 10);
  }
  function cabinet(from: AudioNode) {
    if (rig.cabinet === 'off') return from;
    if (rig.cabinet === 'ir') {
      if (!custom)
        throw Error(
          'Для выбранного кабинета нужен локальный импульс WAV. Загрузите файл или выберите встроенную модель.',
        );
      if (custom.sampleRate !== rate) {
        // An imported IR may have been decoded on a different audio device.
        const src = custom.getChannelData(0),
          ratio = custom.sampleRate / rate;
        const samples = Float32Array.from({ length: Math.max(1, Math.round(src.length / ratio)) }, (_, i) => {
          const t = i * ratio,
            left = Math.floor(t);
          return ratio * ((src[left] ?? 0) * (1 - (t - left)) + (src[left + 1] ?? 0) * (t - left));
        });
        return convolve(from, buffer(samples));
      }
      return convolve(from, custom);
    }
    const speaker = speakers[rig.cabinet];
    const shade = rig.mic === 'edge' ? 0.68 : rig.mic === 'room' ? 0.82 : 1;
    const high = filter(from, 'highpass', speaker.bottom, 1.1);
    const hump = filter(high, 'peaking', speaker.body, 1.15, rig.cabinet === 'stack' ? 4 : 2);
    const first = filter(hump, 'lowpass', speaker.top * shade, 0.8);
    const second = filter(first, 'lowpass', speaker.top * 1.27, 0.2);
    return convolve(second, buffer(speakerImpulse(rate, rig.cabinet, rig.mic)));
  }
  function apply(from: AudioNode, { type, values: [a, b, c] }: Pedal): AudioNode {
    switch (type) {
      case 'boost':
        return gain(filter(filter(from, 'lowshelf', 200, 0.7, b), 'highshelf', 2050, 0.7, c), toGain(a));
      case 'compressor': {
        const comp = ctx.createDynamicsCompressor();
        comp.attack.value = c / 1000;
        comp.release.value = 0.17;
        comp.ratio.value = b;
        comp.threshold.value = a;
        comp.knee.value = 7;
        from.connect(comp);
        return comp;
      }
      case 'drive':
      case 'distortion': {
        const od = type === 'drive';
        const focus = filter(from, 'highpass', od ? 148 : 82);
        const rounded = drive(focus, (od ? 1 : 2.8) * 10 ** (a / (od ? 55 : 49)), od ? 'soft' : 'clip');
        return gain(filter(rounded, 'lowpass', 1150 + (6050 * b) / 100), toGain(c));
      }
      case 'fuzz': {
        const hot = drive(from, 16 + 4 * a, 'fuzz', 0.0008 * (b / 25) ** 2);
        return gain(filter(filter(hot, 'highpass', 53), 'lowpass', 6500), toGain(c));
      }
      case 'equalizer':
        return filter(from, 'peaking', a, c, b);
      case 'wah': {
        const resonant = filter(from, 'bandpass', 1510, c);
        lfo(a, b * 12.8, resonant.frequency);
        return mix(from, resonant, 92);
      }
      case 'chorus':
      case 'vibrato': {
        // Derivative of modulated delay is the instantaneous pitch offset.
        const swing = type === 'chorus' ? b / 1000 : (2 ** (b / 1200) - 1) / (2 * Math.PI * a);
        const delayed = lag(from, type === 'chorus' ? 0.017 : swing);
        lfo(a, swing, delayed.delayTime);
        return mix(from, delayed, c);
      }
      case 'flanger': {
        const comb = lag(from, 0.0058);
        lfo(a, b * 0.000046, comb.delayTime);
        gain(comb, c / 100).connect(comb);
        return mix(from, comb, 50);
      }
      case 'phaser': {
        let last = from;
        for (const hz of [330, 630, 1100, 1740]) {
          const section = filter(last, 'allpass', hz, 0.72);
          lfo(a, b * hz * 0.0084, section.frequency);
          last = section;
        }
        return mix(from, last, c);
      }
      case 'tremolo': {
        const depth = b / 200;
        const vca = gain(from, 1 - depth);
        lfo(a, depth * (1 - c / 100), vca.gain);
        lfo(a, (depth * c) / 100, vca.gain, 'square');
        return vca;
      }
      case 'delay':
      case 'echo': {
        const carrier = lag(from, a / 1000);
        const copy = type === 'echo' ? filter(filter(carrier, 'lowpass', 2500), 'highpass', 130) : carrier;
        if (type === 'echo') lfo(0.68, 0.00055, carrier.delayTime);
        // The loop only contains passive filters, a delay and a gain < 1.
        if (b) gain(copy, b / 100).connect(carrier);
        return mix(from, copy, c);
      }
      case 'reverb': {
        const diffuse = convolve(lag(from, b / 1000), buffer(chamber(rate, a)));
        return mix(from, filter(diffuse, 'lowpass', 4800), c);
      }
    }
  }
  try {
    let head: AudioNode = pickup(source);
    for (const item of chain(rig)) {
      if (item === preamp) head = pre(head);
      else if (item.on) head = apply(head, item);
    }
    const output = cabinet(power(head));
    return { output, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
export async function renderRig(
  input: AudioBuffer,
  rig: Rig,
  length: number,
  custom?: AudioBuffer,
): Promise<Rendered> {
  const rate = input.sampleRate;
  const ctx = new OfflineAudioContext(1, length, rate);
  const source = ctx.createBufferSource();
  source.buffer = input;
  const { output } = connectRig(ctx, source, rig, custom, length / rate);
  const fade = ctx.createGain();
  output.connect(fade);

  fade.gain.setValueAtTime(0, 0);
  fade.gain.linearRampToValueAtTime(1, 0.001);
  fade.gain.setValueAtTime(1, Math.max(0.001, length / rate - 0.028));
  fade.gain.linearRampToValueAtTime(0, length / rate);
  fade.connect(ctx.destination);
  source.start(0);
  const rendered = await ctx.startRendering();
  const mono = rendered.getChannelData(0);
  return { buffer: rendered, level: measure(mono), peaks: peaks(mono) };
}
