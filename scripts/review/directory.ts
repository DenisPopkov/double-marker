import { academySets, setLink } from '../../src/data/academy-sets';
import { academyPaths } from '../../src/data/academy-paths';
import { schoolIndex } from '../../src/school/directory';
import { editions, bookForProduct } from '../../src/data/catalog';
import { packs, packPath, workbookPages } from '../../src/data/packs';
import { bookPath } from '../../src/data/presentation';
import { levelText } from '../../src/data/shelf';
import { counted } from './titles';

interface Section {
  title: string;
  rows: { title: string; description: string; href: string }[];
}
export function directory(): Section[] {
  return [
    {
      title: 'Программы',
      rows: academySets.map((s) => {
        const route = academyPaths[s.id];
        const ids = s.parts.map((k) => bookForProduct(k)?.id ?? packs.find((p) => p.id === k)?.number);
        if (ids.some((id) => !id)) throw Error('Проверьте программу ' + s.id);
        return {
          title: s.title,
          description: [
            s.level,
            counted(route.weeks, 'неделя', 'недели', 'недель'),
            counted(route.stages.length, 'этап', 'этапа', 'этапов'),
            route.result.replace(/\.$/, ''),
            ids.join(', '),
          ].join(' · '),
          href: setLink(s.id),
        };
      }),
    },
    {
      title: 'Школа и инструменты',
      rows: schoolIndex.map(({ title, caption, href }) => ({ title, description: caption, href })),
    },
    {
      title: 'Книги',
      rows: editions.map((b) => ({
        title: b.id + ' · ' + b.title,
        description: levelText(b.level) + ' · ' + b.pages + ' стр. · ' + b.facts!.goal,
        href: bookPath(b),
      })),
    },
    {
      title: 'Тетради',
      rows: packs.map((p) => ({
        title: p.number + ' · ' + p.title,
        description:
          workbookPages(p) +
          ' стр. · ' +
          counted(p.items.length, 'урок', 'урока', 'уроков') +
          ' · ' +
          p.description,
        href: packPath(p),
      })),
    },
  ];
}
export function guide() {
  return directory()
    .map((group) =>
      [
        '### ' + group.title,
        '',
        '| Материал | Содержание | На сайте |',
        '| --- | --- | --- |',
        ...group.rows.map(
          (x) =>
            '| ' +
            [x.title, x.description, '[Перейти](http://localhost:4321' + x.href + ')']
              .map((c) => c.replaceAll('|', '\\|'))
              .join(' | ') +
            ' |',
        ),
      ].join('\n'),
    )
    .join('\n\n');
}
