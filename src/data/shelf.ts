import { editions, sku, type Book } from './catalog';
import { bookPath, readPath } from './presentation';
import { topicPacks, packFlow, packPath, workbookPages, type Pack } from './packs';

export const subjects = [
  'Гриф',
  'Ритм и табы',
  'Аккорды и гармония',
  'Слух',
  'Песни и аранжировка',
  'Первые шаги',
  'Оборудование',
  'Гаммы и лады',
  'Техника и приёмы',
  'Музыкальные стили',
  'Виды гитар и строи',
  'Студия и сцена',
  'Природа звука и движения', 'История музыки', 'Как учиться',
];
export const skills = ['С нуля', 'Первые навыки', 'Уверенный', 'Продвинутый', 'Опытный'];
export function levelText(code: string) {
  return code
    .split('–')
    .map((c) => skills[Number(c[1])] || c)
    .join(' – ');
}
export const groupFor = (book: Book) => {
  if (Number(book.id.slice(1)) >= 24) {
    const grouping: Record<string, number> = {
      'Первые шаги': 5,
      Техника: 8,
      Основы:12,История:13,Занятия:14,Гармония:2,Чтение:1,Слух:3,
      Стили: 9,
      Инструменты: 10,
      Творчество: 4,
      Ансамбль: 11,
      Сцена: 11,
      Студия: 11,
      Оборудование: 6,
    };
    const i = grouping[book.topic];
    if (i !== undefined) return subjects[i];
  }
  switch (book.facts!.series) {
    case 'Гаммы':
      return subjects[7];
    case 'Занятия':
      return subjects[5];
    case 'Гриф':
      return subjects[0];
    case 'Ритм':
    case 'Чтение':
      return subjects[1];
    case 'Гармония':
    case 'Практика':
      return subjects[2];
    case 'Слух':
      return subjects[3];
    default:
      return subjects[4];
  }
};
export type Publication = {
  id: string;
  title: string;
  href: string;
  read: string;
  topic: string;
  level: number;
  through: number;
  pages: number;
  series: string;
  book?: Book;
  pack?: Pack;
};
export const bookshelf: Publication[] = [
  ...editions
    .slice()
    .sort((a, b) => Number(a.id.slice(1))-Number(b.id.slice(1)))
    .map((book) => ({
      id: sku(book),
      title: book.title,
      href: bookPath(book),
      read: readPath(book),
      topic: groupFor(book),
      level: Number(book.level[1]),
      through: Number(book.level.at(-1)),
      pages: book.pages,
      series: book.facts!.series,
      book,
    })),
  ...topicPacks.map((pack) => ({
    id: pack.id,
    title: pack.title,
    href: packPath(pack),
    read: pack.items[0].href + '?via=' + packFlow(pack),
    topic:
      pack.topic?.group === 2
        ? subjects[6]
        : pack.topic?.group === 0
          ? subjects[5]
          : pack.id === 'rhythm'
            ? subjects[1]
            : pack.id === 'notes'
              ? subjects[0]
              : subjects[2],
    level: Math.min(...pack.items.map((l) => l.level)),
    through: Math.max(...pack.items.map((l) => l.level)),
    pages: workbookPages(pack),
    series: 'Тетрадь ' + pack.number,
    pack,
  })),
];
export const publication = (key: string) => bookshelf.find((p) => p.id === key.toLowerCase())!;
