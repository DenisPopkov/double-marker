import { exportProgression, harmonyKey, readDraft, type HarmonyDraft, writeDraft } from '../harmony/model';
import { beats, chordCode, chords, genres, mod, parseBar, type Genre, type Piece } from '../band/spec';
import { gripFor, layout, sharp, spelling, type Grip } from '../band/model';
import { standard } from '../../academy/model';
export { harmonyKey };
export type Bar = { chord: string; part: string; line: string };
export type Draft = {
  title: string;
  key: string;
  meter: Piece['meter'];
  style: Genre;
  bpm: number;
  swing: boolean;
  bars: Bar[];
  harmony?: string;
};
export const projectKey = 'dm.studio.composition.v1';
export const limit = 32;
export const format = 'dm.studio.v1';
export const maxLength = 65536;
export function pitch(midi: number) {
  return sharp[mod(midi)].replace('♯', '#') + (Math.floor(midi / 12) - 1);
}
export const keys = sharp.flatMap((k) => ['', 'm'].map((q) => k.replace('♯', '#') + q));
export function defaultPiece(): Draft {
  return {
    title: 'Открытое окно',
    key: 'Am',
    meter: '4/4',
    style: 'acoustic',
    bpm: 84,
    swing: false,
    bars: [
      { chord: 'Am', part: 'Вопрос', line: '-:2 E4:2 C4:6 A3:2 C4:4' },
      { chord: 'C', part: 'Вопрос', line: 'G3:4 E4:2 G4:2 E4:4 -:4' },
      { chord: 'Dm', part: 'Ответ', line: '-:2 F4:2 D4:6 A3:2 F4:4' },
      { chord: 'Am', part: 'Ответ', line: 'E4:4 C4:2 B3:2 A3:8' },
    ],
  };
}
export function emptyPiece(): Draft {
  return { ...defaultPiece(), title: 'Новая пьеса', bars: [{ part: 'Тема', chord: 'Am', line: '-:16' }] };
}
function repack(units: number, line: string, base: number) {
  const result: string[] = [];
  let left = units;
  for (const t of parseBar(line, base)) {
    if (!left) break;
    const d = Math.min(left, t.d);
    result.push((t.midi === null ? '-' : pitch(t.midi)) + ':' + d);
    left -= d;
  }
  if (left) result.push('-:' + left);
  return result.join(' ');
}
export function resize(d: Draft, meter: Piece['meter']) {
  const bars = d.bars.map((b) => ({ ...b, line: repack(beats[meter], b.line, beats[d.meter]) }));
  return { ...d, bars, meter };
}
// The text field and the note buttons use the same grid. Overwriting a step
// splits a held note rather than changing the length of the following bars.
export function writeNote(line: string, units: number, step: number, midi: number | null, duration: number) {
  if (
    ![step, duration].every(Number.isInteger) ||
    step < 0 ||
    step >= units ||
    duration < 1 ||
    (midi !== null && (!Number.isInteger(midi) || midi < 52 || midi > 76))
  )
    throw Error('Нота вне такта или диапазона.');
  const end = Math.min(units, step + duration),
    result: string[] = [];
  let inserted = false;
  for (const e of parseBar(line, units)) {
    const token = e.midi === null ? '-' : pitch(e.midi);
    if (e.step < step) result.push(token + ':' + Math.min(e.d, step - e.step));
    if (e.step + e.d > step && !inserted) {
      result.push((midi === null ? '-' : pitch(midi)) + ':' + (end - step));
      inserted = true;
    }
    if (e.step + e.d > end)
      result.push((e.step < end ? '-' : token) + ':' + (e.step + e.d - Math.max(e.step, end)));
  }
  return result.join(' ');
}
const cleanPC = (n: number) => sharp[n].replace('♯', '#');
function imported(h: HarmonyDraft) {
  const p = exportProgression(h);
  const key = cleanPC(p.tonic) + (p.mode === 'major' ? '' : 'm');
  const shapes: Grip[] = p.bars.map((bar) => {
    const notes = bar.frets.flatMap((f, i) =>
      f === null ? [] : [{ note: standard[i] + f + p.capo, string: 6 - i, fret: f + p.capo }],
    );
    return {
      name: bar.name,
      root: bar.root,
      bass: bar.bass,
      frets: bar.frets.map((f) => (f === null ? null : f + p.capo)),
      notes,
    };
  });
  const symbols = p.bars.map((b) => {
    const classes = new Set(b.midi.map((m) => mod(m - b.root)));
    const quality = Object.keys(chords).find(
      (q) => chords[q].length === classes.size && chords[q].every((n) => classes.has(mod(n))),
    );
    if (quality === undefined) throw Error('Не получилось перенести форму аккорда.');
    return cleanPC(b.root) + quality;
  });
  return { shapes, key, symbols };
}
export function fromHarmony(text: string): Draft {
  const h = readDraft(text),
    { key, symbols } = imported(h);
  return {
    title: h.title,
    style: 'acoustic',
    meter: h.meter,
    key,
    swing: false,
    bpm: Math.min(h.bpm, 156),
    harmony: writeDraft(h),
    bars: symbols.map((chord, i) => ({
      chord,
      part: 'Часть ' + (1 + Math.floor(i / 4)),
      line: '-:' + beats[h.meter],
    })),
  };
}
export function parseChords(d: Draft, text: string) {
  const symbols = text
    .trim()
    .replaceAll('♭', 'b')
    .replaceAll('♯', '#')
    .split(/[|,\s]+/u)
    .filter(Boolean);
  if (!symbols.length || symbols.length > limit) throw Error('Нужно от 1 до 32 аккордов, по одному в такте.');
  const bars = symbols.map((chord, i) => {
    if (chord.length > 9) throw Error('Проверьте название аккорда в такте ' + (i + 1) + '.');
    chordCode(chord);
    return {
      chord,
      line: d.bars[i]?.line ?? '-:' + beats[d.meter],
      part: d.bars[i]?.part ?? 'Часть ' + (1 + Math.floor(i / 4)),
    };
  });
  const result = { ...d, bars };
  delete result.harmony;
  return result;
}
export function forms(d: Draft) {
  if (d.harmony) return imported(readDraft(d.harmony)).shapes;
  const names = spelling(d.key, 0).names;
  return d.bars.map((b) => gripFor(b.chord, 0, names));
}
export function compose(d: Draft) {
  const shape = forms(d),
    form: Piece['form'] = [];
  for (const b of d.bars) {
    const prev = form.at(-1);
    if (prev && prev[0] === b.part) prev[1]++;
    else form.push([b.part || 'Тема', 1]);
  }
  const lines = d.bars.map((b) => b.line);
  const piece: Piece = {
    id: 'my-track',
    key: d.key,
    title: d.title,
    style: d.style,
    bpm: d.bpm,
    meter: d.meter,
    swing: d.swing,
    form,
    chords: d.bars.map((b) => b.chord),
    melody: lines,
    solo: lines,
    leadIn: '',
    tasks: ['', '', '', ''],
    check: '',
    improv: '',
  };
  const score = layout(piece, 2, 0, shape);
  return { piece, score, shape };
}
const invalid = 'Файл студии не прошёл проверку. Выберите собственный проект JSON.';
function exact(v: unknown, keys: string[]): v is Record<string, unknown> {
  return (
    typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).every((k) => keys.includes(k))
  );
}
const validText = (s: unknown, limit: number): s is string =>
  typeof s === 'string' && s.length <= limit && !!s.trim() && !/[\p{Cc}\p{Cf}\p{Cs}<>]/u.test(s);
export function parseDraft(text: string): Draft {
  if (typeof text !== 'string' || text.length > maxLength) throw Error(invalid);
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw Error(invalid);
  }
  if (!exact(value, ['format', 'project']) || value.format !== format) throw Error(invalid);
  const p = value.project;
  if (
    !exact(p, ['title', 'style', 'meter', 'key', 'bpm', 'swing', 'bars', 'harmony']) ||
    !validText(p.title, 64) ||
    typeof p.style !== 'string' ||
    !genres.includes(p.style as Genre) ||
    typeof p.meter !== 'string' ||
    !Object.hasOwn(beats, p.meter) ||
    typeof p.key !== 'string' ||
    !keys.includes(p.key) ||
    typeof p.bpm !== 'number' ||
    !Number.isInteger(p.bpm) ||
    p.bpm < 40 ||
    p.bpm > 156 ||
    typeof p.swing !== 'boolean' ||
    !Array.isArray(p.bars) ||
    p.bars.length < 1 ||
    p.bars.length > limit
  )
    throw Error(invalid);
  const meter = p.meter as Draft['meter'];
  const bars = p.bars.map((b) => {
    if (
      !exact(b, ['chord', 'part', 'line']) ||
      !validText(b.chord, 9) ||
      !validText(b.part, 28) ||
      !validText(b.line, 180)
    )
      throw Error(invalid);
    chordCode(b.chord);
    parseBar(b.line, beats[meter]);
    return { chord: b.chord, part: b.part.trim(), line: b.line.trim() };
  });
  const draft: Draft = {
    title: p.title.trim(),
    style: p.style as Genre,
    key: p.key,
    meter,
    bpm: p.bpm,
    swing: p.swing,
    bars,
  };
  if (p.harmony !== undefined) {
    if (typeof p.harmony !== 'string') throw Error(invalid);
    const original = fromHarmony(p.harmony);
    if (
      original.key !== p.key ||
      original.meter !== meter ||
      original.bars.length !== bars.length ||
      original.bars.some((b, i) => bars[i].chord !== b.chord)
    )
      throw Error(invalid);
    draft.harmony = original.harmony;
  }
  return draft;
}
export function dump(draft: Draft) {
  const text = JSON.stringify({ format, project: draft }, null, 2);
  parseDraft(text);
  return text;
}
