import {
  note,
  pitch,
  standard,
  type Clip,
  type Point,
  type Tone,
  type Variation,
} from '../../src/academy/model';
import { clip, type Unit } from './kit';
import { countText } from '../../src/data/topics';
const semitones = (n: number) => countText(n, 'полутон', 'полутона', 'полутонов');

// Every combination has an actual recording. Controls are ordered from the
// outer to the inner loop, so that one change modifies only the chosen voice.
type Option = { recording: Clip; result: Variation['outcomes'][number] };
const option = (recording: Clip, result: Option['result']): Option => ({ recording, result });
function drill(u: Unit, title: string, task: string, controls: Variation['controls'], paths: Option[]) {
  if (controls.reduce((n, c) => n * c.values.length, 1) !== paths.length)
    throw Error('Проверьте число вариантов ' + title);
  const variation: Variation = { title, task, controls, outcomes: paths.map((p) => p.result) };
  return { figure: u.figure, variation, audio: paths.map((p) => p.recording) };
}
function cadence(u: Unit) {
  const names = ['C', 'Am'];
  const rows = u.audio.flatMap((harmony, i) =>
    u.audio.map((melody, j) => {
      const last = melody.second!.at(-1)![0][0];
      const change =
        i === j
          ? 'Мелодия остановилась на основном тоне заключительного трезвучия.'
          : i === 0
            ? 'A добавляет к C шестую ступень. Попробуйте спеть её на месте верхней C и сравните устойчивость.'
            : 'C — малая терция Am. Опора баса осталась ля, хотя мелодия пришла в до.';
      return option(clip(names[i] + ' · ' + note(last), harmony.events, harmony.bpm, melody.second), {
        text: 'Бас и гармония ведут к ' + names[i] + '. После B3 звучит ' + note(last) + '. ' + change,
      });
    }),
  );
  return drill(
    u,
    'Куда пришла мелодия?',
    'Зафиксируйте последний аккорд. Поменяйте только последнюю ноту мелодии. Затем оставьте эту ноту и смените бас вместе с аккордом. В каком случае остановка убедительнее?',
    [
      { name: 'Последний аккорд', values: names },
      { name: 'Нота после B3', values: u.audio.map((a) => note(a.second!.at(-1)![0][0])) },
    ],
    rows,
  );
}
function arrange(u: Unit) {
  const eight = u.audio[0],
    chorus = u.audio[1],
    upper = chorus.second!;
  const verse = eight.events.slice(0, eight.events.length - chorus.events.length);
  const paths = [verse, chorus.events].flatMap((pattern, dense) =>
    [false, true].flatMap((invert) =>
      [false, true].map((top) => {
        let pos = 0;
        const changed = pattern.map(([tones, len, strength]): Tone => {
          const change = invert && pos % 8 >= 4 && tones.length > 1;
          pos += len;
          return [change ? [...tones.slice(1), tones[1] + 12] : tones, len, strength];
        });
        const text =
          (dense ? 'В припеве 32 атаки вместо 12.' : 'В припеве те же 12 атак и те же паузы.') +
          (invert
            ? ' На третьей доле каждого такта припева нижний звук переходит на квинту. Вместо A2, F2, C3, G2 вы слышите E3, C3, G3, D3. Состав созвучий сохранился.'
            : ' На третьей доле внизу остаётся основной тон.') +
          (top ? ' Вторая гитара расширила регистр и добавила терции над F и G.' : ' Верхнего голоса нет.');
        return option(
          clip(
            'Куплет и ваш припев',
            [...verse, ...changed],
            eight.bpm,
            top ? [[[], 32], ...upper] : undefined,
          ),
          { text },
        );
      }),
    ),
  );
  return drill(
    u,
    'Пересоберите припев',
    'В тактах 1–4 звучит исходный куплет. Изменения слышны с пятого такта. Начните с одной переменной и найдите самый заметный контраст. При смене баса на третьей доле вместо основного тона звучит квинта. Её удваивает верхний голос аккорда.',
    [
      { name: 'Ритм первой гитары', values: ['Как в куплете', 'Восьмые'] },
      { name: 'Бас на долях 3 и 4', values: ['Основной тон', 'Квинта'] },
      { name: 'Верхняя партия', values: ['Без неё', 'Добавить'] },
    ],
    paths,
  );
}
function reply(u: Unit) {
  const line = u.audio[0];
  const voice = line.events.slice(0, 2);
  const original = line.second!.slice(1, -1);
  const targets = [67, 69, 72];
  const paths = [3, 4, 5].flatMap((start) =>
    targets.map((goal) => {
      const notes: Tone[] = [[[], start], ...original, [[goal], 2], [[], 6 - start]];
      const backing: Tone[] = [
        [[48, 55, voice[0][0][0]], voice[0][1]],
        voice[1],
        [[], 4],
        [[41, 53, 60, 65], 4],
      ];
      const timing =
        start === 3
          ? 'Начало ответа перекрыло последний слог. Цель пришла за восьмую до смены аккорда.'
          : start === 5
            ? 'После голоса осталась лишняя восьмая. Цель опоздала на половину доли.'
            : 'Вход на третьей доле. Конец точно на новом аккорде.';
      const ending =
        goal === 69
          ? 'A4 — терция F. Последний шаг от G4 идёт на ступень вверх.'
          : goal === 67
            ? 'G4 не входит в трезвучие F. Она создаёт напряжение девятой ступени.'
            : 'C5 — квинта F. В аккорд попали, но вместо одного шага получился скачок от G4.';
      return option(clip('Ответ ' + note(goal), backing, line.bpm, notes), {
        text: timing + ' ' + ending,
        right: start === 4 && goal === 69,
        answer: 'Вступите на «три» и сыграйте E4 – F4 – G4 – A4. На первой струне это лады 0, 1, 3 и 5.',
      });
    }),
  );
  return drill(
    u,
    'Вставьте ответ в паузу',
    'Голос занимает две доли. Выберите вход и последнюю ноту ответа. Попадите в первую долю F, закончив восходящую линию шагом от G4 на терцию аккорда.',
    [
      { name: 'Момент входа', values: ['Два-и', 'Три', 'Три-и'] },
      { name: 'Целевая нота', values: targets.map((n) => note(n)) },
    ],
    paths,
  );
}
function harmonize(u: Unit, sixths: boolean) {
  const clip0 = u.audio[0],
    pairs = clip0.events.map(([ns]) => ns);
  const tops = pairs.map((pair) => pair[1]),
    bottoms = [1, 3, 0, 2].map((i) => pairs[i][0]);
  const strings = sixths
    ? [
        [3, 1],
        [4, 2],
      ]
    : [
        [2, 1],
        [3, 2],
      ];
  const steps = sixths ? 'сексту' : 'терцию';
  const paths = pairs.flatMap(([base, top]) =>
    bottoms.map((lower) => {
      const right = base === lower;
      const cells = strings.flatMap(([s1, s2]): Point[] => [
        [s1, base - pitch(s1, 0)],
        [s2, top - pitch(s2, 0)],
      ]);
      const explain = strings
        .map(
          ([s1, s2], i) =>
            (i ? 'Квадраты' : 'Кружки') +
            ' — струны ' +
            s1 +
            ' и ' +
            s2 +
            ', лады ' +
            cells[i * 2][1] +
            ' и ' +
            cells[i * 2 + 1][1] +
            '.',
        )
        .join(' ');
      const sound = clip(
        'Пара',
        [
          [[top], 2],
          [[lower], 2],
          [[lower, top], 4],
        ],
        68,
      );
      return option(sound, {
        right,
        text: right
          ? 'Между ' + note(base) + ' и ' + note(top) + ' — ' + semitones(top - base) + '. ' + explain
          : lower >= top
            ? 'Второй голос должен быть ниже верхнего. Начинайте отсчёт со звука ' +
              note(top) +
              ' и двигайтесь вниз.'
            : 'Сейчас между голосами ' +
              semitones(top - lower) +
              '. Отсчитайте ' +
              steps +
              ' вниз по буквам от ' +
              note(top) +
              ', включая оба конца.',
        answer: 'Внизу ' + note(base) + '. ' + explain,
        diagram: {
          kind: 'map',
          name: note(base) + ' и ' + note(top) + ' · две аппликатуры',
          points: cells,
          max: Math.max(5, ...cells.map((p) => p[1])),
          tuning: standard,
          paired: true,
        },
      });
    }),
  );
  return drill(
    u,
    'Соберите ' + steps,
    'Выберите верхний звук и нижний голос из до мажора. Прозвучат верх, низ и обе ноты вместе. При проверке сравните две позиции одной пары.',
    [
      { name: 'Верх', values: tops.map((n) => note(n)) },
      { name: 'Низ', values: bottoms.map((n) => note(n)) },
    ],
    paths,
  );
}
export function variationFor(id: string, n: number, u: Unit) {
  if (id === 'p15' && n === 3) return cadence(u);
  if (id === 'p19' && n === 4) return arrange(u);
  if (id === 'p23' && n === 1) return reply(u);
  if (id === 'p23' && (n === 2 || n === 3)) return harmonize(u, n === 3);
}
