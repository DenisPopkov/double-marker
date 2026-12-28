import { MAX_FRET, noteAt, type Position } from './guitar';
import { openChords } from './open-chords';
import { formula, preferredRoot, type Tone, wrap } from './theory';

export type ChordType = {
  id: string;
  suffix: string;
  title: string;
  degrees: string;
  explanation: string;
};

export const chordTypes: ChordType[] = [
  {
    id: 'major',
    suffix: '',
    title: 'Мажор',
    degrees: '1 3 5',
    explanation:
      'Большая терция и чистая квинта дают мажорное трезвучие. После буквы основного тона суффикс не нужен.',
  },
  {
    id: 'minor',
    suffix: 'm',
    title: 'Минор',
    degrees: '1 b3 5',
    explanation: 'Малая терция над основным тоном делает трезвучие минорным. В записи это буква m.',
  },
  {
    id: '5',
    suffix: '5',
    title: 'Квинтаккорд',
    degrees: '1 5',
    explanation:
      'Только основной тон и квинта. Терции нет, поэтому мажор или минор по этим звукам определить нельзя.',
  },
  {
    id: 'dim',
    suffix: 'dim',
    title: 'Уменьшённое трезвучие',
    degrees: '1 b3 b5',
    explanation: 'Две малые терции подряд образуют уменьшённую квинту между крайними звуками.',
  },
  {
    id: 'aug',
    suffix: 'aug',
    title: 'Увеличенное трезвучие',
    degrees: '1 3 #5',
    explanation: 'Две большие терции подряд. Симметрия допускает три разных основных тона.',
  },
  {
    id: 'sus2',
    suffix: 'sus2',
    title: 'С задержанной секундой',
    degrees: '1 2 5',
    explanation: 'Место терции заняла большая секунда. Те же звуки образуют sus4 от другой ноты.',
  },
  {
    id: 'sus4',
    suffix: 'sus4',
    title: 'С задержанной квартой',
    degrees: '1 4 5',
    explanation: 'Вместо терции звучит чистая кварта. Те же звуки можно назвать sus2 от другой ноты.',
  },
  {
    id: '6',
    suffix: '6',
    title: 'Мажор с секстой',
    degrees: '1 3 5 6',
    explanation: 'Большая секста добавлена к мажорному трезвучию. В записи это цифра 6.',
  },
  {
    id: 'm6',
    suffix: 'm6',
    title: 'Минор с секстой',
    degrees: '1 b3 5 6',
    explanation: 'Малая терция указывает на минор, а добавленная секста остаётся большой.',
  },
  {
    id: '7',
    suffix: '7',
    title: 'Доминантсептаккорд',
    degrees: '1 3 5 b7',
    explanation: 'В основе мажорное трезвучие. Цифра 7 указывает на малую септиму над основным тоном.',
  },
  {
    id: 'maj7',
    suffix: 'maj7',
    title: 'Большой мажорный септаккорд',
    degrees: '1 3 5 7',
    explanation: 'Мажорное трезвучие с большой септимой. От неё до следующего основного тона всего полтона.',
  },
  {
    id: 'm7',
    suffix: 'm7',
    title: 'Малый минорный септаккорд',
    degrees: '1 b3 5 b7',
    explanation:
      'К минорному трезвучию добавлена малая септима. Набор нот совпадает с мажорным аккордом с секстой от другой ноты.',
  },
  {
    id: 'mMaj7',
    suffix: 'mMaj7',
    title: 'Минор с большой септимой',
    degrees: '1 b3 5 7',
    explanation:
      'Минорная терция и большая септима встречаются вместе на первой ступени гармонического минора.',
  },
  {
    id: 'm7b5',
    suffix: 'm7♭5',
    title: 'Полууменьшённый',
    degrees: '1 b3 b5 b7',
    explanation: 'Уменьшённое трезвучие с малой септимой. Знак ♭5 указывает на пониженную квинту.',
  },
  {
    id: 'dim7',
    suffix: 'dim7',
    title: 'Уменьшённый септаккорд',
    degrees: '1 b3 b5 bb7',
    explanation:
      'Три малые терции подряд. Последний звук записывают как уменьшённую септиму, поэтому возможен двойной бемоль.',
  },
  {
    id: '7sus4',
    suffix: '7sus4',
    title: 'Септаккорд с задержанием',
    degrees: '1 4 5 b7',
    explanation: 'Малая септима остаётся на месте, а чистая кварта занимает место терции.',
  },
  {
    id: 'add9',
    suffix: 'add9',
    title: 'Мажор с ноной',
    degrees: '1 3 5 9',
    explanation:
      'К мажорному трезвучию добавлена большая нона. Обозначение add9 говорит, что септима не требуется.',
  },
  {
    id: 'madd9',
    suffix: 'madd9',
    title: 'Минор с ноной',
    degrees: '1 b3 5 9',
    explanation: 'У минорного трезвучия появился четвёртый звук, большая нона. Септима не добавлена.',
  },
  {
    id: '9',
    suffix: '9',
    title: 'Доминантнонаккорд',
    degrees: '1 3 5 b7 9',
    explanation: 'Мажорное трезвучие, малая септима и большая нона. В отличие от add9 здесь есть септима.',
  },
  {
    id: 'maj9',
    suffix: 'maj9',
    title: 'Мажорный нонаккорд',
    degrees: '1 3 5 7 9',
    explanation: 'Большая септима и большая нона дополняют мажорное трезвучие.',
  },
  {
    id: 'm9',
    suffix: 'm9',
    title: 'Минорный нонаккорд',
    degrees: '1 b3 5 b7 9',
    explanation: 'Основу составляют минорное трезвучие и малая септима. Сверху добавлена большая нона.',
  },
];

export type Shape = (number | null)[];
export const examples = {
  Am: openChords.Am.frets,
  C: openChords.C.frets,
  Em: openChords.Em.frets,
  Fmaj7: '--3210',
  Dsus2: '--0230',
  Asus4: '-02230',
  E7: '020100',
  Cadd9: '-32033',
  'C/E': openChords['C/E'].frets,
  'C/G': openChords['C/G'].frets,
} as const;

export function readShape(code: string | null): Shape | undefined {
  if (!code) return;
  const cells = code.includes(',') ? code.split(',') : Array.from(code);
  if (cells.length !== 6 || cells.some((s) => !/^([xX-]|\d|1\d|2[0-2])$/.test(s))) return;
  return cells.map((s) => (/[xX-]/.test(s) ? null : Number(s)));
}
export function shapeText(shape: Shape) {
  return shape.map((n) => n ?? '×').join(' ');
}
export function shapeKey(shape: Shape) {
  return shape.map((n) => n ?? 'x').join(',');
}

export function analyzeShape(shape: Shape) {
  if (shape.length !== 6) throw new RangeError('Нужно шесть струн');
  const sounds = shape.flatMap((f, i) => (f === null ? [] : [noteAt(6 - i, f)]));
  const bass = sounds.reduce<Position | undefined>(
    (previous, p) => (!previous || p.midi < previous.midi ? p : previous),
    undefined,
  );
  return { sounds, bass, classes: new Set(sounds.map((p) => p.pitchClass)) };
}

export function chordType(id: string) {
  const type = chordTypes.find((t) => t.id === id);
  if (!type) throw new RangeError('Неизвестный тип аккорда');
  return type;
}

export function chordName(root: string, type: ChordType, bass: Tone) {
  return root + type.suffix + (bass.number === 1 ? '' : '/' + bass.note);
}
export function inversion(tone: Tone) {
  if (tone.number === 1) return 'Основной вид';
  if (tone.number === 3) return 'Первое обращение';
  if (tone.number === 5) return 'Второе обращение';
  if (tone.number === 7) return 'Третье обращение';
  if (tone.number === 9) return 'Нона в басу';
  return 'В басу ступень ' + tone.degree;
}

const templates = chordTypes.map((type) => ({ type, offsets: formula('C', type.degrees).map((t) => t.pc) }));

export function identify(shape: Shape) {
  const { bass, classes } = analyzeShape(shape);
  if (!bass || classes.size < 2) return [];
  return Array.from(classes)
    .flatMap((pc) =>
      templates.flatMap(({ type, offsets }) => {
        if (classes.size !== offsets.length || !offsets.every((n) => classes.has(wrap(n + pc)))) return [];
        const root = preferredRoot(pc, type.degrees);
        const tones = formula(root, type.degrees);
        const low = tones.find((t) => t.pc === bass.pitchClass)!;
        return [{ root, type, tones, bass: low, name: chordName(root, type, low) }];
      }),
    )
    .sort((a, b) => Number(a.bass.number !== 1) - Number(b.bass.number !== 1));
}

export interface Voicing {
  shape: Shape;
  bass: Tone;
  name: string;
  open: boolean;
  fingers: number;
  first: number;
}

// A barre may cover a higher stopped fret. A lower or open string interrupts it.
export function fingerCount(shape: Shape) {
  let count = 0;
  const running = new Set<number>();
  for (const fret of shape) {
    for (const pressed of running) if (pressed > (fret ?? 0)) running.delete(pressed);
    if (fret && !running.has(fret)) {
      running.add(fret);
      count++;
    }
  }
  return count;
}

const commonShapes = new Set(
  [
    ...Object.values(examples),
    '022100',
    '320003',
    '320033',
    '-00232',
    '--0232',
    '-02220',
    '--0231',
    '133211',
    '-24432',
    '-02010',
    '-32000',
    '--0212',
    '-02020',
    '-00231',
    '320001',
    '-02200',
    '--0233',
  ].map((s) => shapeKey(readShape(s)!)),
);

// Familiar E, A and D family shapes stay practical when moved up with a barre.
// This preference changes only ordering, never the required pitch classes.
const movable = new Set(
  [
    '022100',
    '022000',
    '020100',
    '020000',
    '021100',
    '022200',
    '022300',
    '022---',
    '-02220',
    '-02210',
    '-02020',
    '-02010',
    '-02120',
    '-02000',
    '-02200',
    '-02230',
    '-022--',
    '--0232',
    '--0231',
    '--0212',
    '--0211',
    '--0222',
    '--0233',
    '--0230',
    '--023-',
  ].map((s) => shapeKey(readShape(s)!)),
);

function familiarClosed(shape: Shape, first: number) {
  return movable.has(shapeKey(shape.map((f) => (f === null ? null : f - first))));
}

// Enumerate contiguous string groups, each inside one four-fret hand span.
// Reject omitted degrees, unplayable finger counts and exact duplicates.
export function voicings(root: string, id: string): Voicing[] {
  const type = chordType(id);
  const tones = formula(root, type.degrees);
  const wanted = new Map(tones.map((t) => [t.pc, t]));
  const seen = new Set<string>();
  const results: (Voicing & { rank: number })[] = [];
  for (let start = 1; start <= MAX_FRET - 3; start++) {
    const choices = Array.from({ length: 6 }, (_, i) =>
      [0, start, start + 1, start + 2, start + 3]
        .map((f) => noteAt(6 - i, f))
        .filter((p) => wanted.has(p.pitchClass)),
    );
    const shape: Shape = Array(6).fill(null);
    function visit(i: number, firstString: number, lowest: number, mask: number) {
      if (i === 6) return;
      for (const p of choices[i]) {
        shape[i] = p.fret;
        const nextLow = Math.min(p.midi, lowest);
        const included = mask | (1 << p.pitchClass);
        if (i - firstString + 1 >= tones.length && tones.every((t) => included & (1 << t.pc))) {
          const key = shapeKey(shape);
          if (!seen.has(key)) {
            seen.add(key);
            const fingers = fingerCount(shape);
            if (fingers <= 4) {
              const frets = shape.filter((f): f is number => !!f);
              const first = Math.min(...frets, MAX_FRET);
              const span = frets.length ? Math.max(...frets) - first : 0;
              const bass = wanted.get(nextLow % 12)!;
              const open = shape.includes(0);
              const rank =
                (commonShapes.has(key) ? -120 : !open && familiarClosed(shape, first) ? -34 : 0) +
                (bass.number === 1 ? 0 : 25) +
                (frets.length ? first : 0) * 2.8 +
                2 * span +
                1.5 * fingers -
                (i - firstString) * 3;
              results.push({
                shape: shape.slice(),
                bass,
                name: chordName(root, type, bass),
                open,
                fingers,
                first: frets.length ? Math.min(first, MAX_FRET - 3) : 1,
                rank,
              });
            }
          }
        }
        visit(i + 1, firstString, nextLow, included);
        shape[i] = null;
      }
    }
    for (let i = 0; i <= 6 - tones.length; i++) visit(i, i, Infinity, 0);
  }
  return results.sort((a, b) => a.rank - b.rank);
}

export function selectVoicings(all: Voicing[], limit = 6) {
  // Offer a useful mix, including closed shapes and different possible bass notes.
  const picked = new Set<Voicing>();
  function add(predicate: (v: Voicing) => boolean) {
    const v = all.find(predicate);
    if (v) picked.add(v);
  }
  add((v) => v.bass.number === 1);
  add((v) => !v.open && v.bass.number === 1);
  add((v) => v.open);
  for (const tone of new Set(all.map((v) => v.bass.number))) add((v) => v.bass.number === tone);
  for (const v of all) {
    if (picked.size >= limit) break;
    picked.add(v);
  }
  return [...picked].slice(0, limit);
}
