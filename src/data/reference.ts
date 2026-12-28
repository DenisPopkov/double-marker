import type { ToolEntry } from './tools';

// Only editorially reviewed pages. The five original tools and the diagnostic
// already have their own entries in tools.ts, including /tools/chord-finder/.
export const referencePages: ToolEntry[] = [
  {
    href: '/theory/',
    title: 'Справочник гитариста',
    description:
      'Аккорды, гаммы, ноты и ритм в одном справочнике. Подберите схему для гитары, проверьте звучание и закрепите навык в коротком упражнении.',
    keywords: [
      'теория музыки для гитаристов',
      'музыкальная теория',
      'справочник',
      'гитарная теория для начинающих',
      'guitar music theory',
    ],
  },
  {
    href: '/chords/am/',
    title: 'Аккорд Am на гитаре',
    description:
      'Как поставить ля минор тремя способами, сравнить звуки A, C и E и проверить, почему открытая первая струна иногда молчит.',
    keywords: [
      'ам',
      'ля минор',
      'аппликатура Am как поставить',
      'ля минор без баррэ',
      'A minor guitar chord',
      'am guitar fingering',
    ],
  },
  {
    href: '/chords/am7/',
    title: 'Аккорд Am7 на гитаре',
    description:
      'Найдите септиму G в трёх аппликатурах Am7. Послушайте, что меняется между ля минором и малым минорным септаккордом.',
    keywords: [
      'ам7',
      'ля минор 7',
      'Am и Am7 разница',
      'аппликатура ля минорный септаккорд',
      'A minor 7 guitar chord',
      'Am7 vs Am',
    ],
  },
  {
    href: '/chords/fmaj7/',
    title: 'Аккорд Fmaj7 на гитаре',
    description:
      'Поставьте Fmaj7 без баррэ, найдите большую септиму и сравните форму с закрытой аппликатурой. Разберите различия между F, Fmaj7 и F7.',
    keywords: [
      'фамаж7',
      'фа мажор 7',
      'Fmaj7 без баррэ',
      'фа мейджор 7',
      'F major 7 guitar chord',
      'fmaj7 easy fingering',
    ],
  },
  {
    href: '/chords/cadd9/',
    title: 'Аккорд Cadd9 на гитаре',
    description:
      'Три формы Cadd9 с добавленной нотой ре. Посмотрите, где находятся терция и нона, и проверьте отличие от C9 и Csus2 на слух.',
    keywords: [
      'Сadd9',
      'до мажор с ноной',
      'cadd9 как зажать',
      'Cadd9 аппликатура',
      'C add 9 guitar chord',
      'Cadd9 vs C9',
    ],
  },
  {
    href: '/scales/a-minor/',
    title: 'Гамма ля минор на гитаре',
    description:
      'Найдите натуральный ля минор в открытой и пятой позициях, сравните гармонический и мелодический виды и проверьте шестую и седьмую ступени.',
    keywords: [
      'ля минор гамма по позициям',
      'гаммы на грифе',
      'a minor scale guitar',
      'natural minor scale positions',
      'гармонический минор',
    ],
  },
  {
    href: '/scales/c-major/',
    title: 'Гамма до мажор на гитаре',
    description:
      'Ноты и ступени до мажора в двух позициях. Найдите два полутоновых шага, послушайте отдельные звуки и соберите трезвучия по ступеням.',
    keywords: [
      'до мажор на грифе',
      'мажорная гамма до',
      'до мажор аккорды тональности',
      'C major scale guitar',
      'C major scale open position',
    ],
  },
  {
    href: '/notes/guitar-fretboard/',
    title: 'Ноты на грифе гитары',
    description:
      'Карта шести струн от открытой до 22-го лада. Найдите одну ноту в нескольких октавах, сравните унисоны и сохраните ссылку на выбранную позицию.',
    keywords: [
      'расположение нот на грифе',
      'где ноты на гитаре',
      'схема грифа',
      'таблица нот',
      'ноты по струнам',
      'guitar fretboard notes chart',
      'fretboard trainer',
    ],
  },
  {
    href: '/tools/metronome/',
    title: 'Метроном онлайн для гитары',
    description:
      'Задайте темп касаниями или в BPM, настройте акценты и деление доли. Тренируйтесь с визуальным пульсом и щелчками или без звука.',
    keywords: [
      'метроном 60 ударов в минуту',
      'метроном с акцентами',
      'темп постучать',
      'tap tempo',
      'online metronome with subdivisions',
      'BPM',
    ],
  },
  {
    href: '/tools/capo-calculator/',
    title: 'Калькулятор каподастра',
    description:
      'Рассчитайте звучащий аккорд, подберите удобную форму или найдите лад каподастра. Посмотрите, как меняется высота каждой струны.',
    keywords: [
      'каподастр таблица аккордов',
      'транспонирование аккордов',
      'на какой лад поставить каподастр',
      'capo calculator',
      'transpose guitar chords with capo',
    ],
  },
  {
    href: '/tools/circle-of-fifths/',
    title: 'Квинтовый круг тональностей',
    description:
      'Выберите тональность на круге, найдите параллельный минор или мажор, знаки при ключе и семь трезвучий для гитары.',
    keywords: [
      'кварто-квинтовый круг онлайн',
      'тональности аккорды',
      'параллельные тональности',
      'знаки при ключе',
      'interactive circle of fifths',
      'relative minor key',
    ],
  },
  {
    href: '/theory/intervals/',
    title: 'Интервалы на гитаре',
    description:
      'Таблица интервалов от унисона до октавы. Сравните названия, число полутонов и положения на соседних струнах в стандартном строе.',
    keywords: [
      'интервалы в музыке таблица',
      'сколько полутонов в квинте',
      'терция на гитаре',
      'тритон',
      'guitar interval chart',
      'intervals on adjacent strings',
    ],
  },
  {
    href: '/theory/note-duration/',
    title: 'Длительности нот и пауз',
    description:
      'Сопоставьте музыкальные знаки, доли такта и секунды. Разберите четверти, восьмые, паузы, точку и триоль на примерах для гитары.',
    keywords: [
      'таблица длительностей нот',
      'сколько длится четверть',
      'нотные знаки',
      'счёт и табы',
      'note duration chart',
      'dotted notes and rests',
      'triplet timing',
    ],
  },
  {
    href: '/challenges/',
    title: 'Музыкальные челленджи для гитаристов',
    description:
      'Пройдите тест на знание нот, угадайте аккорд по струнам или найдите интервал. Сравните свои попытки и сохраните карточку результата.',
    keywords: [
      'тест насколько хорошо ты знаешь гитару',
      'угадай аккорд',
      'тренировка грифа',
      'музыкальные челленджи',
      'упражнение другу',
      'гитарная викторина',
      'guitar fretboard quiz',
      'guess the chord',
    ],
  },
];

export function referencePage(href: string) {
  const page = referencePages.find((entry) => entry.href === href);
  if (!page) throw Error('Нет страницы в справочнике ' + href);
  return page;
}
