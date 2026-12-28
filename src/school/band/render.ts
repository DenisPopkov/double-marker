// The four parts share a sample clock. A faster take is a new performance,
// so tempo changes never resample a whole recording or change its pitch.
import { layout, groove, swingAt, type BandScore, type Grip } from './model';
import { mod, type Piece } from './spec';
import type { Wave } from '../practice/recording';

export const rate = 24000;
const tau = 2 * Math.PI;
type Voice = 'lead' | 'brass' | 'nylon' | 'muted' | 'bass' | 'steel' | 'amp';
const partials: Record<Voice, number[]> = {
  bass: [1, 0.36, 0.23, 0.075, 0.07, 0.048, 0.032],
  nylon: [1, 0.36, 0.18, 0.14, 0.045, 0.11, 0.06],
  steel: [1, 0.57, 0.25, 0.14, 0.016, 0.13, 0.09, 0.07, 0.034, 0.06, 0.035, 0.04, 0.02],
  muted: [1, 0.52, 0.29, 0.27, 0.06, 0.12, 0.17, 0.15, 0.08, 0.053, 0.07, 0.05],
  amp: [1, 0.39, 0.26, 0.066, 0.13, 0.08, 0.08, 0.03, 0.02],
  lead: [1, 0.52, 0.23, 0.07, 0.15, 0.08, 0.036, 0.055, 0.02, 0.013],
  brass: [1, 0.34, 0.14, 0.07, 0.11, 0.072, 0.055, 0.03],
};
function random(seed = 7) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
}
// Damped resonators with slightly inharmonic overtones. Each partial has its
// own decay. Keep a little pick noise, but no recording or imported score.
function string(midi: number, voice: Voice, length: number) {
  const samples = new Float32Array(length),
    bass = voice === 'bass';
  const f = 440 * 2 ** ((midi - 69) / 12),
    noise = random(12517 + midi),
    drive = voice === 'amp' || voice === 'brass';
  const mute = voice === 'muted';
  const decay = pushRate(voice),
    slope = bass ? 0.000002 : 0.000012;
  function pushRate(type: Voice) {
    return { bass: 1.54, nylon: 1.88, steel: 1.75, muted: 10.5, lead: 1.23, amp: 2.2, brass: 1.18 }[type];
  }
  partials[voice].forEach((volume, i) => {
    const hz = f * (i + 1) * (1 + i * i * slope);
    if (hz > rate * 0.45) return;
    const angle = (tau * hz) / rate,
      d = Math.exp((-decay * (1 + i * 0.28)) / rate);
    const a = 2 * Math.cos(angle) * d,
      b = d * d;
    let x = volume * Math.sin(i * 0.27),
      y = (volume * Math.sin(i * 0.27 - angle)) / d;
    for (let j = 0; j < length; j++) {
      samples[j] += x;
      const v = a * x - b * y;
      y = x;
      x = v;
    }
  });
  let attack = 1,
    last = 0,
    peak = 0;
  const fade = Math.exp(-(mute ? 59 : 98) / rate);
  for (let i = 0; i < length; i++) {
    let x = samples[i] + attack * noise() * (bass ? 0.043 : mute ? 0.46 : 0.18);
    if (drive) {
      // Two mild saturation stages plus a low pass response.
      x = Math.tanh(1.42 * x);
      x = last = last + 0.56 * (x - last);
    }
    samples[i] = x * Math.min(1, i / (bass ? 115 : 49));
    attack *= fade;
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  for (let i = 0; i < length; i++) samples[i] /= Math.max(0.01, peak);
  return samples;
}
function percussion(kind: 'kick' | 'snare' | 'rim' | 'hat' | 'ride' | 'open' | 'shaker', seed: number) {
  const kick = kind === 'kick',
    rim = kind === 'rim',
    snare = kind === 'snare',
    ride = kind === 'ride',
    soft = kind === 'shaker';
  const n = Math.round(
    rate * (kick ? 0.42 : rim ? 0.112 : snare ? 0.27 : ride ? 0.54 : kind === 'open' ? 0.27 : 0.128),
  );
  const out = new Float32Array(n);
  const noise = random(seed);
  let phase = 0,
    low = 0,
    prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const x = noise(),
      high = x - prev;
    low += 0.32 * (x - low);
    prev = x;
    let v = 0;
    if (kick) {
      phase += (tau * (51 + 117 * Math.exp(-36 * t))) / rate;
      v = (Math.sin(phase) + 0.15 * Math.sin(2 * phase)) * Math.exp(-12 * t) + high * 0.26 * Math.exp(-192 * t);
    } else if (rim || snare) {
      phase += (tau * (rim ? 452 : 179 + 59 * Math.exp(-38 * t))) / rate;
      v =
        (0.61 * Math.sin(phase) + 0.28 * Math.sin(phase * 1.68)) * Math.exp(-(rim ? 65 : 26) * t) +
        (x - low) * (rim ? 0.8 : 0.61) * Math.exp(-(rim ? 94 : 18) * t) +
        0.35 * high * Math.exp(-160 * t);
    } else {
      const body =
        0.19 * Math.sin(tau * 4387 * t) + 0.115 * Math.sin(tau * 6104 * t) + 0.14 * Math.sin(tau * 8173 * t);
      const decay = ride ? 9 : kind === 'open' ? 19 : soft ? 42 : 62;
      v = (high * 0.45 + (soft ? 0 : body)) * Math.exp(-decay * t);
    }
    out[i] = v * Math.min(i / (soft ? 185 : 16), 1, (n - 1 - i) / 130);
  }
  return out;
}
const kit = new Map<string, Float32Array>();
function drum(kind: Parameters<typeof percussion>[0], variant: number) {
  const id = kind + variant;
  if (!kit.has(id)) kit.set(id, percussion(kind, 670391 + variant * 937));
  return kit.get(id)!;
}
function hit(track: Float32Array, at: number, source: Float32Array, level: number, seconds = Infinity) {
  const start = Math.round(at * rate);
  const n = Math.min(track.length - start, source.length, Math.round(seconds * rate));
  const release = Math.min(n * 0.24, 0.024 * rate);
  for (let i = Math.max(0, -start); i < n; i++)
    track[start + i] += level * source[i] * Math.min(1, (n - 1 - i) / release);
}
export function trackNames(level: number, custom = false) {
  return [
    'Ударные',
    'Бас',
    level === 1 ? 'Мелодия' : 'Ритм-гитара',
    custom ? 'Моя тема' : ['Опоры', 'Ритм-гитара', 'Тема', 'Соло'][level],
  ];
}
export function accompany(grid:ReturnType<typeof groove>,size:number,version:number,index:number,last:boolean){
 const compact=(v:number[])=>[...new Set(v)].filter(n=>n>=0&&n<size).sort((a,b)=>a-b);
 const segment=Math.floor(index/4),id=(version+segment*3)%7;
 const extra=(index%2===1||id===3)?[size-2]:[];
 const kick=id===1?[0,...grid.kick.slice(2),...extra]:id===3?[...grid.kick,size-4]:id===4?[0,...grid.kick.filter(x=>x>=size/2)]:[...grid.kick,...extra];
 const bass=id===2?[0,...grid.bass.slice(2)]:id===4?[...grid.bass,2]:id===6?[...grid.bass,size-2]:[...grid.bass];
 const hat=id===0?grid.hat.filter((_,i)=>i%2===0):id===5?[...grid.hat,3,size-1]:grid.hat;
 const snare=id===5&&index%2?[...grid.snare,size-3]:grid.snare;
 if(last&&version%3===0){kick.push(size-2);bass.push(size-2)}
 return {kick:compact(kick),bass:compact(bass),hat:compact(hat),snare:compact(snare),accent:grid.accent}
}
export function renderBand(piece: Piece, score: BandScore, bpm: number, override?: Grip[]): Wave[] {
  if (!Number.isInteger(bpm) || bpm < 40 || bpm > 156 || score.duration > 320 || score.duration <= 0)
    throw Error('Проверьте темп и число тактов.');
  const { size, style, swing, level } = score;
  const unit = 30 / bpm;
  const n = Math.round(score.duration * unit * rate);
  const tracks = Array.from({ length: 4 }, () => new Float32Array(n));
  const acoustic = ['acoustic', 'bossa', 'waltz', 'folk'].includes(style);
  const heavy = ['metal', 'prog'].includes(style);
  const nylon = style === 'bossa' || style === 'waltz';
  const quiet = acoustic || ['jazz', 'soul'].includes(style);
  const funk = style === 'funk',
    jazz = style === 'jazz',
    blues = style === 'blues';
  const base = groove(style, piece.meter);
  const cache = new Map<string, Float32Array>();
  const pluck = (midi: number, voice: Voice, span: number) => {
    const key = midi + voice;
    const n = Math.min(6, Math.ceil(Math.max(0.34, span) * 2) / 2) * rate;
    const known = cache.get(key);
    if (!known || known.length < n) {
      const sample = string(midi, voice, n);
      cache.set(key, sample);
      return sample;
    }
    return known;
  };
  const noise = random(67092);
  score.bars.forEach(({ at, grip, part }, i) => {
    const last = part !== score.bars[i + 1]?.part;
    const grid=piece.arrangement?accompany(base,size,piece.arrangement.groove,i,last):base;
    const seconds = (offset: number) => unit * (at + swingAt(offset, swing) / 2);
    const time = (step: number) => seconds(step);
    const kick = (step: number, k: number) =>
      hit(
        tracks[0],
        time(step),
        drum('kick', k % 3),
        (0.24 + noise() * 0.01) * (step ? 1 : 1.17) * (quiet ? 0.74 : 1),
      );
    grid.kick.forEach(kick);
    grid.snare.forEach((step, k) =>
      hit(
        tracks[0],
        time(step),
        drum(quiet && !jazz ? 'rim' : 'snare', (i + k) % 3),
        (quiet ? 0.107 : 0.19) * (step % 4 ? 0.68 : 1),
      ),
    );
    grid.hat.forEach((step, k) => {
      const accent = grid.accent.includes(step),
        open = last && step === size - 2;
      const kind = open ? 'open' : jazz ? 'ride' : acoustic ? 'shaker' : 'hat';
      hit(
        tracks[0],
        time(step),
        drum(kind, (i + k) % 4),
        (0.078 + noise() * 0.005) * (accent ? 1 : 0.56) * (quiet ? 0.72 : 1),
      );
    });
    if (last && !quiet)
      for (const step of [size - 2, size - 1])
        if (!grid.snare.includes(step))
          hit(tracks[0], time(step), drum('snare', step % 3), step % 2 ? 0.115 : 0.075);
    const root = 28 + mod(grip.bass - 4);
    const pcs = [...new Set(grip.notes.map((f) => mod(f.note - grip.bass)))].sort((a, b) => a - b);
    const fifth = pcs.includes(7) ? 7 : pcs.includes(6) ? 6 : (pcs[1] ?? 0);
    grid.bass.forEach((step, k) => {
      const end = grid.bass[k + 1] ?? size;
      let interval = 0;
      if ((jazz || blues) && grid.bass.length === 4) interval = k === 3 ? (pcs[3] ?? 12) : (pcs[k] ?? fifth);
      else if (!heavy && k && step >= size / 2) interval = funk && k === grid.bass.length - 1 ? 12 : fifth;
      const len = (seconds(end) - time(step)) * (heavy ? 0.68 : funk ? 0.56 : 0.93);
      hit(
        tracks[1],
        time(step),
        pluck(root + interval, 'bass', len),
        (0.21 + noise() * 0.01) * (k ? 0.92 : 1),
        len,
      );
    });
  });
  const background = layout(piece, level === 1 ? 2 : 1, score.shift, override);
  function line(part: BandScore, index: number) {
    const rhythm = part.level === 1,
      up = part.level === 0;
    const sound: Voice = rhythm
      ? heavy || style === 'rock'
        ? 'amp'
        : funk || blues
          ? 'muted'
          : nylon || jazz
            ? 'nylon'
            : 'steel'
      : heavy || style === 'rock' || blues
        ? 'brass'
        : nylon
          ? 'nylon'
          : 'lead';
    const short = heavy || funk || blues || jazz;
    part.cells.forEach((cell, k) => {
      const duration = (cell.until - cell.at) * unit;
      const down = Math.abs(cell.at % 2) < 0.0001;
      const sweep = rhythm
        ? Math.min(acoustic ? 0.006 : 0.0028, (duration * 0.21) / Math.max(1, cell.attack.length - 1))
        : 0;
      const len = duration * (rhythm ? (short ? (down ? 0.76 : 0.57) : 0.94) : up ? 0.86 : 0.985);
      const strength =
        ((down ? 1 : 0.88) * (1 + noise() * 0.033) * (index === 3 ? 0.31 : 0.204)) /
        Math.sqrt(Math.max(1, cell.attack.length));
      cell.attack.forEach(({ note }, j) => {
        const offset = sweep * (down ? j : cell.attack.length - 1 - j);
        hit(
          tracks[index],
          cell.at * unit + offset,
          pluck(note, sound, len),
          strength * (rhythm && k % 2 ? 0.92 : 1),
          len - offset,
        );
      });
    });
  }
  line(background, 2);
  line(score, 3);
  // Gentle headroom control per isolated part. Preserve variation within a take.
  return tracks.map((samples, index) => {
    let peak = 0,
      power = 0;
    for (let i = 0; i < n; i++) {
      peak = Math.max(peak, Math.abs(samples[i]));
      power += samples[i] * samples[i];
    }
    const scale = Math.min(1.42, 0.43 / peak, [0.048, 0.068, 0.071, 0.103][index] / Math.sqrt(power / n));
    if (scale !== 1) for (let i = 0; i < n; i++) samples[i] *= scale;
    return { samples, rate };
  });
}
