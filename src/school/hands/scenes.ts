import { handVideos } from '../hand-photos';

export const license = 'https://www.pexels.com/license/';
export type Shot = {
  id: string;
  title: string;
  label: string;
  description: string;
  src: string;
  poster: string;
  credit: string;
  source: string;
  frames: number;
  cues: { frame: number; text: string }[];
};
export const shots: Shot[] = [
  {
    id: 'travel',
    title: 'Вдоль грифа',
    label: 'Дальний переход',
    description:
      'В начале пальцы стоят у корпуса. Кисть проходит вдоль струн к головке, в кадре появляется светлый верхний порожек.',
    frames: 206,
    cues: [
      {
        frame: 12,
        text: 'Посмотрите, как тесно стоят пальцы у корпуса.',
      },
      {
        frame: 81,
        text: 'Найдите сдвиг всей кисти. К какому краю грифа она идёт?',
      },
      {
        frame: 182,
        text: 'Виден порожек. Сравните расстояние между соседними ладами.',
      },
    ],
    src: '/assets/angles/travel.mp4',
    poster: '/assets/angles/travel.jpg',
    source: 'https://www.pexels.com/video/a-man-playing-the-guitar-7722301/',
    credit: 'Alena Darmel',
  },
  {
    id: 'backstage',
    title: 'Обе руки',
    label: 'За кулисами',
    description:
      'Гриф поднят. Рука идёт от головки к корпусу и обратно. Всё это время другая кисть остаётся над струнами.',
    frames: 146,
    cues: [
      {
        frame: 15,
        text: 'Найдите кисть возле головки и локоть под грифом.',
      },
      {
        frame: 55,
        text: 'Кисть приблизилась к корпусу. Сравните положение локтя.',
      },
      {
        frame: 112,
        text: 'Кисть вернулась к первым ладам. Посмотрите на вторую руку.',
      },
    ],
    src: '/assets/angles/backstage.mp4',
    poster: '/assets/angles/backstage.jpg',
    source: 'https://www.pexels.com/video/musician-playing-guitar-7722891/',
    credit: 'Alena Darmel',
  },
  {
    id: 'barre',
    title: 'У лада',
    label: 'Палец поперёк струн',
    description:
      'Указательный лежит поперёк струн. Затем он сгибается при смене позиции, а у головки снова меняет угол.',
    frames: 198,
    cues: [
      {
        frame: 5,
        text: 'Найдите длинную линию указательного пальца у лада.',
      },
      {
        frame: 74,
        text: 'Палец согнут. На какой высоте остались соседние пальцы?',
      },
      {
        frame: 181,
        text: 'У порожка пальцы расходятся. Посмотрите на угол их кончиков.',
      },
    ],
    src: '/assets/angles/barre.mp4',
    poster: '/assets/angles/barre.jpg',
    source: 'https://www.pexels.com/video/close-up-video-of-a-person-playing-guitar-7722347/',
    credit: 'Alena Darmel',
  },
  {
    id: 'pluck',
    title: 'У подставки',
    label: 'Большой палец',
    description:
      'Вдоль струн видны большой палец у басовых струн и согнутые пальцы под ним. Кисть смещается к тонким струнам.',
    frames: 116,
    cues: [
      {
        frame: 10,
        text: 'Сравните вылет большого пальца с положением указательного.',
      },
      {
        frame: 60,
        text: 'Заметьте просвет между большим пальцем и согнутыми пальцами.',
      },
      {
        frame: 95,
        text: 'Посмотрите, как далеко кисть прошла поперёк струн.',
      },
    ],
    src: '/assets/angles/pluck.mp4',
    poster: '/assets/angles/pluck.jpg',
    source: 'https://www.pexels.com/video/a-man-playing-the-guitar-7722301/',
    credit: 'Alena Darmel',
  },
  {
    id: 'bridge',
    title: 'Со стороны грифа',
    label: 'Опора предплечья',
    description:
      'Предплечье касается края корпуса, пальцы двигаются у подставки. В кадр входит кисть, которая удерживает аккорд.',
    frames: 83,
    cues: [
      {
        frame: 4,
        text: 'Найдите место, где предплечье касается края корпуса.',
      },
      {
        frame: 38,
        text: 'Заметьте, как близко к струнам остаются кончики пальцев.',
      },
      {
        frame: 68,
        text: 'Пока одна рука держит форму, другая продолжает перебирать струны.',
      },
    ],
    src: '/assets/angles/bridge.mp4',
    poster: '/assets/angles/bridge.jpg',
    source: 'https://www.pexels.com/video/a-man-playing-the-guitar-at-the-backstage-7722819/',
    credit: 'Alena Darmel',
  },
  {
    id: 'seat',
    title: 'Спереди',
    label: 'Опора на бедро',
    description:
      'Исполнитель сидит на высоком стуле. Корпус лежит на поднятом бедре, гриф почти горизонтален. Кисть свободно перемещается между ладами.',
    frames: 181,
    cues: [
      {
        frame: 12,
        text: 'Чем поддерживается нижний край корпуса? Найдите точки опоры.',
      },
      {
        frame: 79,
        text: 'Сравните высоту плеч и положение локтя под грифом.',
      },
      {
        frame: 173,
        text: 'Кисть сместилась. Проследите, сдвинулась ли с ней гитара.',
      },
    ],
    src: '/assets/angles/seat.mp4',
    poster: '/assets/angles/seat.jpg',
    source: 'https://www.pexels.com/video/man-playing-guitar-in-a-concert-7722219/',
    credit: 'Alena Darmel',
  },
  {
    id: 'stage',
    title: 'Из зала',
    label: 'Равновесие',
    description:
      'Камера перемещается за слушателями. Видно, как корпус опирается на ногу, предплечье лежит сверху, а пальцы работают у розетки.',
    frames: 104,
    cues: [
      {
        frame: 12,
        text: 'Пока гриф частично закрыт, проследите за предплечьем у розетки.',
      },
      {
        frame: 46,
        text: 'Теперь видны ноги. Заметьте, что удерживает высоту гитары.',
      },
      {
        frame: 85,
        text: 'Как далеко от туловища находится локоть со стороны грифа?',
      },
    ],
    src: '/assets/angles/stage.mp4',
    poster: '/assets/angles/stage.jpg',
    source: 'https://www.pexels.com/video/artist-playing-guitar-in-front-of-audience-7722985/',
    credit: 'Alena Darmel',
  },
  {
    id: 'angle',
    title: 'Снизу',
    label: 'Наклон грифа',
    description:
      'На фоне прожекторов видны контуры двух рук и наклон гитары. При движении камеры меняется видимый угол грифа.',
    frames: 94,
    cues: [
      {
        frame: 22,
        text: 'Сравните высоту головки и плеча со стороны грифа.',
      },
      {
        frame: 57,
        text: 'Посмотрите, куда обращена ладонь под грифом.',
      },
      {
        frame: 81,
        text: 'Голова повёрнута в сторону. Посмотрите на расстояние между локтем и корпусом гитары.',
      },
    ],
    src: '/assets/angles/angle.mp4',
    poster: '/assets/angles/angle.jpg',
    source: 'https://www.pexels.com/video/man-playing-guitar-on-stage-7722994/',
    credit: 'Alena Darmel',
  },
  {
    id: 'strum',
    title: 'Стоя',
    label: 'Ширина движения',
    description:
      'На электрогитаре с ремнём кисть проходит над белой панелью. После нескольких штрихов рука уходит выше струн.',
    frames: 137,
    cues: [
      {
        frame: 8,
        text: 'Найдите большой палец у края белой панели.',
      },
      {
        frame: 37,
        text: 'Пролистайте по кадру до смены направления. На какой высоте кисть?',
      },
      {
        frame: 83,
        text: 'Сравните широкий взмах с предыдущим коротким движением.',
      },
    ],
    src: '/assets/angles/strum.mp4',
    poster: '/assets/angles/strum.jpg',
    source: 'https://www.pexels.com/video/close-up-shot-of-a-man-playing-a-electric-guitar-7804239/',
    credit: 'Pavel Danilyuk',
  },
  {
    id: 'sitting',
    title: 'Сидя',
    label: 'Переход между ладами',
    description:
      'На чёрной электрогитаре одна кисть переходит к корпусу и обратно, другая пересекает плоскость струн у звукоснимателей.',
    frames: 120,
    cues: [
      {
        frame: 5,
        text: 'Посмотрите, насколько близко к струнам расположена кисть.',
      },
      {
        frame: 48,
        text: 'Рука у грифа уже сместилась к корпусу. Где в это время другая кисть?',
      },
      {
        frame: 103,
        text: 'Сравните новое положение руки с её положением в начале.',
      },
    ],
    src: '/assets/angles/sitting.mp4',
    poster: '/assets/angles/sitting.jpg',
    source: 'https://www.pexels.com/video/a-man-playing-an-electric-guitar-7804464/',
    credit: 'Pavel Danilyuk',
  },
  {
    ...handVideos[0],
    id: 'pick-motion',
    title: 'У звукоснимателя',
    label: 'Кисть и аккорд',
    description:
      'Одна рука делает штрихи над звукоснимателями электрогитары. Вторая меняет форму аккорда и распрямляет указательный.',
    frames: 125,
    cues: [
      {
        frame: 8,
        text: 'Отметьте изгиб указательного пальца на грифе.',
      },
      {
        frame: 32,
        text: 'Штрих продолжается, пока палец ложится поперёк струн.',
      },
      {
        frame: 74,
        text: 'Найдите положение пальцев после перехода. Что изменилось у звукоснимателя?',
      },
    ],
  },
  {
    ...handVideos[1],
    id: 'chord-change',
    title: 'Со стороны головки',
    label: 'Форма кисти',
    description:
      'На первых ладах указательный разгибается и перекрывает несколько струн. При возвращении к исходной форме он снова сгибается.',
    frames: 125,
    cues: [
      {
        frame: 7,
        text: 'Как высоко над краем грифа виден большой палец?',
      },
      {
        frame: 52,
        text: 'Указательный выпрямился. Сравните положение большого пальца.',
      },
      {
        frame: 115,
        text: 'Указательный снова согнут. Проследите, какие пальцы остались близко к струнам.',
      },
    ],
  },
  {
    ...handVideos[2],
    id: 'finger-motion',
    title: 'Вдоль струн',
    label: 'После щипка',
    description:
      'Вид от подставки на согнутые пальцы. На просвет различимы движение кончика к струне и последующий уход от неё.',
    frames: 125,
    cues: [
      {
        frame: 10,
        text: 'Выберите один кончик пальца и следите только за ним.',
      },
      {
        frame: 32,
        text: 'Найдите небольшой просвет между пальцем и струной.',
      },
      {
        frame: 72,
        text: 'Вернитесь на несколько кадров. В какую сторону уходит палец после касания?',
      },
    ],
  },
];
export const sessions = [
  {
    id: 'shift',
    title: 'Смена позиции',
    question: 'Как перенести руку вдоль грифа',
    watch: 'Сначала проследите путь кисти целиком, затем посмотрите, как сгибаются пальцы у нового лада.',
    exercise:
      'Поставьте указательный на третью струну у пятого лада. Ослабьте нажим. Сначала посмотрите на третий лад, затем перенесите туда кисть и снова прижмите струну.',
    check:
      'Повторите переход три раза в обе стороны. В каждом конце пути кончик должен сразу попадать рядом с ладом. Если приходится поправлять палец, сделайте движение медленнее.',
    lesson: 'hands-07',
    link: 'Прижим у лада',
    term: 'Смена позиции',
    views: ['backstage', 'travel', 'barre'],
    tutor: 'Bradford Werner',
    reference: 'https://www.thisisclassicalguitar.com/lesson-shifts-string-squeak-guitar/',
  },
  {
    id: 'fingerstyle',
    title: 'Щипок',
    question: 'Как разделить бас и верхний голос',
    watch: 'Смотрите на большой палец и по очереди переносите взгляд на каждый из остальных.',
    exercise:
      'Положите большой палец на открытую пятую струну, указательный на третью. Сыграйте бас. Пока он звучит, извлеките вторую ноту указательным.',
    check:
      'Слышны обе струны? Если бас пропал, проверьте, куда вернулся большой палец. Снова запишите два щипка с паузой между ними.',
    lesson: 'hands-06',
    link: 'Два пальца',
    term: 'Фингерстайл',
    views: ['pluck', 'bridge', 'finger-motion'],
    tutor: 'Bradford Werner',
    reference: 'https://www.thisisclassicalguitar.com/lesson-right-hand-thumb-position/',
  },
  {
    id: 'barre',
    title: 'Баррэ',
    question: 'Как распрямляется указательный',
    watch: 'Сравните изогнутый палец на одной струне с положением поперёк нескольких струн.',
    exercise:
      'У пятого лада перекройте указательным первую и вторую струны. Сыграйте их по отдельности, затем отпустите. Попробуйте чуть повернуть палец к боковой стороне.',
    check:
      'Обе ноты звучат разборчиво? Если одна глохнет, немного сдвиньте палец вдоль ладовой проволоки, чтобы струна не попала в сгиб. После каждой пробы расслабляйте кисть.',
    lesson: 'hands-08',
    link: 'Как убрать дребезг',
    term: 'Баррэ',
    views: ['barre', 'chord-change', 'pick-motion'],
    tutor: 'Bradford Werner',
    reference: 'https://www.thisisclassicalguitar.com/barre-bar-capo-lesson-exercises-guitar/',
  },
  {
    id: 'posture',
    title: 'Посадка',
    question: 'На чём держится гитара',
    watch: 'В концертной съёмке видно, как музыкант поддерживает инструмент, пока пальцы переходят по грифу.',
    exercise:
      'Сядьте на устойчивый стул. Найдите удобную опору для гитары на бедре. Оставьте предплечье у края корпуса. Медленно отпустите струны, сохраняя ладонь рядом с грифом.',
    check:
      'Гриф остался на месте? Если он клонится вниз, подберите положение корпуса на бедре или попробуйте ремень. Для этого упражнения обе стопы можно оставить на полу.',
    lesson: 'hands-02',
    link: 'Опора и высота',
    term: 'Посадка',
    views: ['seat', 'stage', 'angle'],
    tutor: 'Bradford Werner',
    reference: 'https://www.thisisclassicalguitar.com/basic-posture-and-sitting-position-guitar/',
  },
  {
    id: 'pick',
    title: 'Штрих',
    question: 'Где кисть меняет направление',
    watch: 'По светлой панели электрогитары удобно следить за размахом кисти при движении вниз и вверх.',
    exercise:
      'Слегка коснитесь струн рукой на грифе. Проведите медиатором по двум соседним струнам вниз и вернитесь вверх. Повторите четыре раза, оставляя кончик близко к струнам.',
    check:
      'Сравните громкость в двух направлениях. Если обратный штрих застревает, уменьшите глубину погружения медиатора. Широкий сценический взмах здесь повторять не нужно.',
    lesson: 'hands-05',
    link: 'Как держать медиатор',
    term: 'Медиатор',
    views: ['strum', 'sitting', 'pick-motion'],
    tutor: 'Justin Sandercoe',
    reference: 'https://www.justinguitar.com/guitar-lessons/how-to-hold-a-guitar-pick-b1-106',
  },
];
export type Session = (typeof sessions)[number];
export const shotFor = (view: string) => shots.find((v) => v.id === view)!;
