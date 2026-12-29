import { academyPaths } from '../../src/data/academy-paths';
import { academySets, setLink } from '../../src/data/academy-sets';
import { englishPrograms } from '../../src/data/english-programs';
import { editions, sku } from '../../src/data/catalog';
import { bookPath, readPath } from '../../src/data/presentation';
import { packs, packPath, workbookPages } from '../../src/data/packs';
import { levelText } from '../../src/data/shelf';
import { allLessons } from '../../src/data/studies';
import { levels } from '../../src/data/topics';
import { courseUrl, courseData } from '../../src/lib/courses';
import { mapSiteUrl, publicRelease } from '../../src/lib/host';
import { leftFiles } from '../../src/school/orientation/editions';
import { csv } from './csv';

const home = 'https://denispopkov.github.io/double-marker';
export function schoolUrl(path: string) {
  if (!/^\/(?!\/)/.test(path)) throw Error('Неверный адрес ' + path);
  const url = mapSiteUrl(path, home, publicRelease);
  if (
    !url.startsWith(home + '/') &&
    !url.startsWith('https://github.com/DenisPopkov/double-marker/releases/download/')
  )
    throw Error('Проверьте адрес на сайте ' + url);
  return url;
}

// Keep downloadable workbooks by level visible, without counting their pages twice.
export function onlineIndex() {
  function material(id: string, book: boolean) {
    const file = (name: string) => schoolUrl('/api/editions/' + id + '/' + name);
    return [
      file('file'),
      leftFiles(id) ? file('left.pdf') : '',
      ...['print.pdf', 'notebook.pdf', 'audio.zip', 'speech.mp3', 'demo.mp4'].map((k) => (book ? file(k) : '')),
      ['p45', 'p46'].includes(id) ? file('tracks.zip') : '',
    ];
  }
  return {
    'catalog.csv': csv([
      [
        'Код',
        'Тип',
        'Название',
        'Уровень',
        'Страниц',
        'Задача',
        'На сайте',
        'Начать',
        'PDF',
        'PDF для левшей, если отличается',
        'Для печати',
        'Блокнот',
        'Примеры WAV в ZIP',
        'Аудиокнига MP3',
        'Видео MP4',
        'Раздельные партии в ZIP',
      ],
      ...editions.map((b) => [
        b.id,
        b.format,
        b.title,
        levelText(b.level),
        b.pages,
        b.facts!.goal,
        schoolUrl(bookPath(b)),
        schoolUrl(readPath(b)),
        ...material(sku(b), true),
      ]),
      ...packs.map((p) => [
        p.number,
        p.kind === 'level' ? 'Сборник по уровню' : 'Тематическая тетрадь',
        p.title,
        Array.from(new Set(p.items.map((l) => l.level)))
          .sort()
          .map((n) => levels[n])
          .join(' / '),
        workbookPages(p),
        p.description,
        schoolUrl(packPath(p)),
        schoolUrl(p.items[0].href),
        ...material(p.id, false),
      ]),
    ]),
    'lessons.csv': csv([
      ['№', 'Тема', 'Урок', 'Уровень', 'Минут', 'Задача', 'На сайте', 'Видео MP4', 'Глава к видео'],
      ...allLessons.map((l, i) => [
        i + 1,
        l.topic.title,
        l.title,
        levels[l.level],
        l.minutes,
        l.lead,
        schoolUrl(l.href),
        'video' in l ? schoolUrl(l.video) : '',
        'page' in l ? schoolUrl(l.page) : '',
      ]),
    ]),
    'programs.csv': csv([
      [
        'Программа',
        'Уровень',
        'Недель',
        'Этапов',
        'Результат',
        'Заниматься онлайн',
        'Курс без сети в ZIP',
        'English title',
        'English program',
        'Размер ZIP в байтах',
        'После распаковки в байтах',
        'SHA-256 ZIP',
      ],
      ...academySets.map((s) => {
        const p = academyPaths[s.id];
        return [
          s.title,
          s.level,
          p.weeks,
          p.stages.length,
          p.result,
          schoolUrl(setLink(s.id)),
          courseUrl(s.id),
          englishPrograms[s.id].title,
          schoolUrl('/en' + setLink(s.id)),
          courseData(s.id).size,
          courseData(s.id).unpacked,
          courseData(s.id).sha256,
        ];
      }),
    ]),
  };
}
