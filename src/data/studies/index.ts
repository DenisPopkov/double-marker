import { lessons } from '../lessons';
import { bookForProduct } from '../catalog';
import { readPath, bookPath } from '../presentation';
import { reference } from './selection';
import { texts } from './texts';

export const series = [
  ['foundations', 'Звук и учёба', '#ffd320'],
  ['skills', 'Техника игры', '#ff703e'],
  ['genres', 'Жанры', '#88dfcd'],
  ['gear', 'Оборудование и запись', '#fba6c9'],
  ['session', 'Работа музыканта', '#b6adff'],
] as const;

export const volumes = texts.map((group, i) => {
  const [family, label, tint] = series[Math.floor(i / 10)];
  const id = 'p' + (49 + i);
  const book = bookForProduct(id)!;
  if (group.length !== 8 || !book) throw Error('Проверьте уроки ' + id);
  return {
    id,
    book,
    family,
    label,
    tint,
    url: bookPath(book),
    items: group.map((row, k) => {
      const n = 101 + i * 8 + k;
      const { chapter, href } = reference(n);
      const title = book.title;
      const choices = [...row.other];
      const answer = (n + Math.floor(n / 3) + Math.floor(n / 11)) % 3;
      choices.splice(answer, 0, row.correct);
      return {
        ...row,
        id: 'practice-' + n,
        topic: { id, title, short: label, tags: book.id + ' урок ' + n + ' ' + book.contents[chapter - 1] },
        number: n,
        href,
        chapter,
        position: k + 1,
        family,
        tint,
        label,
        page: readPath(book) + '?chapter=' + chapter,
        text: row.body,
        body: [row.body],
        choices,
        answerIndex: answer,
        answer: row.correct + '. ' + row.because,
        poster: '/assets/lesson-posters/' + n + '.webp',
        video: '/api/studies/' + n + '.mp4',
      };
    }),
  };
});
export const videoLessons = volumes.flatMap((v) => v.items);
export const allLessons = [...lessons, ...videoLessons];
export const sections = series
  .map(([id, title, tint]) => ({
    id,
    title,
    tint,
    count: volumes.filter((v) => v.family === id).reduce((n, v) => n + v.items.length, 0),
  }))
  .filter((s) => s.count);
export type ListedLesson = (typeof allLessons)[number];
export type VideoLesson = (typeof videoLessons)[number];
export const lessonItem = (id: string) => allLessons.find((l) => l.id === id);
