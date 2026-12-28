import { inStart } from '../academy/model';
import { academySets, setLink } from './academy-sets';
import { schoolIndex } from '../school/directory';
import { referencePages } from './reference';
import { editions, sku } from './catalog';
import { bookPath, readPath, pageCountText } from './presentation';
import { paths } from './paths';
import { allLessons as lessons } from './studies';
import { levels, topics, topicPath, duration, lessonCount } from './topics';
import { packs, packPath, packType } from './packs';
import { phrases, lessonTerms, lessonNumber } from './lesson-index';
import { guides, guidePath } from './guides';
import { tools } from './tools';
import { brand } from '../config/brand';

export interface Result {
  href: string;
  title: string;
  category: string;
  caption: string;
  terms: string[];
  aliases?: string;
}
export const results: Result[] = [
  ...schoolIndex,
  ...academySets
    .filter((s) => s.parts.every((id) => !/^p\d/.test(id) || editions.some((b) => sku(b) === id)))
    .map((s) => ({
      href: setLink(s.id),
      title: s.title,
      category: 'Программа',
      caption: s.description,
      terms: ['комплект', 'курс', 'программа', s.level, ...s.focus],
    })),
  {
    href: '/start/',
    title: 'Старт',
    category: 'Для новичков',
    caption: 'Две книги, задания и PDF без регистрации',
    terms: ['бесплатно', 'начать', 'ритм и табы', 'нота ля', 'для новичков'],
  },
  {
    href: '/lessons/',
    title: lessonCount(lessons.length) + ' гитары',
    category: 'Библиотека',
    caption: 'Тетради и видео · от первого щипка до записи',
    terms: ['начало', 'программа', 'теория струн', 'обучение', 'новичок', 'новичков', 'с нуля', 'занятия'],
  },
  {
    href: '/gear/',
    title: 'Гитары и оборудование',
    category: 'Гид',
    caption: 'Кабели, комбики, педали и процессоры',
    terms: [
      'подключить',
      'как подключить гитару',
      'электрогитара',
      'усилитель',
      'комбик',
      'boss',
      'босс',
      'katana',
      'катана SD-1 DS-1 SD1 DS1',
      'схема',
      'сигнал',
      'наушники',
      'процессор',
      'кабель',
      'педаль',
    ],
  },
  {
    href: '/packs/',
    title: 'Рабочие тетради',
    category: 'Подборки',
    caption: '10 тем и 4 уровня сложности',
    terms: ['наборы', 'скачать', 'pdf', 'тетради', 'подборки'],
  },
  {
    href: '/guides/',
    title: 'Вопросы гитаристов',
    category: 'Практика',
    caption: '10 разборов с заданиями и ответами',
    terms: ['справочник', 'самопроверка', 'вопросы новичков'],
  },
  ...guides.map((g) => ({
    href: guidePath(g),
    title: g.title,
    category: 'Разбор',
    caption: g.tag,
    terms: [g.tag, g.title],
  })),
  ...[...tools, ...referencePages].map((t) => ({
    href: t.href,
    title: t.title,
    category: 'Практика',
    caption: t.description,
    terms: t.keywords,
  })),
  {
    href: '/programs/',
    title: 'Программы занятий',
    category: 'Обучение',
    caption: 'Планы по неделям с заданиями и самопроверкой',
    terms: ['курс', 'цель', 'программа', 'маршрут', 'план'],
  },
  {
    href: '/library/',
    title: 'Моя полка',
    category: 'Библиотека',
    caption: 'Избранные книги, тетради и незаконченные главы',
    terms: ['продолжить', 'избранное', 'история', 'закладки', 'сохранённые'],
  },
  {
    href: '/downloads/',
    title: 'Скачать материалы',
    category: 'Библиотека',
    caption: 'Книги, тетради и задания для печати и занятий без сети',
    terms: ['файлы', 'pdf', 'zip', 'скачать', 'загрузить', 'офлайн', 'архив', 'все книги'],
  },
  {
    href: '/legal/',
    title: 'Использование материалов',
    category: 'Помощь',
    caption: 'Как пользоваться материалами и где хранится прогресс',
    terms: ['лицензия', 'персональные данные', 'конфиденциальность'],
  },
  ...topics.map((t) => ({
    href: topicPath(t),
    title: t.title,
    category: 'Тема',
    caption: t.description,
    terms: [t.tags, t.description, t.kit, t.short, '10 уроков'],
  })),
  ...lessons.map((l) => ({
    href: l.href,
    title: l.title,
    category: 'Урок ' + lessonNumber(l),
    caption: l.topic.title + ' · ' + levels[l.level] + ' · ' + duration(l.minutes),
    terms: lessonTerms(l),
    aliases: phrases[l.id],
  })),
  ...packs.map((p) => ({
    href: packPath(p),
    title: 'Тетрадь «' + p.title + '»',
    category: 'Тетрадь PDF',
    caption: packType(p) + ' · ' + lessonCount(p.items.length),
    terms: ['подборки скачать pdf тетрадь набор пак', p.number, p.description, p.topic?.tags ?? '', p.name],
  })),
  ...editions.map((book) => ({
    href: bookPath(book),
    title: book.title,
    category: book.format,
    caption: 'PDF · ' + pageCountText(book),
    terms: [
      book.id,
      'книга PDF ' + book.format,
      book.summary,
      book.facts!.question,
      book.facts!.series,
      book.facts!.tool,
      book.topic,
      ...book.contents,
      ...book.keywords,
      'читать скачать бесплатно',
    ],
  })),
  ...editions
    .filter((b) => inStart(b.id))
    .map((b) => ({
      href: readPath(b),
      title: 'Читать «' + b.title + '»',
      category: 'Старт',
      caption: 'Упражнения и полный текст книги',
      terms: [
        'читать',
        'скачать',
        'для печати',
        b.topic,
        ...(b.id === 'P01' ? ['ля2', 'ля3', 'ля4', 'A2', 'A3', 'A4'] : ['первый такт', 'счёт']),
      ],
    })),
  ...paths.map((path) => ({
    href: '/learn/' + path.slug + '/',
    title: path.title,
    category: 'Маршрут',
    caption: path.subtitle + ' · план занятий и упражнение',
    terms: [
      'обучение',
      'маршрут',
      path.slug === 'start'
        ? 'с чего начать учиться играть гитара новичок обучение с нуля начинающим первый урок'
        : '',
      path.summary,
      ...path.steps.map((s) => s.title),
    ],
  })),
  {
    href: '/about/',
    title: 'О проекте',
    category: 'Издательство',
    caption: brand.name,
    terms: ['идентичность', brand.description, 'издательство'],
  },
];
