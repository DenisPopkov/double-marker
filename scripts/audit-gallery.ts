import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { routes, schoolScreens } from '../tests/browser/pages';

interface Shot {
  route: string;
  file: string;
  fmt: 'mobile' | 'desktop';
  title: string;
  resultHeight: number;
}
export async function buildGallery() {
  const dir = 'docs/audit/';
  const { results, errors } = JSON.parse(await readFile(dir + 'after.json', 'utf8')) as {
    results: Shot[];
    errors: string[];
  };
  const all = [...new Set([...routes, ...schoolScreens.keys()])].sort((a, b) =>
    a === '/' ? -1 : b === '/' ? 1 : a.localeCompare(b),
  );
  if (errors.length || results.length !== 2 * all.length) throw Error('Неполная проверка страниц');
  const index = all.map((route) => {
    function find(fmt: Shot['fmt']) {
      const item = results.find((row) => row.route === route && row.fmt === fmt);
      if (!item || !/^[-a-z0-9]+\.(?:webp|jpg)$/i.test(item.file) || !existsSync(dir + 'after/' + item.file))
        throw Error('Проверьте снимок ' + route + ' · ' + fmt);
      return { file: item.file, height: item.resultHeight };
    }
    const desktop = find('desktop'),
      mobile = find('mobile');
    return {
      route,
      title: results.find((r) => r.route === route)!.title.replace(/ [·—] Двойная метка$/, ''),
      desktop,
      mobile,
    };
  });
  const template = await readFile('scripts/audit-page.html', 'utf8');
  await writeFile(
    dir + 'index.html',
    template
      .replace('@@after@@', String(results.length))
      .replace('@@data@@', JSON.stringify(index).replaceAll('<', '\\u003c')),
  );
}
