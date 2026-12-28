// Related titles for cross-links between lessons, tools, and the library.
import { allLessons as lessons } from '../src/data/studies';
import { packs, packPath } from '../src/data/packs';
import { paths } from '../src/data/paths';
import { guides, guidePath } from '../src/data/guides';
import { tools } from '../src/data/tools';
import { referencePages } from '../src/data/reference';
import { editions, sku, bookForProduct } from '../src/data/catalog';
import { bookPath, readPath } from '../src/data/presentation';

export type Resource = { path: string; title: string; category: string; any: string[]; product: string };
const related: Record<string, string[]> = {
  '/en/capo/': ['p11', 'p03', 'harmony'],
  '/tools/chord-finder/': ['p12', 'p06', 'notes', 'p09', 'p10', 'p16', 'p17', 'p20'],
  '/tools/chord-builder/': ['p06', 'p12', 'harmony', 'p09', 'p10', 'p16', 'p17', 'p20'],
  '/tools/scales/': ['p11', 'harmony', 'p03', 'p08', 'p09', 'p13', 'p14', 'p17'],
  '/tools/rhythm/': ['p07', 'rhythm', 'p22', 'p14', 'p17', 'p21'],
  '/tools/intervals/': ['p04', 'p05', 'notes', 'p08', 'p09', 'p13', 'p14', 'p20'],
  '/tools/metronome/': [
    'p07',
    'rhythm',
    'p22',
    'p19',
    'p18',
    'p08',
    'p09',
    'p10',
    'p13',
    'p14',
    'p16',
    'p17',
    'p21',
  ],
  '/tools/capo-calculator/': ['p11', 'p03', 'harmony'],
  '/tools/circle-of-fifths/': ['p03', 'p11', 'harmony', 'p08', 'p10', 'p13', 'p16', 'p17'],
  '/diagnostic/': ['harmony', 'p04', 'p15', 'notes', 'p21'],
  '/challenges/': ['p15', 'p19', 'p18', 'harmony', 'p14', 'p17', 'p21'],
  '/theory/': [
    'harmony',
    'p03',
    'p04',
    'p06',
    'p11',
    'p12',
    'p08',
    'p09',
    'p10',
    'p13',
    'p14',
    'p16',
    'p17',
    'p20',
  ],
  '/theory/intervals/': ['p04', 'notes', 'p08', 'p09', 'p13', 'p14'],
  '/theory/note-duration/': ['p07', 'p22', 'rhythm', 'p21'],
  '/notes/guitar-fretboard/': ['p05', 'notes', 'p09', 'p14', 'p20'],
  '/chords/am/': ['p06', 'notes', 'harmony', 'p08', 'p09', 'p20'],
  '/chords/am7/': ['p12', 'p06', 'harmony', 'p10', 'p16', 'p17', 'p20'],
  '/chords/cadd9/': ['p12', 'p06', 'harmony', 'p16', 'p20'],
  '/chords/fmaj7/': ['p12', 'harmony', 'p10', 'p16', 'p17', 'p20'],
  '/scales/a-minor/': ['p11', 'p03', 'harmony', 'p08', 'p13', 'p14'],
  '/scales/c-major/': ['p11', 'p03', 'harmony', 'p08', 'p09', 'p10', 'p13'],
  '/gear/': ['cables', 'pedals', 'amps', 'processors', 'guitars'],
  '/learn/start/': ['hands', 'level-0', 'sound', 'guitars'],
  '/learn/noty/': ['p05', 'notes', 'p09', 'p21'],
  '/learn/akkordy/': ['p06', 'p12', 'notes', 'p09', 'p10', 'p20'],
  '/learn/gammy/': ['p11', 'p03', 'harmony', 'p08', 'p09', 'p13', 'p14'],
  '/learn/garmoniya/': ['p03', 'harmony', 'p15', 'p10', 'p16', 'p17'],
};
export function publishingInfo(id: string) {
  const b = bookForProduct(id);
  if (b) return { id, title: b.title, href: bookPath(b), goal: b.summary };
  const p = packs.find((item) => item.id === id);
  if (!p) throw Error('Нет издания для ' + id);
  return { id, title: p.title, href: packPath(p), goal: p.description };
}
function resource(
  path: string,
  title: string,
  category: string,
  any = related[path],
  product = any?.[0],
): Resource {
  if (!product || !any?.length) throw Error('Нет связанных материалов для ' + path);
  publishingInfo(product);
  return { path, title, category, any, product };
}
const guideIds: Record<string, string> = {
  'noty-na-grife': 'p05',
  'pochemu-fmaj7': 'p12',
  'kak-chitat-taby': 'p22',
  'vosmye-i-chetverti': 'p07',
  'kak-postroit-akkord': 'p06',
  'chistaya-kvinta': 'p04',
  'gamma-lya-minor': 'p11',
  'kak-rabotaet-kapodastr': 'p11',
  'mazhor-i-minor': 'p15',
  'akkord-po-notam': 'p06',
};
import {
  rigBooks,
  stringBooks,
  tunerBooks,
  drillBooks,
  harmonyBooks,
  bandBooks,
  studioBooks,
} from '../src/school/related';
const soundBooks = ['guitars', 'cables', 'amps', 'pedals', 'processors', 'sound', 'p25', 'p45', 'p46', 'p48'];
const available = (ids: string[]) => ids.filter((id) => !/^p\d/.test(id) || !!bookForProduct(id));
export const resources = [
  resource('/school/band/', 'Игра с группой', 'Этюды, минусовки и импровизация', available(bandBooks)),
  resource('/school/studio/', 'Моя студия', 'Авторская пьеса и сведение', available(studioBooks)),
  resource('/school/tuner/', 'Тюнер и точность ноты', 'Настройка и интонация', available(tunerBooks)),
  resource('/school/drills/', 'Ритм и слух', 'Диктанты и оценка ритма', available(drillBooks)),
  resource(
    '/school/harmony/',
    'Мастерская гармонии',
    'Свои аккордовые последовательности',
    available(harmonyBooks),
  ),
  resource(
    '/school/parts/',
    'Устройство гитары в 3D',
    'Разборная электрогитара',
    available(['guitars', 'p01', 'p24', 'p25', 'p49', 'p79']),
  ),
  resource('/school/compare/', 'Библиотека тембров', 'Сравнение на одной фразе', available(soundBooks)),
  resource('/school/chain/', 'Конструктор оборудования', 'Проверка схемы и кабелей', available(soundBooks)),
  resource('/school/sound/', 'Практикум гитарного звука', 'Уроки и подбор оборудования', available(soundBooks)),
  resource('/school/setup/', 'Симулятор настройки', 'Мензура, высота и прогиб', available(stringBooks)),
  resource('/school/strings/', 'Лаборатория струны', 'Физика звука и выбор струн', available(stringBooks)),
  resource('/school/rig/', 'Лаборатория эффектов', 'Педалборд и сравнение тембров', available(rigBooks)),
  ...lessons.map((l) =>
    resource(l.href, l.title, 'Урок ' + ('number' in l ? l.number : l.position), [l.id], l.topic.id),
  ),
  ...guides.map((g) => resource(guidePath(g), g.title, 'Разбор', [guideIds[g.slug], g.lesson])),
  ...editions.map((b) => resource(readPath(b), b.title, 'Читалка', [sku(b)])),
  ...paths.map((p) => resource('/learn/' + p.slug + '/', p.title, 'Маршрут')),
  ...[...tools.slice(1), ...referencePages].map((t) =>
    resource(t.href, t.title, t.href.startsWith('/tools/') ? 'Тренажёр' : 'Практика'),
  ),
  resource('/en/capo/', 'Capo calculator', 'Тренажёр на английском'),
  resource('/gear/', 'Гитары и оборудование', 'Четыре схемы подключения'),
];
export const resourcesByRoute = new Map(resources.map((x) => [x.path, x]));
if (resourcesByRoute.size !== resources.length) throw Error('Две страницы с одинаковым путём');
