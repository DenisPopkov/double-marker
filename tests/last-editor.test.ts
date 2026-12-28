import { expect, it } from 'vitest';
import { workById } from '../server/press';
import { playExample } from '../server/press/audio';
import { note, pitch, type Figure, type Tone, type Clip } from '../src/academy/model';
import { fromGuide } from '../src/music/string-catalog';
import { requiredForce } from '../src/music/string-physics';

const units = (n: number) => workById('p' + n)!.units;
const unit = (n: number, c: number) => units(n)[c - 1];
const sheet = (n: number, c: number, s: number) => unit(n, c).sheets[s - 1];
const rows = (f: Figure) => {
  if (f.kind !== 'table') throw Error(f.name);
  return f.rows;
};
const notes = (voice: Tone[]) => voice.map(([ns, d]) => [ns, d]);
const duration = (voice: Tone[]) => voice.reduce((sum, [, d]) => sum + d, 0);

it('P37–P48. У 249 одноголосных табулатур звучат показанные ноты и паузы с той же длительностью', () => {
  let count = 0;
  for (let n = 37; n <= 48; n++)
    for (const u of units(n)) {
      for (const [i, item] of [u, ...u.sheets].entries()) {
        const f = item.figure;
        if (f.kind !== 'bar') continue;
        const clip = item.audio[0];
        // On the support sheet in P42 the notated bass is voice two of a duet.
        const part = n === 42 && i === 3 ? clip.second! : clip.events;
        const expected = f.beats.map(([s, fr, d]) => [s ? [pitch(s, fr, f.tuning)] : [], d]);
        expect(notes(part), item.title).toEqual(expected);
        count++;
      }
    }
  expect(count).toBe(249);
});

it('P37 и P38. Проверяются цели легато, прижатая ля и величина отклонения бенда', () => {
  const trill = unit(37, 5).audio[0];
  expect(
    trill.events.filter(([ns]) => ns.length).map(([[p], , , , motion]) => [p, motion?.kind, motion?.to]),
  ).toEqual([
    [64, 'hammer', 65],
    [65, 'pull', 64],
  ]);
  const end = sheet(37, 18, 4).audio[0];
  expect(end.events.at(-2)?.[4]).toEqual({ kind: 'pull', to: pitch(2, 5) });
  expect(end.events.at(-1)?.[0]).toEqual([pitch(2, 5)]);
  const test = unit(38, 5),
    [[[target]], [[start], , , , bend]] = test.audio[0].events;
  expect([target, start, bend?.kind]).toEqual([pitch(2, 10), pitch(2, 8), 'bend']);
  const cents = Math.round((bend!.to - target) * 100);
  expect(cents).toBe(-8);
  expect(rows(test.figure).map((row) => row[1])).toEqual([
    'A4, +4 цента',
    'A4, −8 центов',
    4 - cents + ' центов',
  ]);
});

it('P39. Все 73 формы сверены с реальным строем каждой главы, включая бемоли и ре в унисон', () => {
  const chords: Record<number, number[]> = {
    4: [38, 45, 50, 55, 59, 64],
    5: [38, 45, 50, 55, 59, 62],
    6: [38, 43, 48, 53, 57, 62],
    7: [36, 43, 48, 53, 57, 62],
    8: [38, 45, 50, 55, 57, 62],
    10: [38, 45, 50, 54, 57, 62],
    11: [38, 45, 50, 54, 57, 62],
    12: [38, 43, 50, 55, 59, 62],
    13: [38, 43, 50, 55, 59, 62],
    14: [38, 45, 50, 53, 57, 62],
  };
  let count = 0;
  for (const [index, u] of units(39).entries())
    for (const v of [u, ...u.sheets]) {
      const f = v.figure;
      if (f.kind !== 'table' || f.cols[1] !== 'Лады от баса') continue;
      const expected = f.rows.map(([name, shape, listed]) => {
        const midi = shape
          .split(' ')
          .flatMap((fr, i) => (fr === 'x' ? [] : [chords[index + 1][i] + Number(fr)]));
        const flat = ['B♭', 'E♭5', 'Gm'].includes(name);
        expect(listed, name).toBe(midi.map((p) => note(p, flat).slice(0, -1)).join(' '));
        count++;
        return midi;
      });
      expect(v.audio[0].events.map(([ns]) => ns)).toEqual(expected);
    }
  expect(count).toBe(73);
  expect(sheet(39, 5, 3).audio[0].events.map(([[p]]) => p)).toEqual([59, 62, 60, 62, 62, 62, 60, 62]);
});

it('P40. Над одной ре идут фа, ля, соль, фа. Четыре фрагмента этюда составляют восемь тактов', () => {
  const exercise = sheet(40, 6, 3),
    clip = exercise.audio[0];
  const upper: Record<string, number> = { Фа: 53, Ля: 57, Соль: 55 };
  expect(notes(clip.events)).toEqual([[[38], 8]]);
  expect(notes(clip.second!)).toEqual(rows(exercise.figure).map(([, name]) => [[upper[name]], 2]));
  const etude = unit(40, 22);
  const combined = etude.sheets.flatMap((s) => s.audio[0].events);
  expect(duration(combined)).toBe(8 * 8);
  expect(combined).toEqual(etude.audio[0].events);
});

it('P41. Показания в ньютонах получаются из тех же исторических данных, что и в лаборатории', () => {
  const force = (gauge: number, mm: number, midi: number) => {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const gramsPerMetre = fromGuide('NW', gauge).mass;
    return requiredForce(mm, gramsPerMetre, hz).toFixed(1).replace('.', ',');
  };
  const { figure, sheets } = unit(41, 11);
  const results = (f: Figure) => rows(f).map((r) => r.at(-1));
  expect(results(figure)).toEqual([force(59, 647.7, 35), force(59, 647.7, 33)]);
  expect(results(sheets[1].figure).slice(0, 2)).toEqual([force(59, 647.7, 33), force(66, 647.7, 33)]);
  expect(results(sheets[2].figure)).toEqual([force(74, 647.7, 30), force(74, 685.8, 30)]);
  expect(results(sheets[3].figure)).toEqual([force(74, 685.8, 30), force(74, 685.8, 28), force(80, 685.8, 28)]);
});

it('P42. В 24 диалогах совпадают ответы, вторые голоса и длительности. 96 подсказок различны', () => {
  const prompts = new Set<string>();
  for (const u of units(42)) {
    const [a, b, duet] = u.sheets.map((s) => s.audio[0]);
    expect(u.audio[0].events, u.title).toEqual([...a.events, ...b.events]);
    expect(duet.events, u.title).toEqual(b.events);
    expect(duration(duet.second!), u.title).toBe(duration(b.events));
    for (const [i, s] of u.sheets.entries()) {
      prompts.add(s.walkthrough.split(/\d+ BPM ·/)[0].trim());
      if (i === 3) continue;
      const part = i === 2 ? duet.second! : s.audio[0].events;
      const names = part.flatMap(([ns]) => ns.map((m) => note(m)));
      expect(rows(u.figure)[i].slice(2)).toEqual([String(names.length), names[0], names.at(-1)]);
      for (const [ns, d] of part) {
        const label = ns.length ? note(ns[0]) : 'пауза';
        expect(s.walkthrough).toContain(label + ' (' + String(d).replace('.', ',') + ')');
      }
    }
  }
  expect(prompts.size).toBe(96);
  const six = sheet(42, 8, 3).audio[0];
  expect(six.bpm).toBe(90);
  expect((duration(six.events) * 30) / six.bpm).toBe(2);
  expect(six.second!.map(([, d]) => d)).toEqual([3, 3]);
});

it('P43. У 30 сольных партий совпадают с ансамблем паузы, моменты вступлений и продления', () => {
  const prompts = new Set<string>();
  for (const u of units(43)) {
    const mix = u.audio[0];
    for (const [index, events] of [mix.events, mix.second!].entries()) {
      const s = u.sheets[index];
      expect(s.audio[0].events).toEqual(events);
      const grid = events.flatMap(([ns, d]) =>
        ns.length ? [note(ns[0]), ...Array(d - 1).fill('→')] : Array(d).fill('–'),
      );
      expect(rows(u.figure).flatMap((r) => r[index + 1].split(/\s+\/\s+/))).toEqual(grid);
      prompts.add(s.walkthrough.split(' Щипки на счёт ')[0]);
      expect(s.walkthrough).toContain('Паузы в восьмых — ' + grid.filter((x) => x === '–').length + '.');
    }
  }
  expect(prompts.size).toBe(30);
});

it('P44. На сцене последняя до снимается до конца четвёртого такта', () => {
  const intro = unit(44, 1).audio[0];
  const bar = (duration(intro.events) * 30) / intro.bpm;
  const last = intro.events.at(-1)!;
  expect(last[0]).toEqual([]);
  const finish = 10 + bar * 4,
    release = finish - (last[1] * 30) / intro.bpm;
  expect([release, finish]).toEqual([21.25, 22]);
  expect(
    rows(sheet(44, 1, 3).figure)
      .slice(-2)
      .map(([t]) => t),
  ).toEqual(['21,25 с', '22 с']);
});

it('P45–P48. В 91 паре версий А и Б совпадают партия, темп и банк записей', () => {
  let count = 0;
  for (let n = 45; n <= 48; n++)
    for (const u of units(n)) {
      const pair = u.sheets[1].audio;
      expect(pair).toHaveLength(2);
      for (const test of pair) {
        expect(test.events, u.title).toEqual(u.audio[0].events);
        expect(test.sourceBank, u.title).toBe('direct');
        expect(test.bpm, u.title).toBe(u.audio[0].bpm);
        expect(duration(test.events)).toBe(8);
      }
      expect(pair[0].process).not.toEqual(pair[1].process);
      count++;
    }
  expect(count).toBe(91);
});

// In-memory render of one comparison. The silent region must contain a note in the reference.
function signal(clip: Clip) {
  const wav = playExample(clip);
  const samples = new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.length - 44) / 2);
  const rate = wav.readUInt32LE(24);
  return (from: number, to: number) => {
    const data = samples.subarray(Math.round(rate * from), Math.round(rate * to));
    if (!data.length) throw Error(clip.label);
    let sum = 0;
    for (const x of data) sum += x * x;
    return Math.sqrt(sum / data.length) / 32768;
  };
}

it('P45 и P46. Провал приходится на до, а медленное появление дольше первой си', () => {
  const [plain, gap] = sheet(45, 20, 2).audio;
  expect(gap.events[2][0]).toEqual([48]);
  expect(signal(plain)(1.49, 1.65)).toBeGreaterThan(0.01);
  const test = signal(gap);
  expect(test(1.49, 1.65)).toBe(0);
  expect(test(1.44, 1.47)).toBeGreaterThan(0.01);
  expect(test(1.67, 1.71)).toBeGreaterThan(0.01);
  const swell = sheet(46, 4, 2).audio[1];
  expect(swell.process).toEqual(['swell', 1.14]);
  expect(swell.events[0][0]).toEqual([71]);
  expect((swell.events[0][1] * 30) / swell.bpm).toBe(0.75);
});

it('P46 и P48. Высокий порог в Б действительно отсекает последнюю восьмую, атака сохранена', () => {
  for (const [book, chapter, start, stop] of [
    [46, 11, 0, 4],
    [48, 15, 4, 8],
  ]) {
    const [a, b] = sheet(book, chapter, 2).audio;
    expect(b.process?.[0]).toBe('gate');
    const eighth = 30 / b.bpm,
      last = (stop - 1) * eighth;
    const reference = signal(a),
      gated = signal(b);
    expect(reference(last, stop * eighth)).toBeGreaterThan(0.01);
    expect(gated(last, stop * eighth)).toBeLessThan(0.0001);
    expect(gated(start * eighth, (start + 1) * eighth)).toBeGreaterThan(0.01);
    if (book === 46)
      for (const pos of [4, 5]) expect(gated(pos * eighth, (pos + 1) * eighth)).toBeGreaterThan(0.01);
  }
});

it('P47. Провал на второй ноте и обрыв до на третьей доле слышны в указанное время', () => {
  const [a, b] = sheet(47, 5, 2).audio.map(signal);
  expect(b(1.04, 1.3) / a(1.04, 1.3)).toBeCloseTo(1, 2);
  expect(b(1.65, 1.8) / a(1.65, 1.8)).toBeCloseTo(0.12, 2);
  const [first, second] = sheet(47, 16, 2).audio.map(signal);
  expect(second(2.1, 2.27)).toBeGreaterThan(0.01);
  expect(second(2.3, 2.5)).toBe(0);
  expect(first(2.3, 2.5)).toBeGreaterThan(0.01);
});

it('P48. Длительность повторов, порядок петли и границы пропуска согласуются со схемами', () => {
  const [quarter, dotted] = sheet(48, 18, 2).audio;
  expect(quarter.process?.[1]).toBe(60000 / quarter.bpm);
  expect(dotted.process?.[1]).toBe(45000 / dotted.bpm);
  expect(rows(sheet(48, 23, 1).figure)).toEqual([
    ['1', 'Гитара', 'In процессора'],
    ['2', 'Send процессора', 'In усилителя'],
    ['3', 'Send усилителя', 'Return процессора'],
    ['4', 'Out процессора', 'Return усилителя'],
  ]);
  const [a, b] = sheet(48, 27, 2).audio.map(signal);
  expect(a(1.5, 2.25)).toBeGreaterThan(0.01);
  expect(b(1.5, 2.25)).toBe(0);
  expect(b(2.25, 2.5)).toBeGreaterThan(0.01);
});
