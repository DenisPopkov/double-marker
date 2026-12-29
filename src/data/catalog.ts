import { newBooks } from './series';
import facts from './release-facts.json' with { type: 'json' };
import { type BookDetails } from '../academy/model';
export type BookId =
  | 'P01'
  | 'P02'
  | 'P03'
  | 'P04'
  | 'P05'
  | 'P06'
  | 'P07'
  | 'P08'
  | 'P09'
  | 'P10'
  | 'P11'
  | 'P12'
  | 'P13'
  | 'P14'
  | 'P15'
  | 'P16'
  | 'P17'
  | 'P18'
  | 'P19'
  | 'P20'
  | 'P21'
  | 'P22'
  | 'P23'
  | 'P24'
  | 'P25'
  | 'P26'
  | 'P27'
  | 'P28'
  | 'P29'
  | 'P30'
  | 'P31'
  | 'P32'
  | 'P33'
  | 'P34'
  | 'P35'
  | 'P36'
  | 'P37'
  | 'P38'
  | 'P39'
  | 'P40'
  | 'P41'
  | 'P42'
  | 'P43'
  | 'P44'
  | 'P45'
  | 'P46'
  | 'P47'
  | 'P48'
  | 'P49'
  | 'P50'
  | 'P51'
  | 'P52'
  | 'P53'
  | 'P54'
  | 'P55'
  | 'P56'
  | 'P57'
  | 'P58'
  | 'P59'
  | 'P60'
  | 'P61'
  | 'P62'
  | 'P63'
  | 'P64'
  | 'P65'
  | 'P66'
  | 'P67'
  | 'P68'
  | 'P69'
  | 'P70'
  | 'P71'
  | 'P72'
  | 'P73'
  | 'P74'
  | 'P75'
  | 'P76'
  | 'P77'
  | 'P78'
  | 'P79'
  | 'P80'
  | 'P81'
  | 'P82'
  | 'P83'
  | 'P84'
  | 'P85'
  | 'P86'
  | 'P87'
  | 'P88'
  | 'P89'
  | 'P90'
  | 'P91'
  | 'P92'
  | 'P93'
  | 'P94'
  | 'P95'
  | 'P96'
  | 'P97'
  | 'P98'
  | 'P99'
  | 'P100';

export type Book = {
  id: BookId;
  slug: string;
  title: string;
  topic: string;
  format: string;
  /** Проверенный объём полной редакции в PDF. */
  pages: number;
  level: string;
  status: 'ready' | 'hidden';
  facts?: BookDetails;
  summary: string;
  audience: string;
  contents: string[];
  related: BookId[];
  keywords: string[];
};

// Only include books with published, verified release data.
export type Listing = Omit<Book, 'summary' | 'audience' | 'contents' | 'pages' | 'status' | 'facts'>;
const plan: Listing[] = [
  {
    id: 'P01',
    slug: 'odna-nota',
    title: 'Одна нота на разных струнах',
    topic: 'Ноты',
    format: 'Карта для печати',
    level: 'L0',
    keywords: [
      'открытые струны',
      'для новичков',
      'гриф',
      'ноты на грифе',
      'расположение нот',
      'ля',
      'A2',
      'A3',
      'A4',
      'строй',
      'унисон',
      'октава',
      'для начинающих',
      'notes',
      'ля2',
      'ля3',
      'ля4',
      'карта ноты ля',
    ],
    related: ['P02', 'P05', 'P21'],
  },
  {
    id: 'P02',
    slug: 'ritm-i-taby',
    title: 'Читаю ритм и табы',
    topic: 'Ритм',
    format: 'Памятка',
    level: 'L0',
    keywords: [
      'табулатура',
      'табы',
      'длительности',
      'паузы',
      'размер',
      'метроном',
      'такты',
      'нотная грамота',
      'tabs',
      'rhythm',
      'такт',
      'пауза',
      'нотный стан',
    ],
    related: ['P07', 'P22', 'P21'],
  },
  {
    id: 'P03',
    slug: 'kvintovyy-krug',
    title: 'Квинтовый круг под рукой',
    topic: 'Тональности',
    format: 'Справочник',
    level: 'L2',
    keywords: [
      'перенос',
      'знаки при ключе',
      'кварто-квинтовый круг',
      'квинтовый круг',
      'ключевые знаки',
      'диезы',
      'бемоли',
      'тональность',
      'тоника',
      'мажор',
      'минор',
      'гармония',
      'circle of fifths',
      'диез',
      'бемоль',
      'C♯',
      'D♭',
    ],
    related: ['P10', 'P11', 'P08'],
  },
  {
    id: 'P04',
    slug: 'intervaly',
    title: 'Интервалы на грифе',
    topic: 'Интервалы',
    format: 'Атлас-практикум',
    level: 'L1',
    keywords: [
      'расстояние между нотами',
      'полутон',
      'тон',
      'секунда',
      'терция',
      'кварта',
      'квинта',
      'секста',
      'септима',
      'обращения',
      'intervals',
      'две терции',
      'фрагмент',
    ],
    related: ['P06', 'P08', 'P05'],
  },
  {
    id: 'P05',
    slug: 'karta-oktav',
    title: 'Карта октав и позиций',
    topic: 'Октавы',
    format: 'Рабочая тетрадь',
    level: 'L0–L1',
    keywords: [
      '100 упражнений',
      'сто упражнений',
      'запоминание грифа',
      'октава',
      'октавные формы',
      '100 упражнений',
      'запоминание грифа',
      'позиции',
      'регистр',
      'ноты на грифе',
      '12 лад',
      'двойная метка',
      'octaves',
      'Drop D',
      'DADGAD',
      'строй',
    ],
    related: ['P04', 'P09', 'P21'],
  },
  {
    id: 'P06',
    slug: 'trezvuchiya',
    title: 'Трезвучия на трёх струнах',
    topic: 'Аккорды',
    format: 'Практикум',
    level: 'L1',
    keywords: [
      'трезвучие',
      'аккорд',
      'обращения',
      'бас',
      'голосоведение',
      'аппликатура',
      'мажор',
      'минор',
      'аккомпанемент',
      'triads',
      'chords',
    ],
    related: ['P09', 'P12', 'P20'],
  },
  {
    id: 'P07',
    slug: 'ritm-bez-podskazki',
    title: 'Ритм без подсказки',
    topic: 'Ритм',
    format: 'Рабочая тетрадь',
    level: 'L1–L3',
    keywords: ['метроном', 'синкопы', 'свинг', 'размер', 'полиритмия', '6/8', '3/4', 'триоль', 'затакт'],
    related: ['P22', 'P19', 'P21'],
  },
  {
    id: 'P08',
    slug: 'mazhor-minor-i-stupeni',
    title: 'Мажор, минор и ступени',
    topic: 'Гаммы',
    format: 'Учебник',
    level: 'L1',
    keywords: [
      'устойчивые звуки',
      'натуральный минор',
      'гармонический минор',
      'мелодический минор',
      'параллельные тональности',
      'звукоряд',
      'мажор',
      'минор',
      'тоника',
      'ступени',
      'гамма',
    ],
    related: ['P09', 'P14', 'P13'],
  },
  {
    id: 'P09',
    slug: 'pyat-form-caged',
    title: 'Пять форм CAGED',
    topic: 'Аккорды',
    format: 'Атлас',
    level: 'L2',
    keywords: [
      'кэйдж',
      'кейдж',
      'пять форм',
      'стыки',
      'баррэ',
      'caged system',
      'связи позиций',
      'caged',
      'позиции',
      'аккорды',
      'аппликатуры',
    ],
    related: ['P14', 'P20', 'P08'],
  },
  {
    id: 'P10',
    slug: 'ot-stupeni-k-progressii',
    title: 'От ступени к прогрессии',
    topic: 'Гармония',
    format: 'Учебник',
    level: 'L2',
    keywords: [
      'гармоническая функция',
      'последовательность аккордов',
      'почему аккорды звучат вместе',
      'римские цифры',
      'доминанта',
      'каденция',
      'каданс',
      'прогрессии',
      'функции',
      'кадансы',
      'диатоника',
    ],
    related: ['P11', 'P12', 'P16'],
  },
  {
    id: 'P11',
    slug: 'pod-golos-i-kapodastr',
    title: 'Под голос и каподастр',
    topic: 'Тональности',
    format: 'Справочник',
    level: 'L2',
    keywords: ['транспонирование', 'каподастр', 'вокал', 'диапазон'],
    related: ['P18', 'P10', 'P03'],
  },
  {
    id: 'P12',
    slug: 'septakkordy',
    title: 'Септаккорды и движение голосов',
    topic: 'Аккорды',
    format: 'Практикум',
    level: 'L2',
    keywords: [
      'Cm7',
      'Cmaj13',
      'нона',
      'вся теория аккордов',
      'септаккорды',
      'голосоведение',
      'арпеджио',
      'обращения',
      'почему Fmaj7',
      'F7',
      'Fadd9',
      'Fsus2',
      'Cmaj7',
      'открытые струны',
    ],
    related: ['P15', 'P16', 'P20'],
  },
  {
    id: 'P13',
    slug: 'lady-i-tsentr',
    title: 'Лады и слышимый центр',
    topic: 'Гаммы',
    format: 'Атлас',
    level: 'L3',
    keywords: [
      'дорийский',
      'ионийский',
      'фригийский',
      'лидийский',
      'миксолидийский',
      'эолийский',
      'локрийский',
      'бурдон',
      'ладах',
      'моды',
      'лады',
      'модальность',
      'ступени',
      'центр',
    ],
    related: ['P14', 'P15', 'P17'],
  },
  {
    id: 'P14',
    slug: 'pentatonika',
    title: 'Пентатоника за пределами позиции',
    topic: 'Гаммы',
    format: 'Рабочая тетрадь',
    level: 'L1–L3',
    keywords: [
      'боксы',
      '12 тактов',
      'двенадцатитактовый блюз',
      'блюзовая нота',
      'соло',
      'блюзовая гамма',
      'блюз',
      'рок',
      'пентатоника',
      'позиции',
      'рифф',
    ],
    related: ['P19', 'P13', 'P09'],
  },
  {
    id: 'P15',
    slug: 'smena-akkorda',
    title: 'Слышу смену аккорда',
    topic: 'Слух',
    format: 'Практикум',
    level: 'L2–L3',
    keywords: [
      'диктанты',
      'подбор на слух',
      'басовая линия',
      'слух',
      'бас',
      'импровизация',
      'подбор',
      'музыкальный диктант',
      'найти тональность',
    ],
    related: ['P17', 'P18', 'P13'],
  },
  {
    id: 'P16',
    slug: 'palitra-garmonii',
    title: 'Палитра гармонии',
    topic: 'Гармония',
    format: 'Учебник',
    level: 'L3–L4',
    keywords: [
      'отклонение',
      'заимствование',
      'замены',
      'доминанта',
      'голосоведение',
      'модуляции',
      'гармонизация мелодии',
      'регармонизация',
      'модуляция',
      'альтерация',
      'надстройки',
      'перегармонизация',
    ],
    related: ['P17', 'P18', 'P20'],
  },
  {
    id: 'P17',
    slug: 'dzhazovaya-gitara',
    title: 'Джазовая гитара в ансамбле',
    topic: 'Гармония',
    format: 'Атлас',
    level: 'L4',
    keywords: [
      'трио',
      'джазовая гармония',
      'тритоновая замена',
      'II V I',
      'компинг',
      'альтерированные',
      'симметричные',
      'джем',
      'джаз',
      'ансамбль',
      'соло',
      'импровизация',
    ],
    related: ['P18', 'P16', 'P15'],
  },
  {
    id: 'P18',
    slug: 'iz-motiva-v-aranzhirovku',
    title: 'Из мотива в аранжировку',
    topic: 'Композиция',
    format: 'Проектная тетрадь',
    level: 'L3–L4',
    keywords: [
      'как написать песню',
      'сочинить песню',
      'собственная пьеса',
      'сочинение',
      'композиция',
      'аранжировка',
      'контрапункт',
      'форма',
      'партитура',
      'один лист',
    ],
    related: ['P19', 'P17', 'P11'],
  },
  {
    id: 'P19',
    slug: 'ot-riffa-k-pripevu',
    title: 'От риффа к припеву',
    topic: 'Аранжировка',
    format: 'Аудиопрактикум',
    level: 'L2',
    keywords: [
      'поп панк',
      'панк рок',
      'куплет',
      'группа',
      'приглушение',
      'перегруз',
      'риф',
      'рифф',
      'квинта',
      'пауэр',
      'поп-панк',
      'две гитары',
    ],
    related: ['P18', 'P07', 'P14'],
  },
  {
    id: 'P20',
    slug: 'atlas-akkordov',
    title: 'Большой атлас гитарных аккордов',
    topic: 'Аккорды',
    format: 'Большой атлас',
    level: 'L1–L4',
    keywords: [
      'аккордовый словарь',
      'справочник аккордов',
      'аккорды на гитаре',
      'обращения',
      'буквенные обозначения',
      'дробный аккорд',
      'слэш аккорды',
      'атлас',
      'аппликатуры',
      'позиция',
      'бас',
      'баррэ',
      'Am',
      'Cmaj13',
      'аккорды по нотам',
      'замены',
    ],
    related: ['P06', 'P12', 'P16'],
  },
  {
    id: 'P21',
    slug: '90-dney',
    title: 'Рабочая тетрадь гитариста на 90 дней',
    topic: 'Занятия',
    format: 'Дневник занятий',
    level: 'L0–L2',
    keywords: [
      'трекер',
      'привычка',
      'программа занятий',
      'как заниматься',
      'график',
      'домашнее задание',
      'дневник практики',
      'дневник',
      'расписание',
      'план занятий',
      '90 дней',
      'регулярность',
      'курс',
      'упражнения',
      'практика',
    ],
    related: ['P05', 'P07', 'P15'],
  },
  {
    id: 'P22',
    slug: 'znaki-v-tabah',
    title: 'Знаки в табах от x до скобок',
    topic: 'Чтение',
    format: 'Лаборатория табов',
    level: 'L1',
    keywords: [
      'бенд',
      'вибрато',
      'слайд',
      'хаммер',
      'пул',
      'легато',
      'подтяжка',
      'hammer',
      'pull',
      'bend',
      'slide',
      'табулатура',
      'лига',
      'атака',
      'пауза',
      'ноты',
      'аппликатура',
      'глушение',
    ],
    related: ['P07', 'P14', 'P19'],
  },
  {
    id: 'P23',
    slug: 'kantri-mezhdu-akkordami',
    title: 'Кантри между аккордами',
    topic: 'Гармония',
    format: 'Разбор',
    level: 'L2',
    keywords: ['терции', 'сексты', 'кантри', 'две струны', 'соло', 'мелодия'],
    related: ['P14', 'P04', 'P06'],
  },
  ...newBooks,
];
const readingSizes:Record<string,[number,number]> = JSON.parse(import.meta.env?.PUBLIC_PDF_SIZES||'{}');
export const books: Book[] = plan.map((item): Book => {
  const fact = (facts as Record<string, BookDetails>)[item.id];
  if (!fact) return { ...item, summary: '', audience: '', contents: [], pages: 0, status: 'hidden' };
  if (fact.id !== item.id.toLowerCase() || fact.title !== item.title || fact.slug !== item.slug)
    throw Error('Пересоберите паспорт ' + item.id);
  return {
    ...item,
    related: item.related.filter(id=>Object.hasOwn(facts,id)),
    summary: fact.goal,
    audience: fact.requires,
    contents: fact.contents,
    pages: fact.pages,
    status: 'ready',
    facts: readingSizes[item.id] ? {...fact,bytes:readingSizes[item.id][0],paperBytes:readingSizes[item.id][1]} : fact,
  };
});
export const editions: Book[] = books.filter((book) => book.facts);
export const sku = (book: Book) => book.id.toLowerCase();
export const bookForProduct = (id: string) => editions.find((b) => sku(b) === id);
export function bookById(id: BookId): Book {
  const book = books.find((entry) => entry.id === id);
  if (!book) throw new Error(`Неизвестный код издания: ${id}`);
  return book;
}
