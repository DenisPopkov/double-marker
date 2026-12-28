import { monitorPass, type MonitorControl } from '../../src/music/monitors';
import { pluginPass, type PluginControl } from '../../src/music/plugins';
import { irPass, type ImpulseControl } from '../../src/music/impulse';
import { onBoard, type BoardDemo } from '../../src/music/pedalboard';
import { routePass, type RouteControl } from '../../src/music/routing';
import { capsuleLesson, proximityTrial, sumTracks } from '../../src/music/microphone';
import { cabProjection, type CabTrial } from '../../src/music/cabinet';
import { crossover, sampleAndHold } from '../../src/music/converters';
import { valveStage, type ValveKey } from '../../src/music/valves';
import { throughPickup, network, type PickupControl } from '../../src/music/pickup';
import { percussion } from '../../src/music/drums';
import { backingKit, type Pattern } from '../../src/music/drums';
import { spacePass, type SpaceMode } from '../../src/music/space';
/** Reproducible changes to the same recorded phrase. These are educational
 * signal models at the archive's rate, not captures of commercial hardware. */
export type StudyProcess =
  | [
      (
        | BoardDemo
        | ImpulseControl
        | PluginControl
        | MonitorControl
        | SpaceMode
        | Pattern
        | PickupControl
        | ValveKey
        | CabTrial
        | RouteControl
        | 'capsule'
        | 'near'
        | 'micSum'
        | 'crossover'
        | 'skip'
        | 'interfere'
        | 'gain'
        | 'hum'
        | 'noise'
        | 'delay'
        | 'blend'
        | 'clip'
        | 'grit'
        | 'low'
        | 'high'
        | 'bits'
        | 'gap'
        | 'end'
        | 'start'
        | 'fade'
        | 'gate'
        | 'compress'
        | 'reflection'
        | 'speed'
        | 'double'
        | 'tremolo'
        | 'chorus'
        | 'echo'
        | 'sag'
        | 'swell'
        | 'pitch'
        | 'rattle'
        | 'damp'
        | 'buzz'
        | 'offcentre'
        | 'resonance'
        | 'pulse'
        | 'wow'
        | 'wash'
        | 'wah'
        | 'stack'
        | 'cab'
        | 'grindEcho'
        | 'echoGrind'
      ),
      number,
    ]
  | ['hold', number, number]
  | ['unison', number, number[]]
  | ['loop', number, number]
  | ['taps' | 'pulse', number, number]
  | ['copy', number, number]
  | ['drop', number, number];
const TAU = 2 * Math.PI;
const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export function processStudy(
  data: Float32Array,
  rate: number,
  process: StudyProcess,
  eighth = rate / 2,
): Float32Array {
  const [type, v, w] = process;
  if (type === 'footOrder' || type === 'footMute' || type === 'footBoost') return onBoard(data, rate, type, v);
  if (type === 'irEdge' || type === 'irSlice' || type === 'irFold' || type === 'irStack')
    return irPass(data, rate, type, v);
  if (type === 'monitorPath' || type === 'extraRate' || type === 'rideLevel')
    return pluginPass(data, rate, type, v);
  if (type === 'wallReturn' || type === 'deskMix' || type === 'roomMode')
    return monitorPass(data, rate, type, v);
  if (type === 'driveMix' || type === 'reserve' || type === 'exitTrail') return routePass(data, rate, type, v);
  if (type === 'capsule') return capsuleLesson(data, rate, v);
  if (type === 'near') return proximityTrial(data, rate, v);
  if (type === 'micSum') return sumTracks(data, 0.5, rate, v);
  if (type === 'angle' || type === 'rear' || type === 'detour') return cabProjection(data, rate, type, v);
  if (type === 'crossover') return data.map((x) => crossover(x, v));
  if (type === 'skip') return sampleAndHold(data, v);
  if (type === 'driveIn' || type === 'asym' || type === 'droop') return valveStage(data, rate, type, v);
  if (type === 'henries' || type === 'pico' || type === 'kilo') {
    const out = throughPickup(data, rate, network(type, v));
    for (let i = 0; i < out.length; i++) out[i] *= 0.78;
    return out;
  }
  const drums =
    type === 'stepkit' || type === 'pulsekit' || type === 'blastkit' || type === 'kickkit'
      ? backingKit(type, v, data.length, rate, eighth)
      : undefined;
  const matched = type === 'unison' ? new Float32Array(data.length) : undefined;
  if (type === 'unison' && matched) {
    const kick = percussion('kick', 7214, rate);
    for (const t of w) {
      const at = Math.round(t * eighth + (v * rate) / 1000);
      for (let j = 0; j < kick.length && at + j < matched.length; j++) matched[at + j] += 0.32 * kick[j];
    }
  }
  const room = type.startsWith('room') ? spacePass(data, rate, type as SpaceMode, v) : undefined;
  if (type === 'loop' && (!(v > 0) || !(eighth > 0) || !Number.isFinite(eighth + v)))
    throw Error('Неверный размер петли');
  const loop = type === 'loop' ? Math.max(1, Math.round(v * eighth)) : 0;
  if (type === 'hold' && (!Number.isFinite(w) || w < 0 || w > 127)) throw Error('Высота для удержания');
  // Match an integral number of cycles, not an integral number of samples.
  // Rounding to an arbitrary fixed period would quantise the sustained pitch.
  const frequency = type === 'hold' ? 440 * 2 ** ((w - 69) / 12) : 1;
  const grain = (rate * Math.max(1, Math.round(0.064 * frequency))) / frequency;
  const latch = Math.round(rate * 0.128);
  const out = new Float32Array(data.length),
    dt = 1 / rate;
  const sample = (i: number) => {
    const at = Math.floor(i);
    return (data[at] ?? 0) * (1 - (i - at)) + (data[at + 1] ?? 0) * (i - at);
  };
  let pole = 0,
    p2 = 0,
    seed = 125711,
    env = 0,
    level = 0,
    phase = 0;
  const lp = 1 - Math.exp((-TAU * v) / rate);
  const amount = 10 ** (v / 20);
  for (let i = 0; i < data.length; i++) {
    const t = i * dt,
      x = data[i],
      pos = i / data.length;
    let y = x;
    switch (type) {
      case 'interfere': {
        const p = TAU * 50 * t;
        const field = 0.105 * Math.sin(p) + 0.046 * Math.sin(3 * p) + 0.027 * Math.sin(4 * p);
        const cancel = -(1 - v / 100) * field;
        y = 0.78 * x + field + cancel;
        break;
      }
      case 'unison':
        y = 0.66 * x + matched![i];
        break;
      case 'stepkit':
      case 'pulsekit':
      case 'blastkit':
      case 'kickkit':
        y = 0.67 * x + drums![i];
        break;
      case 'roomTail':
      case 'roomLag':
      case 'roomMix':
      case 'roomRoute':
      case 'roomReverse':
      case 'roomTone':
        y = room![i];
        break;
      case 'loop': {
        // A single recorded window repeats under the original phrase.
        // Trim clicks on the copy's edges without moving the next downbeat.
        const j = i % loop,
          env = clamp(Math.min(j, loop - 1 - j) / (0.003 * rate));
        y = 0.69 * x + (i >= loop ? w * env * data[j] : 0);
        break;
      }
      case 'hold': {
        // Recycle about 128 ms from beyond the pick transient. Two overlapping
        // raised-cosine windows give a continuous bed for the later notes.
        if (i < latch + grain) {
          y = 0.72 * x;
          break;
        }
        const j = (i - latch) % grain,
          k = 0.5 - 0.5 * Math.cos((TAU * j) / grain);
        const frozen = k * sample(latch + j) + (1 - k) * sample(latch + grain + j);
        y = 0.72 * x + v * frozen * clamp((i - latch - grain) / grain);
        break;
      }
      case 'gain':
        y = x * amount;
        break;
      case 'hum':
        y = x + 0.054 * Math.sin(t * TAU * v) + 0.018 * Math.sin(t * TAU * v * 2);
        break;
      case 'noise':
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        y = x + (seed / 2147483648 - 1) * amount;
        break;
      case 'delay':
        y = sample(i - (rate * v) / 1000);
        break;
      case 'blend':
        y = 0.62 * x + 0.45 * sample(i - (v * rate) / 1000);
        break;
      case 'copy':
        y = (x + w * sample(i - (v * rate) / 1000)) / (Math.abs(w) + 1);
        break;
      case 'clip':
        y = clamp(x, -v, v);
        break;
      case 'grit':
        y = Math.tanh(x * v) * 0.29;
        break;
      case 'low':
        pole += lp * (x - pole);
        p2 += lp * (pole - p2);
        y = p2;
        break;
      case 'high':
        pole += lp * (x - pole);
        y = x - pole;
        break;
      case 'bits':
        y = Math.round(x * 2 ** (v - 1)) / 2 ** (v - 1);
        break;
      case 'gap':
        y = Math.abs(pos - v) < 0.032 ? 0 : x;
        break;
      case 'drop':
        y = pos >= v && pos < w ? 0 : x;
        break;
      case 'end':
        y = x * clamp(((v - pos) * data.length) / (rate * 0.005));
        break;
      case 'start':
        y = x * clamp(((pos - v) * data.length) / (rate * 0.003));
        break;
      case 'fade':
        y = x * clamp((1 - pos) / v);
        break;
      case 'gate':
        env = Math.max(Math.abs(x), env * Math.exp(-dt / 0.024));
        level += ((env > v ? 1 : 0) - level) * (1 - Math.exp(-dt / 0.003));
        y = level * x;
        break;
      case 'compress':
        env = Math.max(Math.abs(x), env * Math.exp(-dt / 0.08));
        level += (Math.min(1, (v / Math.max(0.0001, env)) ** 0.75) - level) * (1 - Math.exp(-dt / 0.004));
        y = level * x * 1.38;
        break;
      case 'reflection':
        y =
          x * 0.74 +
          0.29 * sample(i - 0.001 * v * rate) +
          0.23 * sample(i - 0.0017 * v * rate) +
          0.17 * sample(i - 0.00225 * v * rate);
        break;
      case 'speed':
        y = sample(i * v);
        break;
      case 'double':
        y = 0.61 * x + 0.43 * sample(i * 2 ** (v / 1200) - 0.018 * rate);
        break;
      case 'pitch':
        y = sample(i * 2 ** (v / 1200));
        break;
      case 'tremolo':
        y = x * (0.58 + 0.42 * Math.cos(TAU * v * t));
        break;
      case 'chorus':
        y = 0.62 * x + 0.47 * sample(i - rate * (0.013 + 0.003 * Math.sin(TAU * v * t)));
        break;
      case 'echo':
      case 'taps':
        y = x * 0.78;
        for (let n = 1; n <= 4; n++) y += sample(i - (n * v * rate) / 1000) * (w ?? 0.55) ** n * 0.78;
        break;
      case 'sag':
        y = x * (1 - clamp((pos - v) * 18) * 0.88);
        break;
      case 'swell':
        y = x * clamp(t / v);
        break;
      case 'rattle':
        y = x + 0.25 * clamp((x - 0.06) * 6) * Math.sin(TAU * v * t);
        break;
      case 'buzz':
        y = x + 0.34 * Math.max(0, Math.sin(TAU * v * t) - 0.55) * Math.sin(TAU * 2070 * t) * Math.exp(-t * 4);
        break;
      case 'damp':
        y = x * Math.exp(-t * v);
        break;
      case 'offcentre':
        y = 0.5 * x + 0.4 * sample(i - rate / v);
        break;
      case 'resonance':
        pole += lp * (x - pole);
        p2 += lp * (pole - p2);
        y = 0.72 * x + 1.6 * (pole - p2);
        break;
      case 'pulse':
        y = x + (w ?? 0.08) * Math.sin(TAU * 1190 * t) * Math.exp(-(t % (60 / v)) * 125);
        break;
      case 'wow':
        phase += 1 + 0.009 * Math.sin(TAU * v * t);
        y = sample(phase);
        break;
      case 'wah': {
        // A moving band-pass using a topology preserving integrator pair.
        const freq = 330 * 2 ** (1.2 * (1 - Math.cos(TAU * v * t)));
        const g = Math.tan((Math.PI * freq) / rate),
          k = 0.36;
        const band = (pole + g * (x - p2)) / (1 + g * (g + k));
        const low = p2 + g * band;
        pole = 2 * band - pole;
        p2 = 2 * low - p2;
        y = 0.26 * x + 0.83 * band;
        break;
      }
      case 'stack':
        y = 0.62 * x + 0.38 * sample(i * v);
        break; // for one isolated attack
      case 'cab': {
        // Short, synthetic impulse with distinct early reflections.
        const a =
          x + 0.55 * sample(i - 5) - 0.28 * sample(i - 9) + 0.22 * sample(i - 21) + 0.1 * sample(i - 63);
        pole += lp * (a - pole);
        p2 += lp * (pole - p2);
        y = 0.78 * p2;
        break;
      }
      case 'grindEcho':
      case 'echoGrind': {
        const drive = (n: number) => 0.23 * Math.tanh(n * 8);
        const before = type === 'grindEcho';
        let mix = 0;
        for (let j = 0; j <= 4; j++) {
          const hit = sample(i - (j * rate * v) / 1000);
          mix += 0.52 ** j * (before ? drive(hit) : hit);
        }
        y = before ? mix : drive(mix);
        break;
      }
      case 'wash': {
        const delay = Math.round((rate * v) / 1000);
        y =
          0.65 * x +
          0.37 * (out[i - delay] ?? 0) +
          0.28 * (out[i - Math.round(delay * 1.47)] ?? 0) +
          0.19 * (out[i - Math.round(delay * 2.16)] ?? 0);
        break;
      }
    }
    out[i] = clamp(y, -0.84, 0.84);
  }
  // Only the edges of the demonstration receive a fade. Gaps inside are intentional.
  const edge = Math.min(Math.round(0.002 * rate), Math.floor(out.length / 2));
  for (let i = 0; i < edge; i++) {
    out[i] *= i / edge;
    out[out.length - 1 - i] *= i / edge;
  }
  return out;
}
