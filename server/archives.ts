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
    description: '100 уроков в двух подборках. Десять тетрадей по темам и четыре по уровню подготовки.',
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
    key: 'complete.zip',
    file: 'DoubleMarker-Complete.zip',
    title: 'Вся библиотека',
    description:
      'Книги, версии для печати, тетради, блокноты, задания, видео и звуковые примеры с отдельными дорожками.',
  },
] as const;
export const downloadLink = (key: string) => '/api/downloads/' + key;
