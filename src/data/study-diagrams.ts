import {fingers} from '../music/colour-key';
import { stringsIn, type OpenChord } from '../music/open-chords';
import { formatNote, noteAt } from '../music/guitar';

// The site and printed workbooks use the exact same vector drawings.
// No strings from the URL, form controls or local storage enter this markup.
interface StudyDiagram {
  title: string;
  legend: string;
  description: string;
  svg: string;
}
const ink = '#191917',
  blue = '#2044a4',
  orange = '#ff723f';
const repeat = (count: number, draw: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => draw(i)).join('');

function plate(height: number, inner: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 ${height}" fill="${ink}" font-family="Golos, sans-serif" font-weight="650" aria-hidden="true">${inner}</svg>`;
}
function label(x: number, y: number, word: string | number, size = 26, fill = ink) {
  return `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="${fill}">${word}</text>`;
}
function chordSheet(names: OpenChord[], title: string): StudyDiagram {
  const shapes = names
    .map((name, i) => {
      const lines = repeat(
        4,
        (n) => `<path d="M0 ${91 + n * 48}h175" stroke="${ink}" stroke-width="${n === 0 ? 7 : 2}"/>`,
      );
      const strings = stringsIn(name)
        .map(({ string, fret, finger }) => {
          const x = (6 - string) * 35;
          const vertical = `<path d="M${x} 91v144" stroke="${ink}" stroke-width="${(string + 4) / 3}"/>`;
          if (fret === null)
            return (
              vertical +
              `<path d="M${x - 9} 54l18 18m0-18l-18 18" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`
            );
          if (fret === 0)
            return (
              vertical + `<circle cx="${x}" cy="63" r="10" stroke="${blue}" stroke-width="4" fill="none"/>`
            );
          const y = 91 + (fret - 0.5) * 48;
          return (
            vertical +
            `<circle cx="${x}" cy="${y}" r="16" fill="${fingers[finger!]}"/>` +
            label(x, y + 8, finger!, 23, '#fff')
          );
        })
        .join('');
      return `<g transform="translate(${22 + 220 * i},0)"><g data-dm-grip="">${label(87, 34, name, 35)}${lines}${strings}</g></g>`;
    })
    .join('');
  const description =
    names
      .map(
        (name) =>
          name +
          ' — ' +
          stringsIn(name)
            .map(({ fret }) => (fret === null ? 'пропуск' : fret))
            .join(', '),
      )
      .join('. ') + '.';
  return {
    title,
    legend:
      'Толстая линия по краю — шестая струна, тонкая — первая. Кружок означает открытую струну, крестик — пропуск. 1 — указательный палец, 2 — средний, 3 — безымянный.',
    description: 'Лады от толстой струны к тонкой. ' + description,
    svg: plate(
      244,
      '<path d="M219 28V234M439 28V234" stroke="#171719" opacity=".2" stroke-dasharray="3 6" stroke-width="1.5"/>' +
        shapes,
    ),
  };
}

function tablature(together: boolean): StudyDiagram {
  const staff = (offset: number, name: string, events: [number, number][]) => {
    const lines = repeat(6, (n) => {
      const y = 66 + n * 33;
      return (
        label(11, y + 8, n + 1, 23) + `<path d="M39 ${y}h265" stroke="${ink}" stroke-width="${1.6 + n * 0.3}"/>`
      );
    });
    const marks = events
      .map(([string, x]) => {
        const y = 66 + (string - 1) * 33;
        return (
          `<rect x="${x - 20}" y="${y - 15}" width="40" height="30" rx="7" fill="${blue}"/>` +
          label(x, y + 9, 0, 25, 'white')
        );
      })
      .join('');
    return `<g transform="translate(${offset},0)">${label(169, 28, name, 27)}${lines}${marks}</g>`;
  };
  const legend = together
    ? 'Слева оба нуля стоят в одном столбце. Справа второй ноль сдвинут вправо, поэтому вторая струна зазвучит позже.'
    : 'Цифры слева нумеруют струны сверху вниз. Синий ноль ставят на линии той струны, которую нужно сыграть открытой.';
  return {
    title: together ? 'Два способа прочитать табы' : 'Табулатура · Открытые струны',
    description: together
      ? 'Сначала две верхние струны одновременно. На правой схеме первая и вторая по очереди.'
      : 'Ноль на первой линии и ноль на пятой линии показаны отдельно.',
    legend,
    svg: plate(
      253,
      staff(
        8,
        together ? 'Вместе' : 'Первая',
        together
          ? [
              [1, 169],
              [2, 169],
            ]
          : [[1, 169]],
      ) +
        staff(
          348,
          together ? 'По очереди' : 'Пятая',
          together
            ? [
                [1, 106],
                [2, 221],
              ]
            : [[5, 169]],
        ),
    ),
  };
}

/** A companion for the web lessons and their single-page classroom handouts. */
export function octavePairs(id: string): StudyDiagram | undefined {
  if (id !== 'notes-04' && id !== 'notes-05') return;
  const same = id === 'notes-04';
  const pairs = (
    same
      ? [
          [5, 0],
          [6, 5],
          [4, 7],
          [3, 2],
          [2, 10],
          [1, 5],
        ]
      : [
          [5, 0],
          [5, 12],
          [5, 0],
          [3, 2],
          [5, 3],
          [3, 5],
        ]
  ).map(([s, f]) => noteAt(s, f));
  const lines = repeat(6, (i) => {
    const y = 67 + 33 * i;
    return (
      label(14, y + 8, i + 1, 23) + `<path d="M41 ${y}h614" stroke="${ink}" stroke-width="${1.5 + i * 0.33}"/>`
    );
  });
  const notes = pairs
    .map(({ string, fret, midi }, i) => {
      const x = 107 + Math.floor(i / 2) * 205 + (i % 2) * 76,
        y = 67 + 33 * (string - 1);
      return (
        label(x, 32, formatNote(midi), 27, blue) +
        `<rect x="${x - 23}" y="${y - 16}" width="46" height="32" rx="6" fill="${blue}"/>` +
        label(x, y + 9, fret, 25, 'white')
      );
    })
    .join('');
  return {
    title: same ? 'Три пары одинаковых по высоте звуков' : 'Октава · Два пути и перенос',
    legend: same
      ? 'Сыграйте по две ноты между разделителями. Сравните тембр каждой пары. Ноль означает открытую струну, другие числа показывают лады.'
      : 'Слева сыграйте две ля на пятой струне. В середине перенесите верхнюю ля на третью струну. Справа сдвиньте обе ноты на три лада и получите две до.',
    description:
      pairs
        .map(
          ({ string, fret, midi }) =>
            formatNote(midi) + ', струна ' + string + ', ' + (fret ? 'лад ' + fret : 'открытая'),
        )
        .join('. ') + '.',
    svg: plate(
      253,
      lines +
        '<path d="M247 6V248M452 6V248" stroke="#595959" stroke-dasharray="4 5" stroke-width="2"/>' +
        notes,
    ),
  };
}

function waves(pitch: boolean): StudyDiagram {
  function row(y: number, cycles: number, amplitude: number, name: string, stroke: string) {
    const points = repeat(
      161,
      (i) =>
        `${i ? 'L' : 'M'}${155 + 3.1 * i} ${(y - amplitude * Math.sin((i / 160) * cycles * Math.PI * 2)).toFixed(2)} `,
    );
    return (
      label(65, y + 10, name, 27) +
      `<path d="M151 ${y}h503" stroke="${ink}" opacity=".4" stroke-width="2" stroke-dasharray="5 6"/>
    <path d="${points}" stroke="${stroke}" stroke-width="6" stroke-linecap="round" fill="none"/>`
    );
  }
  return {
    title: pitch ? 'Высота и частота' : 'Размах колебаний',
    description: pitch
      ? 'Вверху два полных колебания, внизу четыре за то же время.'
      : 'Две синусоиды с одинаковым периодом. Нижняя имеет меньшую амплитуду.',
    legend: pitch
      ? 'За одно и то же время нижняя кривая успевает совершить вдвое больше полных колебаний. Звук на октаву выше.'
      : 'Это упрощённые волны. В обоих рисунках одинаковое число колебаний за одно время. У тихого звука меньше размах.',
    svg: plate(
      211,
      row(53, 2, 38, pitch ? '110 Гц' : 'Громче', blue) +
        row(158, pitch ? 4 : 2, pitch ? 38 : 12, pitch ? '220 Гц' : 'Тише', ink),
    ),
  };
}

function scale(): StudyDiagram {
  const frets = [3, 5, 7, 8, 10, 12, 14, 15];
  const points = frets
    .map((fret, i) => {
      const x = 38 + (fret - 3) * 49;
      const previous = i ? frets[i - 1] : fret;
      const step = fret - previous;
      return (
        label(x, 32, formatNote(noteAt(5, fret).midi, 'latin', 'sharp', false), 29) +
        (step ? label(x - step * 24.5, 142, '+' + step, 23, step === 1 ? blue : ink) : '') +
        `<circle cx="${x}" cy="77" r="23" fill="${step === 1 ? blue : ink}"/>` +
        label(x, 86, fret, 24, 'white')
      );
    })
    .join('');
  return {
    title: 'До мажор · Пятая струна',
    legend:
      'В кругах указаны лады. Расстояние в один лад даёт полутон, в два лада — тон. Короткие шаги приходятся на ми–фа и си–до.',
    description:
      'Пятая струна. До — третий лад, ре — пятый, ми — седьмой, фа — восьмой, соль — десятый, ля — двенадцатый, си — четырнадцатый и до — пятнадцатый.',
    svg: plate(159, `<path d="M38 77H626" stroke="${ink}" stroke-width="3"/>` + points),
  };
}

function stringLength(): StudyDiagram {
  const active = (x: number, y: number, length: number) => {
    return `<path d="M${x} ${y}q${length / 2} -60 ${length} 0q${-length / 2} 60 ${-length} 0Z" stroke="${blue}" stroke-width="4" fill="#2044a416"/>
    <circle cx="${x}" cy="${y}" r="7"/><circle cx="${x + length}" cy="${y}" r="7"/>`;
  };
  return {
    title: 'Открытая струна и её половина',
    description: 'Второй рисунок выделяет участок от двенадцатого лада до подставки.',
    legend:
      'Синим показан звучащий участок. Если прижать струну на двенадцатом ладу, он сократится примерно вдвое, а частота колебаний удвоится.',
    svg: plate(
      214,
      `<path d="M18 52H642 M310 150H642 M330 8V190" stroke="${ink}" stroke-width="2.6" opacity=".55" stroke-dasharray="7 6"/>` +
        active(18, 52, 624) +
        active(330, 150, 312) +
        label(146, 160, '12-й лад', 29) +
        `<path d="M231 150H310l-16 -12m16 12l-16 12" fill="none" stroke="${ink}" stroke-width="4"/>`,
    ),
  };
}

function gain(): StudyDiagram {
  const knobs = [
    ['Gain', 'На входе', -50],
    ['Volume', 'Канал', 28],
    ['Master', 'Общий выход', -92],
  ] as const;
  const svg = knobs
    .map(([word, meaning, angle], i) => {
      const tickmarks = repeat(
        11,
        (t) => `<path transform="rotate(${-135 + t * 27})" d="M0 -61V-71" stroke="${ink}" stroke-width="4"/>`,
      );
      return `<g transform="translate(${110 + i * 220},82)">${tickmarks}<circle r="50" fill="${ink}"/><circle r="43" stroke="#777" stroke-width="2" fill="none"/><path d="M0 -41V-8" transform="rotate(${angle})" stroke="${orange}" stroke-width="9" stroke-linecap="round"/>${label(0, 97, word, 34)}${label(0, 133, meaning, 24, blue)}</g>`;
    })
    .join('');
  return {
    title: 'Три регулятора усилителя',
    description: 'Слева направо Gain, Volume и Master.',
    legend:
      'Пример панели с раздельными громкостями канала и всего усилителя. Положения ручек условные. У вашей модели назначения могут отличаться.',
    svg: plate(230, svg),
  };
}

export const diagrams: Partial<Record<string, StudyDiagram>> = {
  'sound-03': waves(true),
  'sound-04': waves(false),
  'sound-08': stringLength(),
  'rhythm-02': tablature(false),
  'rhythm-03': tablature(true),
  'notes-09': chordSheet(['E', 'Em', 'Am'], 'Первые три аккорда'),
  'notes-10': chordSheet(['C', 'C/E', 'C/G'], 'До мажор · Меняем бас'),
  'harmony-01': scale(),
  'amps-05': gain(),
};
