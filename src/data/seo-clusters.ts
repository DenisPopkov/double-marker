/**
 * Sample queries based on public Russian and English search results. These
 * describe intent. They are neither search-volume exports nor rankings.
 */
export type SeoCluster = {
  topic: string;
  ru: string[];
  en: string[];
  href: string;
  intent: string;
  action: string;
  sources: string[];
};
const theory = 'https://www.musictheory.net/lessons/';
const fender = 'https://www.fender.com/articles/';
const scales =
  'https://human.libretexts.org/Bookshelves/Music/Music_Theory/Open_Music_Theory_2e_%28Gotham_et_al.%29/01%3A_Fundamentals/';
export const seoClusters: SeoCluster[] = [
  {
    topic: 'Ноты на гитаре',
    ru: [
      'ноты на грифе гитары',
      'расположение нот по струнам',
      'где находится ля на гитаре',
      'тренажёр нот на грифе',
      'ноты на 12 ладу',
    ],
    en: [
      'guitar fretboard notes chart',
      'notes on guitar strings',
      'where is A on guitar',
      'fretboard note trainer',
      'guitar octave shapes',
    ],
    href: '/notes/guitar-fretboard/',
    intent: 'Увидеть конкретную ноту и сравнить одинаковую высоту на других струнах.',
    action: 'Выбрать ля в одной октаве, затем перейти в тест нот.',
    sources: ['https://zvonche.online/exercises/fretboard-notes', 'https://www.musictheory.net/exercises'],
  },
  {
    topic: 'Аккорды',
    ru: [
      'аккорд Am на гитаре',
      'чем Am отличается от Am7',
      'аккорд Cadd9',
      'что означает Fmaj7',
      'определить аккорд по ладам',
    ],
    en: [
      'A minor guitar chord',
      'Am vs Am7',
      'how to play Cadd9',
      'F major 7 guitar chord',
      'reverse chord finder guitar',
    ],
    href: '/chords/am/',
    intent: 'Узнать название аккорда, его состав и слышимую разницу с соседним вариантом.',
    action: 'Прослушать Am и Am7, проверить собственную форму в определителе.',
    sources: [
      'https://pesni.ru/akkord/am7',
      fender + 'chords/learn-to-play-cadd9-guitar-chord',
      'https://chordsequence.com/chord-lookup/',
    ],
  },
  {
    topic: 'Аппликатуры',
    ru: [
      'Fmaj7 без баррэ',
      'как поставить пальцы Am',
      'аппликатуры Am7',
      'Cadd9 по струнам',
      'один аккорд в разных позициях',
    ],
    en: [
      'Fmaj7 easy fingering',
      'Am guitar finger placement',
      'Am7 chord shapes',
      'Cadd9 fingering',
      'guitar chord positions',
    ],
    href: '/chords/fmaj7/',
    intent: 'Найти удобный хват и понять, какие струны оставить открытыми.',
    action: 'Переключить форму Fmaj7 и проверить первую струну отдельно.',
    sources: [
      'https://guitar.samesound.ru/ru/reference/chords/guitar/f/f-maj7',
      fender + 'chords/learn-how-to-play-fmaj7-guitar-chord',
    ],
  },
  {
    topic: 'Интервалы',
    ru: [
      'таблица интервалов на гитаре',
      'сколько полутонов в квинте',
      'малая и большая терция',
      'как взять октаву на гитаре',
      'тритон кварта или квинта',
    ],
    en: [
      'guitar intervals chart',
      'perfect fifth semitones',
      'major vs minor third guitar',
      'octave on guitar',
      'augmented fourth vs diminished fifth',
    ],
    href: '/theory/intervals/',
    intent: 'Связать название интервала со ступенями, расстоянием и формой на грифе.',
    action: 'Сравнить терции и перенести выбранную пару на другие струны.',
    sources: [theory + '30', 'https://www.musictheory.net/exercises'],
  },
  {
    topic: 'Гаммы',
    ru: [
      'гамма ля минор на гитаре',
      'до мажор аппликатура гаммы',
      'натуральный и гармонический минор',
      'ля минор пятая позиция',
      'гамма своими руками',
    ],
    en: [
      'A minor scale guitar',
      'C major scale open position',
      'natural vs harmonic minor',
      'A minor fifth position',
      'custom guitar scale finder',
    ],
    href: '/scales/a-minor/',
    intent: 'Найти гамму в доступной позиции и увидеть, какие ступени меняются.',
    action: 'Сравнить натуральный и гармонический минор, открыть свой набор в атласе.',
    sources: [
      'https://guitargeek.ru/home/item/175-gamma-lya-minor-na-grife-gitary-po-poziciyam.html',
      fender + 'scales/c-major-guitar-scale',
      scales + '1.13%3A_Minor_Scales_Scale_Degrees_and_Key_Signatures',
    ],
  },
  {
    topic: 'Тональности',
    ru: [
      'аккорды тональности до мажор',
      'параллельный минор до мажора',
      'знаки при ключе соль мажор',
      'как найти тонику',
      'трезвучия на ступенях',
    ],
    en: [
      'chords in C major',
      'relative minor of C major',
      'G major key signature',
      'find the tonic',
      'diatonic triads in a key',
    ],
    href: '/scales/c-major/',
    intent: 'Собрать аккорды из одной гаммы и проверить родственную тональность.',
    action: 'Выбрать ступень, сверить трезвучие и открыть соседний ключ на круге.',
    sources: [
      'https://metronotuner.com/ru/scales/guitar/c-major/',
      theory + '24',
      scales + '1.12%3A_Major_Scales_Scale_Degrees_and_Key_Signatures',
    ],
  },
  {
    topic: 'Ритм',
    ru: [
      'длительности нот таблица',
      'четверть при 60 bpm',
      'сколько длится восьмая с точкой',
      'как считать триоли',
      'пауза на такт',
    ],
    en: [
      'note duration chart',
      'quarter note at 60 bpm',
      'dotted eighth note value',
      'how to count triplets',
      'whole measure rest',
    ],
    href: '/theory/note-duration/',
    intent: 'Пересчитать длительность из нотного знака в доли и секунды.',
    action: 'Поменять темп и послушать выбранный знак в составе такта.',
    sources: [theory + '11', 'https://terrytrilla.com/ru/notation/read-guitar'],
  },
  {
    topic: 'Табулатуры',
    ru: [
      'как читать табы для гитары',
      'что значит ноль в табулатуре',
      'длительности в табах',
      'первая струна в табах',
      'цифры друг над другом в табулатуре',
    ],
    en: [
      'how to read guitar tabs',
      'what does 0 mean in tabs',
      'rhythm in guitar tab',
      'top line guitar tabs',
      'stacked numbers guitar tab',
    ],
    href: '/guides/kak-chitat-taby/',
    intent: 'Разделить указание лада и время начала звука.',
    action: 'Сопоставить цифры, нотный стан и общую шкалу в тренажёре.',
    sources: ['https://zvonche.online/tools/tab/help', fender + 'techniques/how-to-read-tabs'],
  },
  {
    topic: 'Музыкальная теория',
    ru: [
      'теория музыки для гитаристов',
      'с чего начать теорию гитары',
      'как построить аккорд',
      'проверка знаний по музыке',
      'угадай аккорд на гитаре',
    ],
    en: [
      'music theory for guitarists',
      'beginner guitar theory',
      'how to build guitar chords',
      'music theory quiz',
      'guess the guitar chord',
    ],
    href: '/theory/',
    intent: 'Найти подходящий уровень и выбрать следующую короткую задачу.',
    action: 'Открыть справочный раздел или пройти диагностику по восьми темам.',
    sources: ['https://www.musictheory.net/exercises', fender + 'chords/can-you-name-these-chords'],
  },
  {
    topic: 'Метроном',
    ru: [
      'метроном онлайн для гитары',
      'метроном 60 ударов в минуту',
      'метроном с акцентами',
      'определить темп по нажатиям',
      'метроном 6/8',
    ],
    en: [
      'online guitar metronome',
      '60 bpm metronome',
      'metronome with subdivisions',
      'tap tempo online',
      '6/8 metronome',
    ],
    href: '/tools/metronome/',
    intent: 'Сразу начать занятие с нужной скоростью, размером и акцентами.',
    action: 'Настучать темп, включить щелчки и сохранить настройки.',
    sources: [
      'https://gtr.institute/ru/tools/metronome',
      'https://www.mediaguitare.com/en/tools/metronome/',
      'https://guitarscribe.ai/metronome/',
    ],
  },
  {
    topic: 'Квинтовый круг',
    ru: [
      'квинтовый круг онлайн',
      'кварто-квинтовый круг для гитары',
      'порядок диезов и бемолей',
      'соседние тональности',
      'как пользоваться квинтовым кругом',
    ],
    en: [
      'interactive circle of fifths',
      'circle of fifths guitar',
      'order of sharps and flats',
      'closely related keys',
      'how to use the circle of fifths',
    ],
    href: '/tools/circle-of-fifths/',
    intent: 'Выбрать ключ и увидеть его соседей, знаки и набор аккордов.',
    action: 'Сделать один шаг по кругу и найти изменившийся знак.',
    sources: [
      'https://zvukolab.ru/kvintovyy-krug/',
      'https://human.libretexts.org/Bookshelves/Music/Music_Theory/Fundamentals_Function_and_Form_%28Mount%29/01%3A_Fundamentals/1.10%3A_The_Circle_of_Fifths',
    ],
  },
  {
    topic: 'Каподастр',
    ru: [
      'калькулятор каподастра',
      'на какой лад поставить каподастр',
      'аккорды с каподастром таблица',
      'форма G каподастр на втором ладу',
      'транспонирование гитара',
    ],
    en: [
      'capo calculator',
      'what fret to put capo on',
      'guitar capo chord chart',
      'G shape capo 2',
      'transpose guitar chords with capo',
    ],
    href: '/tools/capo-calculator/',
    intent: 'Пересчитать форму в звучащий аккорд или найти нужный лад для удобной формы.',
    action: 'Сверить слышимый аккорд, исходную форму и лад зажима.',
    sources: ['https://workmusic.ru/capo-calculator.html', 'https://metronotuner.com/ru/harmony/capo/'],
  },
];
