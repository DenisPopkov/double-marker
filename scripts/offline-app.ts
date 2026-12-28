import { createHash } from 'node:crypto';
import { glob, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

export async function offlineApp(stage: string, base='') {
  const home = '/school/offline/';
  const files = new Map<string, string>();
  for await (const path of glob(join(stage, '_astro', '**/*.{mjs,js,css}'))) {
    const key = basename(path);
    if (files.has(key)) throw Error('Повтор пути ' + key);
    files.set(key, '/_astro/' + key);
  }
  const allow = new Set([
    home,
    '/mark.svg',
    '/app.webmanifest',
    '/school-icon-180.png',
    '/school-icon-192.png',
    '/school-icon-512.png',
    '/assets/grain.webp',
    '/assets/paper.webp',
    ...['plex-mono', 'golos', 'oswald', 'alumni', 'caveat'].map((f) => '/fonts/' + f + '.woff2'),
  ]);
  const digest = createHash('sha256');
  for (const url of allow) {
    if (
      !/^\/(school\/offline\/|mark\.svg|app\.webmanifest|school-icon-(180|192|512)\.png|assets\/(paper|grain)\.webp|fonts\/[\w-]+\.woff2|_astro\/[\w.$-]+\.(m?js|css))$/.test(
        url,
      )
    )
      throw Error('Путь вне оболочки ' + url);
    const bytes = await readFile(join(stage, url === home ? home + 'index.html' : url));
    digest.update(url).update(bytes);
    if (url !== home && !url.startsWith('/_astro/')) continue;
    const text = bytes.toString('utf8');
    for (const [, key] of text.matchAll(/([\w.$-]+\.(?:m?js|css))\b/g)) {
      const entry = files.get(key);
      if (entry) allow.add(entry);
    }
  }
  if (![...allow].some((s) => s.startsWith('/_astro/Offline.'))) throw Error('Клиент офлайн-полки не найден.');
  const source = await readFile('scripts/offline-worker.js', 'utf8');
  const revision = digest.update(source).digest('hex').slice(0, 16);
  const marker = /\/\*PUBLIC_SHELL\*\/\s*\[\s*\]/;
  if (!marker.test(source) || !source.includes('__REVISION__'))
    throw Error('Не найдена точка вставки файлов приложения.');
  const script = source
    .replace("'/school/offline/'",JSON.stringify(base+home))
    .replace('__REVISION__', revision)
    .replace(marker, () => JSON.stringify([...allow].sort().map(file=>base+file)));
  await writeFile(join(stage, home, 'sw.js'), script);
  console.log('Файлов в оболочке приложения', allow.size);
}
