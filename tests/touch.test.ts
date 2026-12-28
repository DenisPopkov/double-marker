import { expect, it } from 'vitest';
import { parseMidi } from 'midi-file';
import { score, tableNote, notation } from '../server/press/series/studio/score';
import { workById } from '../server/press';
import { lessonChart, cycleFor } from '../server/school/score-books';
import { recording } from '../server/press/lab';
import {
  partialNames,
  orderOf,
  nodeOffset,
  centsOf,
  intervalOf,
  tabPoint,
  type PartialMark,
} from '../src/music/partials';
import { renderPluck } from '../src/music/strings';
import { toAlpha, importAlpha, guitarPro } from '../src/score/alpha';
import { midi, xml } from '../src/score/interchange';
import { emptyScore, type Mark } from '../src/score/model';
it('Действительная высота, узел и округление до ноты не смешиваются', () => {
  for (const key of Object.keys(partialNames) as PartialMark[]) {
    const k = orderOf(key);
    expect(1 - 2 ** (-nodeOffset(key) / 12)).toBeCloseTo(1 / k, 8);
    expect(2 ** ((intervalOf(key) + centsOf(key) / 100) / 12)).toBeCloseTo(k, 7);
    const wave = renderPluck({ label: '', midi: 45 + intervalOf(key), colour: key }, 24000, 1);
    let peak = 0;
    for (let f = 110 * k - 6; f <= 110 * k + 6; f++) {
      let c = 0,
        s = 0;
      for (let i = 0; i < 24000; i++) {
        c += wave[i] * Math.cos((i * f * Math.PI) / 12000);
        s += wave[i] * Math.sin((i * f * Math.PI) / 12000);
      }
      if (f === 110 * k) {
        expect(c * c + s * s).toBeGreaterThan(peak);
        peak = c * c + s * s;
      } else if (f < 110 * k) peak = Math.max(peak, c * c + s * s);
      else expect(c * c + s * s).toBeLessThan(peak);
    }
  }
  const s = score('h350:2 h450:2 h252:2 h550:2', '72');
  expect(s.voices.map((v) => v[0][0])).toEqual([64, 69, 59, 73]);
  expect(s.beats.map((b) => tabPoint(b[1], b[3]))).toEqual(['◇7', '◇5', '2◇14', '◇3,86']);
  expect(tableNote(s.beats[0])).toBe('E4 (5/◇7)');
  expect(recording({ label: '', bpm: 72, events: s.voices }, notation('Звон', s)).markers).toEqual([
    0, 1, 2, 3,
  ]);
});
it('Редактор хранит на одной ноте акцент и PM. Табулатура GP хранит приём, MIDI получает высоту', () => {
  const p = workById('p62')!;
  const chart = lessonChart(p, 18)!;
  expect(chart.tracks[0].bars[0][0].fx).toBe('pmAccent');
  const c = emptyScore();
  const marks: Mark[] = ['pmAccent', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h2'];
  c.tracks[0].bars[0] = marks.map((fx, i) => ({ at: 2 * i, len: 2, fx, fingers: [[6, i === 7 ? 3 : 0]] }));
  const real = [40, 52, 59, 64, 68, 71, 74, 55];
  expect(toAlpha(c).tracks[0].staves[0].bars[0].voices[0].beats.map((b) => b.notes[0].realValue)).toEqual(real);
  expect(importAlpha(guitarPro(c)).score.tracks[0].bars[0]).toEqual(c.tracks[0].bars[0]);
  expect(parseMidi(midi(c)).tracks[1].flatMap((e) => (e.type === 'noteOn' ? [e.noteNumber] : []))).toEqual(
    real,
  );
  expect(new TextDecoder().decode(xml(c))).toContain('<harmonic><artificial/><sounding-pitch/></harmonic>');
  expect(new TextDecoder().decode(xml(c))).toContain('<accent/>');
});
import { playExample } from '../server/press/audio';
import { take } from '../server/press/series/studio/score';
it('Линия скольжения доходит до второй ноты без лишней атаки и работает в обоих направлениях', () => {
  for (const [a, b] of [
    [5, 7],
    [9, 4],
  ]) {
    const lead = score('S4' + a + ':2 4' + b + ':2', '60');
    const clip = take(lead, 'Скольжение');
    expect(clip.events[0][4]).toEqual({ to: 50 + b, kind: 'glide', carry: true });
    expect(recording(clip, notation('Такт', lead)).markers).toEqual([0, 1]);
    const wave = playExample(clip);
    const sample = (i: number) => wave.readInt16LE(44 + 2 * i);
    const energy = (a: number, b: number) =>
      Array.from({ length: b - a }, (_, k) => sample(a + k) ** 2).reduce((x, y) => x + y, 0) / (b - a);
    expect(energy(23970, 24030)).toBeGreaterThan(energy(22950, 23300) * 0.1);
    const power = (offset: number, fret: number) => {
      const f = 440 * 2 ** ((50 + fret - 69) / 12);
      let x = 0,
        y = 0;
      for (let i = 0; i < 7000; i++) {
        const t = (i * 2 * Math.PI * f) / 24000;
        x += Math.cos(t) * sample(offset + i);
        y += Math.sin(t) * sample(offset + i);
      }
      return x * x + y * y;
    };
    expect(power(500, a)).toBeGreaterThan(50 * power(500, b));
    expect(power(25200, b)).toBeGreaterThan(50 * power(25200, a));
  }
  for (const bad of ['S35 42', 'S35 35', 'S35 -', 'S30 32', 'S35 S37 35', 'H35 33', 'P55 57'])
    expect(() => score(bad, '70')).toThrow();
});
it('Стук ладони, касание и щелчок различаются в PCM и идут по каналу ударных', () => {
  const p = workById('p65')!;
  const chart = lessonChart(p, 4)!;
  const drums = chart.tracks[0].bars[0].map((c) => c.fx);
  expect(drums).toEqual(['K', 'normal', 'T', 'normal', 'K', 'normal', 'R']);
  const ns = parseMidi(midi(chart)).tracks[1].flatMap((e) =>
    e.type === 'noteOn' && e.channel === 9 ? [e.noteNumber] : [],
  );
  expect(ns).toEqual([36, 76, 36, 38, 76, 36, 76, 38]);
  const z = score('K T R 40', '60');
  const pcm = playExample(take(z, 'Удары'));
  const frames = Array.from({ length: 3 }, (_, i) => pcm.subarray(44 + 24000 * i, 44 + 24000 * (i + 1)));
  expect(new Set(frames.map((b) => b.toString('base64'))).size).toBe(3);
  for (const f of frames) expect(f.readInt16LE(44)).not.toBe(0);
});
it('Две руки на грифе в GP, табы не задают удар по открытой струне', () => {
  const c = emptyScore();
  const shape = [7, 12, 5, 7, 12, 7, 5, 7];
  c.tracks[0].bars[0] = shape.map((n, i) => ({
    at: 2 * i,
    len: 2,
    stroke: n > 10 ? 'T' : 'F',
    fx: i === 1 || i === 4 ? 'legato' : 'normal',
    fingers: [[3, n]],
  }));
  expect(importAlpha(guitarPro(c)).score.tracks[0].bars[0]).toEqual(c.tracks[0].bars[0]);
  expect(() => score('30 312/FT', '60')).toThrow();
  expect(score('P312 35 H37 312/TFFT', '60').voices.map((v) => v[4]?.kind)).toEqual([
    'pull',
    undefined,
    'hammer',
    undefined,
  ]);
});
it('Понижение рычагом охватывает всю вертикаль, включая открытые струны. MIDI возвращает высоту к следующей атаке', () => {
  const s = score('D20:4 20:4', '72');
  expect(s.voices[0][4]).toEqual({ kind: 'release', to: 58 });
  expect(recording(take(s, 'Открытая'), notation('Открытая', s)).markers).toEqual([0, 1]);
  const c = emptyScore();
  c.tracks[0].bars[0] = [
    {
      fx: 'dip',
      fingers: [
        [1, 0],
        [2, 0],
      ],
      at: 0,
      len: 8,
    },
    { fx: 'normal', fingers: [[2, 0]], at: 8, len: 8 },
  ];
  const bends = parseMidi(midi(c)).tracks[1].flatMap((e) => (e.type === 'pitchBend' ? [e.value] : []));
  expect(Math.min(...bends)).toBe(-4096);
  expect(bends.at(-1)).toBe(0);
  expect(bends.length).toBe(49);
  expect(importAlpha(guitarPro(c)).score.tracks[0].bars[0][0].fx).toBe('dip');
  expect(new TextDecoder().decode(xml(c))).toContain('>dip<');
});
it('Пальцы у грифа независимы от штрихов, аккорды сохраняют аппликатуру по струнам', () => {
  const x = score('35 36 - 30/imi/120', '72');
  expect(x.left).toEqual([1, 2, null, 0]);
  expect(x.strokes).toEqual(['i', 'm', null, 'i']);
  for (const bad of ['35//0', '30//4', '35 37//1', '35//5', '30//']) expect(() => score(bad, '60')).toThrow();
  const c = emptyScore();
  c.tracks[0].bars[0] = [
    {
      fx: 'normal',
      fingers: [
        [1, 5],
        [2, 6],
        [3, 7],
      ],
      stroke: 'd',
      at: 0,
      len: 8,
      left: { 1: 1, 2: 2, 3: 4 },
    },
  ];
  const round = importAlpha(guitarPro(c)).score.tracks[0].bars[0][0];
  expect(round.left).toEqual({ 1: 1, 2: 2, 3: 4 });
  expect(round.stroke).toBe('d');
  expect(new TextDecoder().decode(xml(c))).toContain(
    '<fingering>4</fingering><string>3</string><fret>7</fret>',
  );
});
it('Вибрато экспортируется в MIDI по времени звучания с выходом в ноль', () => {
  const c = emptyScore();
  c.tempo = 60;
  c.tracks[0].bars[0] = [{ at: 0, len: 8, fingers: [[3, 5]], fx: 'vibrato' }];
  const values = parseMidi(midi(c)).tracks[1].flatMap((e) => (e.type === 'pitchBend' ? [e.value] : []));
  expect(values.length).toBe(193);
  expect(Math.min(...values)).toBe(-901);
  expect(Math.max(...values)).toBe(901);
  expect(values.at(-1)).toBe(0);
});
it('«Нить» сохраняет обе линии. В седьмом такте раньше заканчивает большой палец, в восьмом общая пауза', () => {
  const song = cycleFor(workById('p68')!, 20)!;
  expect(song.tracks.map((t) => t.bars.length)).toEqual([8, 8]);
  const ends = song.tracks.map((t) =>
    t.bars.slice(-2).map((b) => {
      const n = b.at(-1)!;
      return n.at + n.len;
    }),
  );
  expect(ends).toEqual([
    [16, 14],
    [14, 14],
  ]);
  for (const c of song.tracks[0].bars.flat()) {
    expect(c.left?.[c.fingers[0][0]]).toBeGreaterThan(0);
    expect(['i', 'm']).toContain(c.stroke);
  }
  for (const c of song.tracks[1].bars.flat()) expect(c.stroke).toBe('p');
  const copy = importAlpha(guitarPro(song)).score;
  expect(copy.tracks.map((t) => t.bars)).toEqual(song.tracks.map((t) => t.bars));
  const last = workById('p68')!.units[19].sheets[3].audio;
  for (const [idx, n] of [1, 2].entries()) {
    const wav = playExample(last[n]),
      samples = wav.subarray(44);
    const tail = samples.subarray(samples.length - 2 * Math.floor((24000 * 29) / 66));
    expect(tail.some((v) => v !== 0)).toBe(idx === 0);
  }
});
