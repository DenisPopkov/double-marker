import { editions } from '../src/data/catalog';
// Each entry is built from the published editions. Never list a directory from a URL.
export const archives = [
  {
    key: 'books.zip',
    file: 'DoubleMarker-Books.zip',
    title: 'Книги в PDF',
    description:
      'Учебники с оглавлениями и иллюстрациями · ' +
      editions.length +
      '. Внутри есть указатель с поиском по главам.',
  },
  {
    key: 'workbooks.zip',
    file: 'DoubleMarker-Workbooks.zip',
    title: 'Рабочие тетради',
    description: '100 уроков со схемами, фотографиями и таблицами. Выберите одну из десяти тем или свой уровень подготовки.',
  },
  {
    key: 'notebooks.zip',
    file: 'DoubleMarker-Notebooks.zip',
    title: 'Блокноты для практики',
    description: 'К каждой книге свой блокнот с полями для ответов и QR-кодами для перехода к упражнениям.',
  },
  {
    key: 'practice.pdf',
    file: 'DoubleMarker-Practice.pdf',
    title: 'С чего начать занятие',
    description:
      'Практические задания со ссылками на страницы книг и тетрадей. Выберите задачу, сыграйте первый дубль и сравните его со второй попыткой.',
  },
  {
    key: 'studies.zip',
    file: 'DoubleMarker-Studies.zip',
    title: 'Практика с видео',
    description:
      '400 самостоятельных видеоуроков с табулатурой, повтором тактов, заданиями и самопроверкой. Распакуйте папку и откройте index.html.',
  },
  {
    key: 'complete.zip',
    file: 'DoubleMarker-Complete.zip',
    title: 'Вся библиотека',
    description:
      'Все книги для чтения и печати, тетради, блокноты, видеопримеры и аудиозаписи к книгам. Практикум с 400 видеоуроками доступен отдельным архивом.',
  },
] as const;
export const downloadLink = (key: string) => '/api/downloads/' + key;
