/** Credits belong with each image, including when shown outside the reader. See docs/academy/hands.md. */
export type HandPhoto = {
  src: string;
  alt: string;
  caption: string;
  tip: string;
  credit: string;
  source: string;
  license: string;
  licenseUrl: string;
  width: number;
  height: number;
};

const file = (title: string) => 'https://commons.wikimedia.org/wiki/File:' + title.replaceAll(' ', '_');
const by = { license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/' };
const share = { license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/' };
const thumb = file('Pollice manico chitarra thumb guitar neck.jpg');

export const handPhotos: HandPhoto[] = [
  {
    src: '/assets/hands-study/leg-rest.jpg',
    width: 640,
    height: 480,
    alt: 'Музыкант сидит на стуле. Нижняя выемка корпуса акустической гитары опирается на бедро.',
    caption: 'Опора для корпуса',
    tip: 'На снимке гитара лежит на бедре со стороны играющей руки. Найдите устойчивое положение и на секунду уберите руку с грифа. Корпус остался на месте?',
    credit: 'Elenaf · Posizione chitarra sulla gamba',
    source: file('Posizione chitarra sulla gamba - guitar position on leg.JPG'),
    ...share,
  },
  {
    src: '/assets/hands-study/pick-grip.jpg',
    width: 960,
    height: 640,
    alt: 'Тонкое ребро медиатора между большим пальцем и боковой стороной согнутого указательного. Кончик касается струны.',
    caption: 'Медиатор крупным планом',
    tip: 'Положите медиатор на бок указательного пальца и слегка придержите большим. Сыграйте одну струну. Если кончик застревает, проведите им чуть мельче.',
    credit: 'stephen klein · guitar',
    source: file('Come tenere il plettro how to hold the pick.jpg'),
    ...by,
  },
  {
    src: '/assets/hands-study/electric.jpg',
    width: 960,
    height: 720,
    alt: 'На красной электрогитаре зелёный медиатор виден между пальцами над звукоснимателем у грифа.',
    caption: 'Кисть над звукоснимателем',
    tip: 'Выберите одну струну у грифа. Проведите медиатором вниз и верните его вверх по той же струне. Уменьшайте размах, пока соседние струны не перестанут отзываться.',
    credit: 'Scheme42 · Guitare position standard',
    source: file('Guitare position standard.jpg'),
    ...share,
  },
  {
    src: '/assets/hands-study/fingerstyle.jpg',
    width: 1365,
    height: 1024,
    alt: 'Вид вдоль струн акустической гитары. Большой палец вынесен к басовым струнам, остальные пальцы согнуты над тонкими.',
    caption: 'Щипок без медиатора',
    tip: 'Сыграйте открытую пятую струну большим пальцем, затем третью указательным. Дайте басу звучать. Если он замолкает раньше времени, проверьте, какой палец задел пятую.',
    credit: 'Larry Jacobsen · 004 down the strings',
    source: file('Finger position on strings fingerstyle.jpg'),
    ...by,
  },
  {
    src: '/assets/hands-study/thumb.jpg',
    width: 960,
    height: 720,
    alt: 'Вид с тыльной стороны грифа. К дереву прилегает подушечка большого пальца, кончик немного выступает за край.',
    caption: 'Большой палец за грифом',
    tip: 'Поставьте палец за грифом так, чтобы можно было свободно согнуть указательный. При переходе на следующий лад позвольте большому пальцу сдвинуться вместе с кистью.',
    credit: 'Elenaf · Pollice manico chitarra',
    source: thumb,
    license: 'Общественное достояние',
    licenseUrl: thumb + '#Licensing',
  },
  {
    src: '/assets/hands-study/open-c.jpg',
    width: 1200,
    height: 600,
    alt: 'Аккорд до мажор. Указательный палец на второй струне у первого лада, средний на четвёртой у второго, безымянный на пятой у третьего.',
    caption: 'Как оставить открытые струны в C',
    tip: 'Сыграйте от пятой струны к первой по одной ноте. Третья и первая должны звучать открыто. Если одна глохнет, чуть округлите палец, который касается её сбоку.',
    credit: 'Mjchael · Chord C',
    source: file('Chord C.jpg'),
    ...share,
  },
  {
    src: '/assets/hands-study/small-barre.jpg',
    width: 1200,
    height: 1200,
    alt: 'Малое баррэ в фа мажоре. Указательный палец накрывает две тонкие струны на первом ладу, два других пальца согнуты.',
    caption: 'Две струны одним пальцем',
    tip: 'Начните с первой и второй струн на первом ладу. Добейтесь разборчивых фа и до. Затем добавьте третий лад четвёртой струны и второй лад третьей. Играйте от четвёртой.',
    credit: 'Mjchael · Chord F to boddy',
    source: file('Chord F to boddy.jpg'),
    ...share,
  },
  {
    src: '/assets/hands-study/full-barre.jpg',
    width: 1200,
    height: 600,
    alt: 'Полное баррэ в фа мажоре. Указательный палец поперёк шести струн на первом ладу, остальные пальцы стоят на втором и третьем ладах.',
    caption: 'Какие струны держит баррэ в F',
    tip: 'В форме 133211 прислушайтесь к шестой, второй и первой струнам. Именно их прижимает указательный. Остальные уже зажаты другими пальцами. Между пробами расслабляйте кисть.',
    credit: 'Mjchael · Chord F',
    source: file('Chord F.jpg'),
    ...share,
  },
];

// Each excerpt has only one stream (H.264 video). The poster is taken from that same excerpt.
export type HandVideo = Omit<HandPhoto, 'src'> & {
  src: string;
  poster: string;
  seconds: number;
  topic: 'pick' | 'chord' | 'fingerstyle';
};

const pexels = { license: 'Pexels License', licenseUrl: 'https://www.pexels.com/license/' };

export const handVideos: HandVideo[] = [
  {
    topic: 'pick',
    src: '/assets/hands-study/pick-motion.mp4',
    poster: '/assets/hands-study/pick-motion.jpg',
    width: 1280,
    height: 720,
    seconds: 5,
    alt: 'На электрогитаре кисть проходит через струны вниз и вверх, другая рука удерживает аккорд на грифе.',
    caption: 'Где меняется направление штриха',
    tip: 'Замедлите видео и проследите, как кисть проходит мимо звукоснимателя и возвращается. Заглушите струны и повторите пару движений вниз и вверх с небольшим размахом.',
    credit: 'Pavel Danilyuk',
    source: 'https://www.pexels.com/video/close-up-video-of-a-person-playing-an-electric-guitar-7804456/',
    ...pexels,
  },
  {
    topic: 'chord',
    src: '/assets/hands-study/chord-change.mp4',
    poster: '/assets/hands-study/chord-change.jpg',
    width: 960,
    height: 720,
    seconds: 5,
    alt: 'Крупный план первых ладов. Пальцы меняют положение, указательный распрямляется поперёк струн, затем снова сгибается.',
    caption: 'Переход к баррэ и обратно',
    tip: 'Остановите кадр, когда указательный палец лёг поперёк грифа. Сравните положение большого пальца в начале и в середине. Медленно повторите переход без нажима.',
    credit: 'Tima Miroshnichenko',
    source: 'https://www.pexels.com/video/close-up-of-person-s-hand-while-playing-guitar-chords-6670728/',
    ...pexels,
  },
  {
    topic: 'fingerstyle',
    src: '/assets/hands-study/finger-motion.mp4',
    poster: '/assets/hands-study/finger-motion.jpg',
    width: 1280,
    height: 720,
    seconds: 5,
    alt: 'Вид от подставки классической гитары. Согнутые пальцы по очереди касаются струн и возвращаются после щипка.',
    caption: 'Движение пальца после щипка',
    tip: 'Посмотрите на просвет между пальцами и струнами. Поставьте указательный на третью струну, сыграйте её и заметьте, куда ушёл кончик пальца. Повторите средним.',
    credit: 'Gary Vance',
    source: 'https://www.pexels.com/video/close-up-of-acoustic-guitar-being-played-29041885/',
    ...pexels,
  },
];
