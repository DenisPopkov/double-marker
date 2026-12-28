// Each string in melody/solo is one entire bar. Time is measured in
// sixteenths. E4:4 = quarter note; -:2 = eighth rest. No implicit repeats.
export const beats = { '4/4': 16, '3/4': 12, '6/8': 12, '7/8': 14, '5/4': 20 } as const;
export const genres = [
  'acoustic',
  'folk',
  'bossa',
  'waltz',
  'blues',
  'jazz',
  'funk',
  'soul',
  'rock',
  'metal',
  'prog',
  'neo',
] as const;
export type Genre = (typeof genres)[number];
export type Piece = {
  id: string;
  title: string;
  style: Genre;
  key: string;
  meter: keyof typeof beats;
  bpm: number;
  swing?: boolean;
  arrangement?: { rhythm: number[][]; groove:number; grade: number };
  // One chord per bar. form is a list of named sections and lengths.
  chords: string[];
  form: [name: string, bars: number][];
  // Both lead lines start on the bar line. Notes must fit E3 through E5.
  melody: string[];
  solo: string[];
  // Manual teaching guidance. leadIn is the distinct musical idea of this study.
  leadIn: string;
  tasks: [string, string, string, string];
  check: string;
  improv: string;
};
const base: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const accidentals: Record<string, number> = { '#': 1, b: -1, '': 0 };
export const mod = (v: number) => ((v % 12) + 12) % 12;
export const chords: Record<string, number[]> = {
  '': [0, 4, 7],
  '5': [0, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  m7b5: [0, 3, 6, 10],
  dim: [0, 3, 6],
  dim7: [0, 3, 6, 9],
  aug: [0, 4, 8],
  mMaj7: [0, 3, 7, 11],
  'maj7#5': [0, 4, 8, 11],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  add9: [0, 4, 7, 14],
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  '9': [0, 4, 7, 10, 14],
  m9: [0, 3, 7, 10, 14],
};
export function chordCode(text: string) {
  const m = text.match(/^([A-G])([b#]?)(.*)$/);
  if (!m || !Object.hasOwn(chords, m[3])) throw Error('Неизвестный аккорд ' + text);
  return { root: mod(base[m[1]] + accidentals[m[2]]), quality: m[3] };
}
export function parseBar(line: string, length: number) {
  let step = 0;
  const tones = line
    .trim()
    .split(/\s+/)
    .map((token) => {
      const m = token.match(/^(?:([A-G])([b#]?)([345])|[-]):([1-9][0-9]?)$/);
      if (!m) throw Error('Проверьте ноту ' + token);
      const midi = m[1] ? 12 * (+m[3] + 1) + base[m[1]] + accidentals[m[2]] : null;
      if (midi !== null && (midi < 52 || midi > 76)) throw Error('Выход за регистр ' + token);
      const n = { midi, d: +m[4], step };
      step += n.d;
      return n;
    });
  if (step !== length) throw Error('Ожидалось ' + length + ' шестнадцатых, найдено ' + step + ' · ' + line);
  return tones;
}
export function checkPiece(piece: Piece) {
  const bars = piece.chords.length,
    units = beats[piece.meter];
  const fail = (s: string) => {
    throw Error(piece.id + ' · ' + s);
  };
  if (
    !/^[a-z]+(?:-[a-z]+)*$/.test(piece.id) ||
    piece.bpm < 48 ||
    piece.bpm > 142 ||
    !Number.isInteger(piece.bpm) ||
    !units ||
    !genres.includes(piece.style)
  )
    fail('Код, темп или размер');
  if (
    bars < 8 ||
    bars > 16 ||
    piece.melody.length !== bars ||
    piece.solo.length !== bars ||
    piece.form.reduce((n, [, size]) => n + size, 0) !== bars
  )
    fail('Форма или число тактов');
  if (!/^[A-G][#b]?m?$/.test(piece.key)) fail('Тональность');
  piece.chords.forEach(chordCode);
  const a=piece.arrangement;
  if(a&&(a.rhythm.length!==bars||a.rhythm.some(line=>line[0]!==0||line.some((step,i)=>!Number.isInteger(step)||step>=units||step<0||i&&step<=line[i-1]))||![0,1,2].includes(a.grade)))fail('Сетка сопровождения');
  for (const part of [piece.melody, piece.solo]) {
    part.forEach((line, i) => {
      try {
        parseBar(line, units);
      } catch (e) {
        fail('Такт ' + (i + 1) + '. ' + (e as Error).message);
      }
    });
    if (new Set(part).size < 5) fail('Слишком мало разных тактов');
  }
  if (
    piece.tasks.length !== 4 ||
    [...piece.tasks, piece.leadIn, piece.check, piece.improv].some((s) => s.length < 27)
  )
    fail('Нет задания или разбора');
  return piece;
}
