import { formula } from './theory';
import { noteAt, STRINGS, MAX_FRET } from './guitar';

const major = '1 2 3 4 5 6 7';
const minor = '1 2 b3 4 5 b6 b7';
export const scales = [
  {
    id: 'major',
    title: 'Мажорная',
    degrees: major,
    note: 'Полутоны между III и IV, VII и I ступенями. Это же строение у ионийского лада.',
  },
  {
    id: 'minor',
    title: 'Натуральный минор',
    degrees: minor,
    note: 'По сравнению с мажором понижены III, VI и VII ступени. Так же устроен эолийский лад.',
  },
  {
    id: 'harmonic',
    title: 'Гармонический минор',
    degrees: '1 2 b3 4 5 b6 7',
    note: 'Седьмая ступень поднята. Между шестой и седьмой получилась увеличенная секунда в три полутона.',
  },
  {
    id: 'melodic',
    title: 'Мелодический минор',
    degrees: '1 2 b3 4 5 6 7',
    note: 'В классическом варианте вверх повышают VI и VII ступени натурального минора, вниз возвращают исходные. В джазе восходящую форму часто используют в обоих направлениях.',
  },
  {
    id: 'pentatonic-major',
    title: 'Мажорная пентатоника',
    degrees: '1 2 3 5 6',
    note: 'В мажорной гамме пропущены четвёртая и седьмая ступени. Между соседними звуками не осталось полутонов.',
  },
  {
    id: 'pentatonic-minor',
    title: 'Минорная пентатоника',
    degrees: '1 b3 4 5 b7',
    note: 'Пять ступеней натурального минора. Попробуйте закончить короткую фразу на первой ступени.',
  },
  {
    id: 'blues',
    title: 'Блюзовая',
    degrees: '1 b3 4 b5 5 b7',
    note: 'Минорная пентатоника с добавленной пониженной пятой ступенью. Сравните три соседних звука от кварты до квинты.',
  },
  {
    id: 'ionian',
    title: 'Ионийский лад',
    degrees: major,
    note: 'Совпадает с натуральным мажором. До верхней тоники от седьмой ступени всего полтона.',
  },
  {
    id: 'dorian',
    title: 'Дорийский лад',
    degrees: '1 2 b3 4 5 6 b7',
    note: 'Сравните с натуральным минором. Шестая ступень здесь на полтона выше.',
  },
  {
    id: 'phrygian',
    title: 'Фригийский лад',
    degrees: '1 b2 b3 4 5 b6 b7',
    note: 'Между первой и второй ступенями всего полтона. Послушайте этот шаг на одной струне.',
  },
  {
    id: 'lydian',
    title: 'Лидийский лад',
    degrees: '1 2 3 #4 5 6 7',
    note: 'Четвёртая ступень поднята относительно мажора. От тоники до неё шесть полутонов.',
  },
  {
    id: 'mixolydian',
    title: 'Миксолидийский лад',
    degrees: '1 2 3 4 5 6 b7',
    note: 'Мажорная терция сочетается с малой септимой. От седьмой ступени до верхней тоники целый тон.',
  },
  {
    id: 'aeolian',
    title: 'Эолийский лад',
    degrees: minor,
    note: 'Ступени совпадают с натуральным минором. Сравните шестую ступень с дорийским ладом.',
  },
  {
    id: 'locrian',
    title: 'Локрийский лад',
    degrees: '1 b2 b3 4 b5 b6 b7',
    note: 'Трезвучие на первой ступени уменьшённое. Между первой и пятой ступенями шесть полутонов.',
  },
] as const;

export function scaleTones(root: string, id: string, down = false) {
  const scale = scales.find((s) => s.id === id);
  if (!scale) throw new RangeError('Неизвестная гамма');
  const tones = formula(root, down && id === 'melodic' ? minor : scale.degrees);
  return down ? [tones[0], ...tones.slice(1).reverse()] : tones;
}

export function scalePosition(root: string, id: string, first: number, last: number, down = false) {
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 0 || last > MAX_FRET || last < first)
    throw new RangeError('Проверьте диапазон ладов');
  const tones = scaleTones(root, id, down);
  return STRINGS.flatMap((string) =>
    Array.from({ length: last - first + 1 }, (_, i) => noteAt(string, first + i)),
  ).flatMap((p) => {
    const tone = tones.find((t) => t.pc === p.pitchClass);
    return tone ? [{ p, tone }] : [];
  });
}
