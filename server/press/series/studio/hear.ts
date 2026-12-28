import { spell, spellingsFor } from '../../../../src/music/theory';
// Choose a readable diatonic spelling for questions with a named third, fourth or fifth.
export function degreeNotes(base: number, degrees: string[]) {
  const options = spellingsFor(base % 12).map((root) => degrees.map((d) => spell(root, d)));
  const chord = options.sort(
    (a, b) => a.reduce((sum, x) => sum + x.note.length, 0) - b.reduce((sum, x) => sum + x.note.length, 0),
  )[0];
  return chord.map(({ note, steps }) => {
    const alteration = (note.length - 1) * (note.includes('♭') ? -1 : 1);
    return note + (Math.floor((base + steps - alteration) / 12) - 1);
  });
}
import { note, type Tone, type Clip } from '../../../../src/academy/model';
import { task } from '../../kit';
import { tableNote, type Score, pitched, take, rounded, hz, options } from './score';

const intervals = [
  'унисон',
  'малая секунда',
  'большая секунда',
  'малая терция',
  'большая терция',
  'чистая кварта',
  'тритон',
  'чистая квинта',
  'малая секста',
  'большая секста',
  'малая септима',
  'большая септима',
  'чистая октава',
];
const triads = ['минор', 'мажор', 'без терции'];
export function ear(title: string, a: Score, b: Score, k: number, area: string) {
  const v = pitched(a),
    w = pitched(b),
    p = v[k % v.length],
    r = w[(k + 2) % w.length],
    lo = Math.min(p.m, r.m),
    hi = Math.max(p.m, r.m);
  const c = (notes: Tone[], bpm = b.bpm) => take(b, 'Проверка · ' + title, notes, bpm);
  const prompt = '«' + title.replaceAll('«', '„').replaceAll('»', '“') + '». ';
  const n = note(p.m),
    m = note(r.m),
    l = 1 + (k % 4) * 0.5;
  const root = lo > 74 ? lo - 12 : lo;
  const pair: Tone[] = [
    [[p.m], 1, 0.82],
    [[r.m], 2],
    [[p.m, r.m], l, 0.8],
  ];
  const group = k % 3;
  const exercise = (ask: string, opts: string, why: string, audio: Clip) =>
    task(prompt + ask, opts, why, audio);
  switch (k % 14) {
    case 0: {
      const d = r.m - p.m;
      return exercise(
        'Куда идёт второй отдельный звук относительно первого? В конце дано созвучие.',
        d === 0 ? 'Та же высота|Вверх|Вниз' : d > 0 ? 'Вверх|Вниз|Та же высота' : 'Вниз|Та же высота|Вверх',
        tableNote(p.b, a.tuning) +
          ' и ' +
          tableNote(r.b, b.tuning) +
          '. ' +
          (d === 0
            ? 'Обе точки дают унисон.'
            : 'Расстояние в полутонах равно ' + Math.abs(d) + '. Проверьте ход в обратном направлении.'),
        c(pair),
      );
    }
    case 1: {
      const n = w.length;
      const count = n + (k % 2);
      const line = [
        ...w.map((e, i): Tone => [[e.m], i === 0 ? 1.5 : 1, 0.9]),
        ...(k % 2 ? [[[r.m], 1.5, 0.86] as Tone] : []),
      ];
      return exercise(
        'Сколько щипков в записи? Считайте повтор той же высоты новой атакой.',
        options(count, 30, 1),
        'Последовательность ' +
          line.map(([p]) => note(p[0])).join(' · ') +
          '. По одному началу на каждую позицию, всего ' +
          count +
          '.',
        c(line),
      );
    }
    case 2: {
      const a = group === 0 ? 3 : group === 1 ? 4 : 2,
        notes = [root, root + a, root + 7];
      return exercise(
        'Какой интервал образуют нижняя и средняя ноты последнего созвучия?',
        [
          group === 0 ? 'Малая терция' : group === 1 ? 'Большая терция' : 'Большая секунда',
          group === 0 ? 'Большая терция' : 'Малая терция',
          group === 2 ? 'Большая терция' : 'Большая секунда',
        ].join('|'),
        degreeNotes(root, ['1', group === 0 ? 'b3' : group === 1 ? '3' : '2', '5']).join(' – ') +
          '. Середина выше основания на ' +
          a +
          ' полутона. ' +
          (group < 2 ? 'Получился ' + triads[group] + '.' : 'Это созвучие sus2 без терции.'),
        c([
          [[root], 1],
          [[root + a], 1],
          [[root + 7], 1],
          [notes, l + 1],
        ]),
      );
    }
    case 3: {
      const parts = [p.m, r.m, p.m, r.m];
      const index = (k * 3) % 4;
      return exercise(
        'Где из четырёх атак сильнее всего выделена опора?',
        [index + 1, ...[1, 2, 3, 4].filter((x) => x !== index + 1).slice(0, 2)].join('|'),
        'Опора № ' +
          (index + 1) +
          ' приходится на ' +
          note(parts[index]) +
          '. Повторите рисунок на одном звуке, сохраняя место и силу акцента.',
        c(parts.map((u, i) => [[u], l, i === index ? 1.6 : 0.3])),
      );
    }
    case 4: {
      const d = [1, 2, 4][group];
      return exercise(
        'Два щипка, пауза и повтор пары. Сколько восьмых длится пауза при темпе ' + b.bpm + '?',
        [d, ...[1, 2, 4].filter((i) => i !== d)].join('|'),
        (n === m ? 'Оба щипка на ' + n : 'Ноты ' + n + ' и ' + m) +
          ' занимают по одной восьмой. До возвращения ' +
          n +
          ' после пары выдержите ' +
          (d === 1 ? 'паузу в одну восьмую' : d === 2 ? 'паузу в две восьмые' : 'паузу в четыре восьмые') +
          ', примерно ' +
          rounded((30 * d) / b.bpm, 2) +
          ' с.',
        c([
          [[p.m], 1],
          [[r.m], 1],
          [[], d],
          [[p.m], 1],
          [[r.m], 1],
        ]),
      );
    }
    case 5: {
      const role = k % 3;
      const part = [p.m, r.m, p.m];
      return exercise(
        'У которой из трёх нот хвост заметно короче остальных при равном времени между атаками?',
        options(role + 1, 3, 1),
        'Укорочена нота № ' +
          (role + 1) +
          ' (' +
          note(part[role]) +
          '). За ней пауза длиной три шестнадцатые. Начала стоят через четверть.',
        c(
          part.flatMap((m, i): Tone[] =>
            i === role
              ? [
                  [[m], 0.5],
                  [[], 1.5],
                ]
              : [[[m], 2]],
          ),
        ),
      );
    }
    case 6: {
      const step = [5, 7, 12][group];
      return exercise(
        'Какой интервал сначала показан мелодически, затем вместе?',
        [intervals[step], ...[5, 7, 12].filter((j) => j !== step).map((n) => intervals[n])].join('|'),
        degreeNotes(root, ['1', step === 5 ? '4' : step === 7 ? '5' : '8']).join(' и ') +
          ' разделяет интервал в ' +
          step +
          ' полутонов. Повторите оба тона, напевая верхний поверх баса.',
        c([
          [[root], l],
          [[root + step], l],
          [[root, root + step], 2.5],
        ]),
      );
    }
    case 7: {
      const labels = ['Нарастает', 'Убывает', 'Пик в середине'];
      const v1 = [0.34, 0.74, 1.4];
      const intensities = group === 0 ? v1 : group === 1 ? [...v1].reverse() : [0.46, 1.4, 0.46];
      return exercise(
        'Как изменилась сила трёх атак одной высоты?',
        [labels[group], ...labels.filter((_, j) => j !== group)].join('|'),
        'Три повтора ' +
          n +
          '. Самый сильный щипок имеет номер ' +
          (intensities.indexOf(1.4) + 1) +
          '. Сравните с чтением одной гласной в тех же пропорциях.',
        c(intensities.map((g) => [[p.m], l, g])),
      );
    }
    case 8: {
      const moves = ['bend', 'vibrato', 'hammer'] as const,
        move = moves[group];
      const words = ['Плавный подъём', 'Несколько колебаний', 'Ступенька в середине'];
      return exercise(
        'Как движется высота на длинном звуке после ровного ориентира?',
        [words[group], ...words.filter((_, i) => i !== group)].join('|'),
        'Ориентир ' +
          m +
          '. Вторая атака начинается там же. ' +
          (group === 2 ? 'Затем слышен ' : 'Затем слышно ') +
          [
            'непрерывное движение к верхнему тону.',
            'периодическое отклонение от начальной частоты.',
            'один быстрый переход на следующий уровень.',
          ][group],
        c([
          [[r.m], 1.5],
          [[], 0.5],
          [[r.m], 4, 0.92, 'plain', { kind: move, to: r.m + (move === 'vibrato' ? 0.8 : 2) }],
        ]),
      );
    }
    case 9: {
      const idx = k % 3,
        which = ['Сначала', 'В середине', 'В конце'];
      return exercise(
        'Когда прозвучала приглушённая нота?',
        [which[idx], ...which.filter((_, i) => i !== idx)].join('|'),
        'У ' +
          ['первой', 'средней', 'последней'][idx] +
          ' ноты слышен более сухой щелчок и быстро пропадает основной тон. Все три раза взята ' +
          n +
          '.',
        c([0, 1, 2].map((j) => [[p.m], l + 0.5, 0.85, j === idx ? 'muted' : 'plain'])),
      );
    }
    case 10: {
      const order = [
        [1, 1, 2],
        [1, 2, 1],
        [2, 1, 1],
      ][group];
      return exercise(
        'На какую атаку отведено вдвое больше времени?',
        options(order.indexOf(2) + 1, 3, 1),
        'В восьмых рисунок равен ' +
          order.join(' + ') +
          '. ' +
          (n === m
            ? 'Все три щипка на ' + n + ', меняется только длительность.'
            : 'Прочтите его на одном звуке и верните движение ' + n + ' – ' + m + ' – ' + n + '.'),
        c(order.map((d, i) => [[i === 1 ? r.m : p.m], d])),
      );
    }
    case 11: {
      const bass = [root, root + (hi !== lo ? hi - lo : 4)];
      const n = group === 0 ? bass[0] : group === 1 ? bass[1] : bass[0] + 12;
      if (bass[1] === bass[0] + 12) bass[1] = bass[0] + 7;
      const target = group === 1 ? bass[1] : n;
      return exercise(
        'Даны ' + note(bass[0]) + ' и ' + note(bass[1]) + '. Что звучит после короткой паузы?',
        [
          note(target),
          ...[bass[0], bass[1], bass[0] + 12].filter((i) => i !== target).map((x) => note(x)),
        ].join('|'),
        'После двух ориентиров слышна ' +
          note(target) +
          '. Её частота около ' +
          rounded(hz(target)) +
          ' Гц. Сравните с первым звуком без подсказки.',
        c([
          [[bass[0]], 1],
          [[bass[1]], 1],
          [[], 1],
          [[target], 2],
        ]),
      );
    }
    case 12: {
      const fig = group === 0 ? [1, 1, 1, 1] : group === 1 ? [2, 1, 1] : [1, 1, 1, 1, 1];
      return exercise(
        'Сколько раз звучит верхняя нота после отдельной низкой?',
        options(fig.length, 5, 3),
        'Нижняя ' +
          note(root) +
          ' прозвучала один раз. Выше неё на квинту стоит ' +
          note(root + 7) +
          '. Сосчитайте её начала по схеме ' +
          fig.join(' + ') +
          ' восьмых.',
        c([[[root], l], ...fig.map((v): Tone => [[root + 7], v, 0.9])]),
      );
    }
    default: {
      const s = group === 0 ? [1, 2, 2] : group === 1 ? [2, 1, 2] : [2, 2, 1];
      const d = area === 'слух' ? 3 : group + 2;
      return exercise(
        'В какой паре расстояние по высоте меньше, чем в двух других?',
        options(group + 1, 3, 1),
        'Каждая пара начинается с ' +
          note(root) +
          '. Подъёмы в полутонах равны ' +
          s.map((t) => t * d).join(', ') +
          '. Самый близкий сосед прозвучал в паре № ' +
          (group + 1) +
          '.',
        c(
          s.flatMap((v): Tone[] => [
            [[root], 0.75],
            [[root + v * d], 0.75],
            [[], 0.5],
          ]),
        ),
      );
    }
  }
}
