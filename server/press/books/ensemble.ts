import { chart, clip, pc, scale, major, minor, value, type Tone } from './author';
import { essential, formula, nameAt, type Voice } from './voicing';
export const register = (pcValue: number, min: number) => min + pc(pcValue - min);
export const inOctave = (name: string, min = 48) => register(value(name), min);
export const height = (name: string, n: number) =>
  name +
  String(
    Math.floor(
      (n - (value(name[0]) + (name.match(/♯/g)?.length ?? 0) - (name.match(/♭/g)?.length ?? 0))) / 12,
    ) - 1,
  );
export type Voicing = {
  symbol: string;
  root: string;
  kind: string;
  bottom: string;
  voices: Voice[];
  bass: number;
  ns: number[];
};
/** The accompanying player takes the lowest pitch. The three or four upper
 * voices belong to the other player. These are sounding scores, not grips. */
export function split(symbol: string, low = 53, all = false): Voicing {
  const match = /^([A-G][♭♯]*)(.*?)(?:\/([A-G][♭♯]*))?$/.exec(symbol);
  if (!match) throw Error('Проверьте символ ' + symbol);
  const [, root, kind, alt] = match,
    bottom = alt ?? root,
    voices = formula(root, kind);
  const bass = inOctave(bottom, 40);
  const ns = (all ? voices : essential(voices)).map((v) => register(v.midiClass, low)).sort((a, b) => a - b);
  return { symbol, root, kind, bottom, voices, bass, ns };
}
export const symbols = (progression: string) => progression.trim().split(/\s+/);
export const align = (s: string, low = 53) => symbols(s).map((x) => split(x, low));
export const actualNames = (v: Voicing) => v.ns.map((n) => nameAt(v.voices, n));
export const chordName = (symbol: string) =>
  split(symbol)
    .voices.map((v) => v.name)
    .join(' ');
export const running = (name: string, sequence: Voicing[], length: number | number[] = 4, bpm = 76) => {
  if (Array.isArray(length) && length.length !== sequence.length) throw Error('Длины ' + name);
  const d = (i: number) => (typeof length === 'number' ? length : length[i]);
  return clip(
    name,
    sequence.map((v, i): Tone => [[v.bass], d(i), 0.92]),
    bpm,
    sequence.map((v, i): Tone => [v.ns, d(i)]),
  );
};
export const play = (name: string, s: string, d: number | number[] = 4, bpm = 76, low = 53) =>
  running(name, align(s, low), d, bpm);
export function arrange(name: string, s: string, melody: Tone[], d: number | number[] = 4, bpm = 76, low = 51) {
  const a = align(s, low);
  return clip(
    name,
    a.map(({ bass, ns }, i): Tone => [[bass, ...ns], typeof d === 'number' ? d : d[i], 0.83]),
    bpm,
    melody,
  );
}
export const twoRows = (name: string, s: string, melody: number[], d = 4, bpm = 76, low = 52) =>
  arrange(
    name,
    s,
    melody.map((n): Tone => [n ? [n] : [], d]),
    d,
    bpm,
    low,
  );
export function score(title: string, s: string, low = 53) {
  const a = align(s, low);
  return chart(
    title,
    ['Шаг', 'Аккорд', 'Бас', 'Выше по звуку'],
    a.map((v, i) => [
      i + 1,
      v.symbol,
      height(v.bottom, v.bass),
      v.ns.map((n) => height(nameAt(v.voices, n), n)).join(' '),
    ]),
  );
}
export const kinds = ['', 'm', 'm', '', '', 'm', 'dim'];
export const roman = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
export const lowerRoman = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'];
export function diatonic(k: string, minorKey = false) {
  return scale(k, minorKey ? minor : major).map(
    (n, i) => n + (minorKey ? [...kinds.slice(5), ...kinds.slice(0, 5)] : kinds)[i],
  );
}
export function realize(k: string, degrees: string, minorKey = false) {
  const pool = diatonic(k, minorKey);
  return [...degrees].map((c) => pool[Number(c) - 1]).join(' ');
}

export function midi(spelling: string) {
  if (spelling === '·') return 0;
  const n = Number(spelling.at(-1)),
    x = spelling.slice(0, -1);
  const sound = (n + 1) * 12 + value(x[0]) + (x.match(/♯/g)?.length ?? 0) - (x.match(/♭/g)?.length ?? 0);
  if (height(x, sound) !== spelling) throw Error('Неверная высота ' + spelling);
  return sound;
}
