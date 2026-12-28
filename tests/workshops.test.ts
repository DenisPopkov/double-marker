import { it, expect } from 'vitest';
import { studies, studyFor } from '../server/workshops';
import { lessons } from '../src/data/lessons';
import { note, pitch } from '../src/academy/model';

it('Каждому уроку соответствуют два разных разбора, таблица, действия и самостоятельный вопрос', () => {
  expect(studies.map((s) => s.id).sort()).toEqual(lessons.map((l) => l.id).sort());
  const text = new Set<string>();
  for (const { id } of lessons) {
    const s = studyFor(id);
    expect(s.cases).toHaveLength(2);
    expect(s.table).toHaveLength(4);
    expect(s.actions).toHaveLength(3);
    expect(new Set(s.options).size).toBe(3);
    expect(s.options[s.key], id).toBeTruthy();
    // A letter in the option and a letter in the prompt may refer to different things.
    for (const option of s.options) expect(option, id).not.toMatch(/^(?:С )?[АБВ](?: и [АБВ])?$/);
    for (const phrase of [
      s.title,
      s.project,
      s.ask,
      s.why,
      s.follow,
      ...s.actions,
      ...s.cases.map(([, p]) => p),
    ]) {
      expect(text.has(phrase), id + ' ' + phrase).toBe(false);
      text.add(phrase);
    }
    expect(JSON.stringify(s)).not.toMatch(/[|\uFFFD]|(  )/);
  }
  expect(text.size).toBe(1000);
});
it('Напечатанные адреса струн и ладов дают указанную высоту и регистр', () => {
  const examples = new Set<string>();
  for (const s of studies) {
    for (const [pair, str, fret, value] of JSON.stringify(s).matchAll(/([1-6])\/(\d{1,2}) = ([A-G][♯♭]?\d)/g)) {
      examples.add(pair);
      expect(note(pitch(Number(str), Number(fret)), value.includes('♭')), s.id + ' ' + pair).toBe(value);
    }
  }
  expect(examples.size).toBeGreaterThan(20);
});

it('Высоту определяет число циклов в секунду, а равную линейную плотность дают два разных отрезка', () => {
  const wave = studyFor('sound-03');
  const rates = wave.options.map((option) => {
    const m = option.match(/^Участок ([АБВ]), (\d+) цикла за (\d+,\d+) с$/);
    if (!m) throw Error(option);
    expect(wave.setup.replace('насчитали ', '').replaceAll('— ', '').replace(' цикла', '')).toContain(
      m[1] + ' ' + m[2] + ' за ' + m[3] + ' с',
    );
    const hz = Number(m[2]) / Number(m[3].replace(',', '.'));
    expect(wave.why).toContain('= ' + hz + ' Гц');
    return hz;
  });
  expect(rates.toSorted((a, b) => a - b)).toEqual([110, 110, 220]);
  expect(rates[wave.key]).toBe(Math.max(...rates));
  const samples = studyFor('sound-07');
  const linearDensity = [6 / 2, 6 / 1, 1.5 / 0.5];
  const matches = samples.options.map((option) => {
    const [a, b] = option
      .slice('Образцы '.length)
      .split(' и ')
      .map((letter) => 'АБВ'.indexOf(letter));
    return a >= 0 && b >= 0 && a !== b && linearDensity[a] === linearDensity[b];
  });
  expect(matches).toEqual(samples.options.map((_, i) => i === samples.key));
});

it('Для тихой игры предлагается выход на наушники и подходящее усиление', () => {
  const field = studyFor('guitars-10');
  expect(field.options[field.key]).toBe('Выход PHONES комбика А');
  expect(field.why).toContain('усилитель для наушников');
  expect(JSON.stringify(studies)).not.toMatch(/₽|рубл(?:я|ей|ь)/i);
});

it('Проверка расчётов из задач о кабеле, усилителях, эффектах и записи', () => {
  const examples: [string, number][] = [
    ['cables-09', 4 * 85 + 6 * 100],
    ['amps-10', Math.round(8 * 10 ** ((93 - 99) / 10))],
    ['pedals-04', -8 - -20 - (-10 - -16)],
    ['pedals-06', ((60_000 / 80) * 3) / 4],
    ['pedals-07', 800 - 600],
    ['pedals-09', 8 - 2],
    ['processors-06', -7 + 8 - 5],
    ['processors-08', Math.round(((256 - 128) / 48) * 100) / 100],
  ];
  for (const [id, n] of examples) {
    const field = studyFor(id);
    const numeric = field.options.map((v) =>
      Number(
        v
          .replaceAll(/\s/g, '')
          .replace('−', '-')
          .replace(',', '.')
          .match(/[-+]?\d+(?:\.\d+)?/)?.[0],
      ),
    );
    expect(numeric[field.key], id).toBe(n);
    expect(
      numeric.filter((answer) => answer === n),
      id,
    ).toHaveLength(1);
  }
});
