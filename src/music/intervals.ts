import { formatPitchClass, positionsFor, type Position } from './guitar';
import { degreeIndex, intervalName, samePosition, spellingsFor, wrap, writtenOctave } from './theory';

const uses = [
  'Унисон или октавное удвоение делает звук плотнее. Состав аккорда при этом сохраняется.',
  'Полутон часто встречается между большой септимой и верхним основным тоном в maj7.',
  'Большую секунду от основания можно услышать в sus2 или как добавленную нону в add9.',
  'Малая терция от основного тона входит в минорное трезвучие вместе с чистой квинтой.',
  'Большая терция от основного тона вместе с чистой квинтой даёт мажорное трезвучие.',
  'В sus4 чистая кварта занимает место терции. Это же расстояние встречается при обращении квинты.',
  'В доминантсептаккорде между терцией и малой септимой шесть полутонов. Этот интервал называют тритоном.',
  'Чистая квинта входит и в мажорное, и в минорное трезвучие. Без терции получается квинтаккорд.',
  'Малая секста получается при обращении большой терции. Сравните ми в басу и до выше в аккорде C/E.',
  'Большая секста дополняет трезвучие в аккордах 6 и m6.',
  'Малая септима от основного тона характерна для аккордов 7 и m7.',
  'Большая септима слышна в maj7. До следующего основного тона остаётся полутон.',
];

export function intervalSpellings(pc: number) {
  const names = spellingsFor(pc);
  const alternate = ({ 0: 'B♯', 4: 'F♭', 5: 'E♯', 11: 'C♭' } as Record<number, string>)[pc];
  return alternate ? [...names, alternate] : names;
}

export function measureInterval(
  a: Position,
  b: Position,
  nameA: string = formatPitchClass(a.pitchClass),
  nameB: string = formatPitchClass(b.pitchClass),
) {
  if (!intervalSpellings(a.pitchClass).includes(nameA) || !intervalSpellings(b.pitchClass).includes(nameB)) {
    throw new RangeError('Ноты должны соответствовать выбранным позициям');
  }
  const semitones = Math.abs(a.midi - b.midi);
  const staff = degreeIndex(nameB, writtenOctave(b, nameB)) - degreeIndex(nameA, writtenOctave(a, nameA));
  const number = 1 + Math.abs(staff);
  // Adjacent altered staff letters can cross in sound, e.g. B♯3 and C♭4.
  const crossed = staff * (b.midi - a.midi) < 0;
  const name = intervalName(number, crossed ? -semitones : semitones);
  const relation = uses[wrap(semitones)];
  const uncommon = /увеличенная|уменьшённая/.test(name) && wrap(semitones) !== 6;
  return {
    semitones,
    number,
    name,
    direction: a.midi === b.midi ? 'Одна высота' : a.midi < b.midi ? 'Вверх' : 'Вниз',
    chordUse:
      (uncommon ? 'При другом написании ту же разницу высот можно встретить в аккорде. ' : '') + relation,
  };
}

// Keep the two actual pitches including octave. Simultaneous alternatives
// (different strings) precede melodic ones. Avoid mirrored duplicates for unison.
export function alternatives(a: Position, b: Position) {
  const seen = new Set<string>();
  function key(x: Position, y: Position) {
    const ids = [x.string + '-' + x.fret, y.string + '-' + y.fret];
    return (x.midi === y.midi ? ids.sort() : ids).join('/');
  }
  seen.add(key(a, b));
  return positionsFor(a.pitchClass, a.octave)
    .flatMap((first) =>
      positionsFor(b.pitchClass, b.octave).flatMap((second) => {
        const id = key(first, second);
        if (samePosition(first, second) || seen.has(id)) return [];
        seen.add(id);
        const distance = first.fret && second.fret ? Math.abs(first.fret - second.fret) : 0;
        const separate = first.string === second.string || distance > 4;
        return [
          {
            first,
            second,
            separate,
            rank: (separate ? 100 : 0) + distance * 2 + Math.max(first.fret, second.fret),
          },
        ];
      }),
    )
    .sort((p, q) => p.rank - q.rank);
}
