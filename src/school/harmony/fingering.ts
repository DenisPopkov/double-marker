import { noteAt } from '../../music/guitar';
import { shapeKey, readShape, type Shape } from '../../music/chords';
import { openChords } from '../../music/open-chords';

export type Fingering = {
  frets: Shape;
  fingers: Shape;
  first: number;
  barre: boolean;
  effort: number;
};

const standard = new Map<string, Shape>();
for (const chord of Object.values(openChords)) {
  standard.set(shapeKey(readShape(chord.frets)!), readShape(chord.fingers)!);
}
for (const [form, hand] of [
  ['320003', '320004'],
  ['320033', '210034'],
  ['-02220', '-01230'],
  ['--0232', '--0132'],
  ['--0231', '--0231'],
  ['133211', '134211'],
  ['-24432', '-13421'],
  ['-02020', '-01020'],
  ['-02010', '-02010'],
  ['020100', '020100'],
  ['020000', '020000'],
  ['-32000', '-32000'],
  ['-32010', '-32010'],
  ['--0212', '--0213'],
  ['--0211', '--0211'],
  ['--0222', '--0123'],
  ['--3210', '--3210'],
  ['-24232', '-13121'],
  ['-21202', '-21304'],
  ['-32310', '-32410'],
  ['-02223', '-01234'],
])
  standard.set(shapeKey(readShape(form)!), readShape(hand)!);

// One finger normally serves one string. Merge two or more positions only if
// pressing all the strings between them does not mute an open or lower fret.
export function assign(frets: Shape) {
  const known = standard.get(shapeKey(frets));
  if (known) return [...known];
  const stops = frets
    .flatMap((fret, i) => (fret ? [{ fret, indices: [i] }] : []))
    .sort((a, b) => a.fret - b.fret || a.indices[0] - b.indices[0]);
  while (stops.length > 4) {
    let best: number[] = [];
    for (let i = 0; i < stops.length; i++) {
      const { fret, indices } = stops[i];
      const group = [i];
      for (let j = i + 1; j < stops.length && stops[j].fret === fret; j++) {
        if (frets.slice(indices[0], stops[j].indices[0]).some((x) => (x ?? 0) < fret)) break;
        group.push(j);
      }
      if (group.length > best.length) best = group;
    }
    if (best.length < 2) return;
    const first = stops[best[0]];
    for (const i of best.slice(1).reverse()) first.indices.push(...stops.splice(i, 1)[0].indices);
  }
  // Allow a spare finger for an unused fret in the stretch.
  const fingers: Shape = frets.map((x) => (x === null ? null : 0));
  let previous = 0;
  stops.forEach(({ fret, indices }, i) => {
    const finger = Math.min(4 - stops.length + 1 + i, Math.max(previous + 1, fret - stops[0].fret + 1));
    for (const n of indices) fingers[n] = finger;
    previous = finger;
  });
  return fingers;
}

const cache = new Map<string, Fingering[]>();
// Use six to one string order. Chord membership is by pitch class, the bass
// is absolute and strings may not cross. Keep exactly the selected inversion.
export function fingerings(classes: number[], bass: number): Fingering[] {
  const id = [...classes].sort((a, b) => a - b).join('.') + '/' + bass;
  const known = cache.get(id);
  if (known) return known;
  const wanted = new Set(classes);
  const choices = Array.from({ length: 6 }, (_, index) =>
    Array.from({ length: 11 }, (_, fret) => noteAt(6 - index, fret)).filter((p) => wanted.has(p.pitchClass)),
  );
  const found: Fingering[] = [];
  const frets: Shape = Array(6).fill(null);
  const full = classes.reduce((mask, c) => mask | (1 << c), 0);
  function visit(n: number, first: number, low: number, high: number, last: number, mask: number) {
    if (n === 6) return;
    for (const p of choices[n]) {
      if ((first === n && p.pitchClass !== bass) || p.midi <= last) continue;
      const lo = p.fret ? Math.min(low, p.fret) : low;
      const hi = Math.max(p.fret, high);
      if (hi - lo > 3) continue;
      frets[n] = p.fret;
      const next = mask | (1 << p.pitchClass);
      if (next === full) {
        const fingers = assign(frets);
        if (fingers) {
          const pressed = fingers.filter((x): x is number => !!x);
          const count = new Set(pressed).size;
          const barre = pressed.length !== count;
          const span = hi ? hi - lo : 0;
          const effort =
            (standard.has(shapeKey(frets)) ? -7 : 0) +
            (hi ? lo : 0) * 0.82 +
            (barre ? 3 : 0) +
            span * 0.6 +
            count * 0.88 -
            (n - first + 1) * 0.82 +
            (frets.includes(0) && lo > 4 ? 5 : 0);
          found.push({ frets: [...frets], fingers, first: hi <= 4 ? 1 : lo, barre, effort });
        }
      }
      visit(n + 1, first, lo, hi, p.midi, next);
      frets[n] = null;
    }
  }
  for (let start = 0; start <= 6 - classes.length; start++) visit(start, start, 99, 0, -1, 0);
  found.sort((a, b) => a.effort - b.effort);
  if (!found.length) throw Error('Не найдена форма для заданного баса.');
  const selected = [found[0]];
  for (const test of [
    (v: Fingering) => v.frets.filter((f) => f !== null).length === classes.length,
    (v: Fingering) => !v.frets.includes(0) && v.first > selected[0].first,
    () => true,
  ]) {
    for (const item of found) {
      if (selected.length >= 3) break;
      if (test(item) && !selected.includes(item)) {
        selected.push(item);
        if (selected.length < 3) break;
      }
    }
  }
  cache.set(id, selected);
  return selected;
}
