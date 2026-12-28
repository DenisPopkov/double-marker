import { rhythmLesson } from './pocket';
import { compareReading } from './sight';
import { keyCheck } from './functionsEar';
import { type Manuscript, type FinalExam, page, section, unit, work, standard } from '../author';
import { q } from '../../books/author';
import { note, type Tone } from '../../../../src/academy/model';
import { experiment, divisions, boundaries } from './contrast';
import { quarterTempo, type Score, notation, pitched, take, score, rounded } from './score';
import { card, type PlateMaker } from './plots';
import { ensemble, coach } from './ensemble';
import { ear } from './hear';

function listening(title: string, a: Score, b: Score, key: string, k: number) {
  const fx = experiment(key);
  const options = [
    [0, 1, 2],
    [1, 0, 2],
    [2, 1, 0],
    [1, 2, 0],
    [0, 2, 1],
    [2, 0, 1],
  ][(k + Math.floor(k / 11)) % 6];
  const names = ['I', 'II', 'III'];
  const v = pitched(a),
    w = pitched(b);
  const m = key === 'mode110' ? 45 : v[k % v.length].m,
    n = w[(k + 1) % w.length].m;
  const target = v.at(-1)!.m;
  const groups = divisions[key];
  const tailWindow = key === 'tails' || key === 'cutout' || key === 'mode110';
  const motif: Tone[] = tailWindow
    ? [
        [[m], 2, 0.89],
        [[n], 0.5, 1.1],
        [[], 1.5],
        [[target], 1, 0.89],
      ]
    : groups
      ? Array.from({ length: a.ticks }, (): Tone => [[m], 1, 0.89])
      : [
          [[m], key === 'pair' || key === 'wow' || key === 'swell' ? 5 : 2.5, 0.89],
          [[n], 1, 0.89],
          [[target], 1.5, 0.89],
        ];
  const speed = key === 'sync96' ? 96 : key === 'sync120' ? 120 : 66 + ((k * 31) % 43);
  const raw = take(a, 'Модель', motif, speed);
  raw.beat = 2;
  const sources = options.map((v, i) => fx.colour({ ...raw, label: 'Проба ' + names[i] }, v));
  const chain = groups
    ? note(m) + ' × ' + a.ticks
    : tailWindow
      ? [note(m), note(n), 'пауза', note(target)].join(' – ')
      : [m, n, target].map((v) => note(v)).join(' – ');
  const display = fx.display;
  const order = display.map((_, v) => names[options.indexOf(v)]);
  const chart = groups
    ? card(
        'Деление · ' + quarterTempo(speed),
        'Вариант|Длины групп|Акценты от начала;' +
          groups
            .map(
              (pattern, i) =>
                i +
                1 +
                '|' +
                pattern +
                '|' +
                boundaries(pattern)
                  .starts.map((v) => v + 1)
                  .join(', '),
            )
            .join(';'),
      )
    : card(
        'Исходный рисунок · ' + quarterTempo(speed),
        (tailWindow ? 'Место|Высота до опыта|Восьмые;' : 'Атака|Высота до опыта|Восьмые;') +
          motif
            .map(([[m], len], i) => i + 1 + '|' + (m == null ? 'Пауза' : note(m)) + '|' + rounded(len))
            .join(';'),
      );
  const compare = [
    key === 'separate'
      ? 'После какой из первых двух нот лучше всего слышно разницу между соседними вариантами?'
      : 'На какой из трёх нот вам легче всего различить соседние варианты?',
    'Сравните два самых близких для вас дубля ещё раз, начав с последнего.',
    'Скажите вслух, в какой точке рисунка вы узнали крайние варианты.',
    'Попросите напарника включить один из дублей повторно и укажите его место в ряду.',
    'После паузы повторите сравнение в обратной очередности.',
    'Закройте подписи. Выберите две версии, между которыми проще всего услышать разницу.',
  ][k % 6];
  const letters = ['I', 'II', 'III'];
  const guide = groups
    ? 'В каждой пробе звучит одна высота ' + note(m) + '. Первая восьмая получает номер 1.'
    : key === 'mode110'
      ? 'После второго щипка наступает пауза. Прислушайтесь, как в ней затухает низкое ля.'
      : tailWindow
        ? 'Смена в начале паузы. Слушайте остаток второго звука до третьей атаки.'
        : ['start', 'gap', 'end', 'damp', 'gate', 'sag'].includes(key)
          ? 'Считайте от начала файла, включая тишину.'
          : ['mute', 'focus', 'dirt', 'contour', 'grouping'].includes(key)
            ? 'Сопоставьте все три атаки, начиная с ' + note(m) + '.'
            : key === 'separate'
              ? (m === n
                  ? 'Сравните тишину после первого и второго ' + note(m) + '.'
                  : 'Слушайте просветы после ' + note(m) + ' и ' + note(n) + '.') +
                ' Длина последней ноты ' +
                note(target) +
                ' сохраняется.'
              : key === 'shift'
                ? 'Слушайте, когда начинается вторая нота относительно первой. Третья помогает удержать общую длину пары.'
                : key === 'swell'
                  ? 'Сравните нарастание первой ноты ' + note(m) + ' от самого начала каждой записи.'
                  : [
                        'click',
                        'meter',
                        'trem',
                        'wah',
                        'chorus',
                        'double',
                        'echo',
                        'sync96',
                        'sync120',
                        'wash',
                        'reflect',
                        'wow',
                        'pair',
                      ].includes(key)
                    ? 'Слушайте всю запись от ' + note(m) + ' до окончания, затем повторите её без остановок.'
                    : [
                        'Сверяйте настройки на первой ноте ' + note(m) + '.',
                        m === n
                          ? (m === target ? 'Сравните три атаки ' : 'Сравните первые две атаки ') +
                            note(m) +
                            '.'
                          : 'Проверьте различие на ходе ' + note(m) + ' – ' + note(n) + '.',
                        'Сравните завершение на ' + note(target) + '.',
                        m === n
                          ? 'До переключения дважды напойте ' + note(m) + '.'
                          : 'До переключения напойте ' + note(m) + ' и ' + note(n) + ' в удобном регистре.',
                      ][k % 4];
  const ident = letters.map((x, i) => x + ' — ' + display[options[i]]).join(', ') + '.';
  return page(
    'Звуковой опыт',
    fx.title + ' · ' + title,
    fx.cue + ' Три пробы используют один рисунок ' + chain + '. Изменены параметры модели.',
    chart,
    (m === n && n === target
      ? fx.method.replace('верхнюю ноту', 'ноту').replace('извлечении верхней ноты', 'каждом щипке')
      : fx.method) +
      ' ' +
      (['oct', 'step', 'harmonic'].includes(key)
        ? [
            'Сверьте первую высоту с исходной нотой ' + note(m) + '.',
            'Напойте исходный ход от ' + note(m) + ' к ' + note(n) + ' и сравните три переноса.',
            'Сравните последнюю ноту с исходной высотой ' + note(target) + '.',
            'Перед сравнением найдите исходную ноту ' + note(m) + ' на гитаре.',
          ][k % 4]
        : guide) +
      ' Шкала — ' +
      display.join(' / ') +
      '.',
    fx.goal +
      ' ' +
      (groups
        ? 'На какой щипок приходится вторая опора в каждой записи? Если вторые опоры совпали, проверьте, есть ли третий акцент и где он стоит.'
        : compare) +
      ' Дайте ответ для ряда ' +
      chain +
      '.',
    order.join(' → ') +
      '. ' +
      ident +
      ' В первом проходе используйте только слух. Затем сверяйте по одной настройке, сохраняя темп ' +
      speed +
      '.',
    sources,
    { blind: true },
  );
}

function parse(text: string, n: number, where: string): string[] {
  const fields = text.split('|').map((x) => x.trim());
  if (fields.length !== n || fields.some((x) => !x))
    throw Error(where + ' · ожидается ' + n + ' полей · ' + text);
  return fields;
}
function final(exam: string): FinalExam {
  const [title, setup, one, two, challenge, doIt, success, first, second, transfer, link, ...rest] = exam
    .trim()
    .split('\n')
    .map((t) => t.trim());
  if (!link || rest.length) throw Error('Выпускная работа ' + title + ' · ' + [link, ...rest].join());
  const point = (row: string) => {
    const [n, task, pass] = parse(row, 3, title);
    return { chapter: Number(n), task, pass };
  };
  const problem = (row: string) => {
    const [symptom, fix] = parse(row, 2, title);
    return { symptom, fix };
  };
  const [id, n, why] = parse(link, 3, title);
  return {
    title,
    setup,
    checkpoints: [point(one), point(two)],
    task: challenge,
    steps: parse(doIt, 3, title),
    criteria: parse(success, 3, title),
    errors: [problem(first), problem(second)],
    transfer,
    related: { id: 'p' + id.padStart(2, '0'), chapter: Number(n), why },
  };
}

// Each chapter has two independently written bars, an accompaniment, a case,
// a study and its transfer, plus an A/B experiment. The listening key, animated
// note positions, tempos and answer times are computed from the actual score.
export function volume(
  id: number,
  header: string,
  chapters: string,
  exam: string,
  draw?: PlateMaker,
): Manuscript {
  const [series, question, goal, requires, tool, sample, ...bad] = header
    .trim()
    .split('\n')
    .map((x) => x.trim());
  if (bad.length || !sample || !question.includes('?')) throw Error('Шапка P' + id);
  const list = chapters
    .trim()
    .split(/\n\s*\n/)
    .map((block, i) => {
      const [heading, prose, method, chart, problem, reply, test, ...bad] = block
        .split('\n')
        .map((x) => x.trim());
      const where = 'P' + id + ' / ' + (i + 1) + ' · ' + heading;
      if (!test || bad.length) throw Error(where + ' · в главе нужно 7 строк: ' + block);
      const [title, source, answer, speed, profile, bass] = parse(heading, 6, where);
      const [contrast, firstChoice, nextChoice] = profile.split(':');
      if (profile !== contrast && !/^[a-zA-Z0-9]+:[0-2]:[0-2]$/.test(profile))
        throw Error('Проверить пробы ' + where);
      const [tempo, tune] = speed.split('@');
      const tuning = tune ? tune.split(',').map(Number) : standard;
      if (tuning.length !== 6 || tuning.some((n) => !Number.isInteger(n))) throw Error('Строй ' + where);
      const a = score(source, tempo, tuning),
        b = score(answer, tempo, tuning);
      if (a.ticks !== b.ticks || source === answer) throw Error('Два разных такта равной длины · ' + where);
      const fx = experiment(contrast);
      const [intro, detail] = parse(prose, 2, where);
      const [example, tryIt] = parse(method, 2, where);
      const [situation, ...rows] = chart.split(';');
      const [info, instruction, ask, resolution] = parse(problem, 4, where);
      const [study, context, move, pass, partner] = parse(reply, 5, where);
      const k = 37 * id + i * 53 + Math.floor(id / 7);
      const alpha = take(a, 'Основной такт');
      const beta = take(b, 'Ответ');
      const variant = firstChoice
        ? Number(firstChoice)
        : contrast === 'step'
          ? 0
          : contrast === 'short'
            ? k % 2
            : (k >> 2) % 2 === 0
              ? 2
              : 1;
      const choice = nextChoice
        ? Number(nextChoice)
        : contrast === 'step'
          ? 2
          : contrast === 'short'
            ? 1 - variant
            : variant === 1
              ? 2
              : 1;
      const legend = fx.title.toLowerCase();
      const audio = [alpha, fx.colour({ ...alpha, label: fx.title + ' · ' + fx.display[variant] }, variant)];
      const second = [beta, fx.colour({ ...beta, label: fx.title + ' · ' + fx.display[choice] }, choice)];
      const tuningText = tune ? 'Строй от шестой струны ' + tuning.map((n) => note(n)).join(' – ') + '. ' : '';
      const extra = 'В A02 — ' + legend + ' (' + fx.display[variant] + ').';
      const first = unit(
        title,
        tuningText + intro,
        detail,
        notation('Мотив · ' + quarterTempo(a.bpm), a),
        example,
        tryIt + ' ' + extra,
        q(test),
        id === 96
          ? compareReading(i + 1, title, a)
          : id === 95
            ? keyCheck(i + 1, title, a)
            : ear(title, a, b, k, series.toLowerCase()),
        audio,
      );
      const practical = page(
        'Разбор случая',
        situation,
        info,
        card(situation, rows.join(';'), draw?.(i + 1, a, b, bass, audio)),
        instruction,
        ask,
        resolution,
      );
      const response = page(
        'Второй такт',
        study,
        context,
        notation('Ответ · ' + quarterTempo(b.bpm), b),
        coach(a, b, k) + ' Во второй записи — ' + legend + ' (' + fx.display[choice] + ').',
        move,
        pass,
        second,
      );
      return section(
        first,
        practical,
        response,
        listening(title, a, b, contrast, k),
        id === 97
          ? rhythmLesson(i + 1, a, b, bass, study, partner)
          : ensemble(
              a,
              b,
              bass,
              study,
              partner,
              k,
              (id === 70 && i >= 17) || (id === 65 && i >= 16) || ((id === 66 || id === 68) && i >= 15),
              id === 66 && i >= 15,
            ),
      );
    });
  return { book: work('P' + id, series, question, goal, requires, tool, ...list), sample, exam: final(exam) };
}
