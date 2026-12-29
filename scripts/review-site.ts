import { existsSync } from 'node:fs';
import { safari } from './review/safari';
import { mkdtemp, readFile, rename, rm, writeFile, mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { unzipSync, zipSync, strToU8 } from 'fflate';
import { serveLibrary } from '../tests/support/library';
import { ledger } from './review/catalog';
import { screenshots } from './review/views';
import { labels, sizes } from './review/labels';
import { gallery } from './review/gallery';
import { counted, shelfLine } from './review/titles';
import { guide } from './review/directory';

// Explicit manifest. Never walk the project, test output, browser profile,
// upload directories or private files when writing the review.
const files: Record<string, Uint8Array> = {};
const safe =
  /^(?:(?:review|videos)\.md|catalog\.csv|index\.html|safari\/1170-[a-z]+\.webp|after\/(?:390|768|1440)\/[a-zA-Z0-9]+\.webp)$/;
function add(path: string, data: Uint8Array) {
  if (files[path] || !safe.test(path) || !data.length) throw Error('Проверьте файл обзора ' + path);
  if (path.endsWith('.webp') && (data.length < 2000 || Buffer.from(data.subarray(8, 12)).toString() !== 'WEBP'))
    throw Error('Пустой снимок ' + path);
  files[path] = data;
}
const port = 4388;
const server = await serveLibrary(port);
try {
  add('catalog.csv', strToU8(await ledger()));
  await screenshots(server.cfg.site, add);
} finally {
  await server.close();
}
for (const [w] of sizes)
  for (const id in labels) if (!files['after/' + w + '/' + id + '.webp']) throw Error('Пропущен экран ' + id);
for (const [, key] of safari) {
  const file = '1170-' + key + '.webp';
  const path = join('docs/academy/safari', file);
  if (existsSync(path)) add('safari/' + file, await readFile(path));
}
const ios = Object.keys(files).some((name) => name.startsWith('safari/'));
const counts = shelfLine();
const text = await readFile('docs/academy/review.md', 'utf8');
const row: Record<string, number | string> = {
  ...counts,
  gallery: '[галерее](index.html)',
  catalog: '[реестре](catalog.csv)',
  devices: ios ? ' Дополнительно включены снимки из Safari на симуляторе iPhone.' : '',
  images: counted(Object.keys(files).length - 1, 'снимок', 'снимка', 'снимков'),
  practice: counted(counts.sheets, 'практический лист', 'практических листа', 'практических листов'),
  quiz: counted(counts.questions, 'вопрос', 'вопроса', 'вопросов'),
  audio: counted(counts.tracks, 'файл WAV', 'файла WAV', 'файлов WAV'),
  guide: guide(),
  widths: sizes.length,
};
add(
  'review.md',
  strToU8(
    text.replace(/{{([a-z]+)}}/gi, (_, name) => {
      if (!(name in row)) throw Error(name);
      const value = row[name];
      return typeof value === 'number' ? value.toLocaleString('ru-RU') : value;
    }),
  ),
);
add(
  'videos.md',
  strToU8(
    (await readFile('docs/academy/video-guide.md', 'utf8')) +
      '\n\n' +
      (await readFile('docs/stage5/videos.md', 'utf8')),
  ),
);
// Every exported file must be reachable offline, with one tile per screenshot.
const frames = new Map<string, { width: number; height: number }>();
for (const [path, data] of Object.entries(files)) {
  if (!path.endsWith('.webp')) continue;
  const info = await sharp(data).metadata();
  const expectedWidth = Number(path.split('/')[1].split('-')[0]);
  if (
    info.format !== 'webp' ||
    info.width !== expectedWidth ||
    !info.height ||
    (path.startsWith('safari/') && info.height !== 2532) ||
    info.height < 60 ||
    (info.pages ?? 1) !== 1 ||
    info.exif ||
    info.xmp ||
    info.iptc
  )
    throw Error('Проверьте размеры и метаданные ' + path);
  frames.set(path, { width: info.width, height: info.height });
}
const index = gallery(frames);
const pending = new Set(Object.keys(files));
for (const [, href] of index.matchAll(/href="([^"]+)"/g)) {
  if (href.startsWith('#')) {
    if (!index.includes('id="' + href.slice(1) + '"')) throw Error('Нет раздела ' + href);
  } else if (!pending.delete(href)) throw Error('Лишняя или повторная ссылка ' + href);
}
if (pending.size || index.includes('undefined') || /(?:src|href)="(?:https?:|\/\/)/.test(index))
  throw Error('Проверьте содержимое галереи ' + [...pending].join(', '));
add('index.html', strToU8(index));
for (const [path, data] of Object.entries(files))
  if (
    !path.endsWith('.webp') &&
    /₽|оплатить|восстановить покупк|сумма заказа|корзина|оформить заказ/i.test(Buffer.from(data).toString())
  )
    throw Error('Проверьте текст ' + path);
const zip = zipSync(files, { level: 0 });
const checked = unzipSync(zip);
if (Object.keys(checked).length !== Object.keys(files).length) throw Error('Неполная выгрузка');
for (const [file, data] of Object.entries(checked)) {
  if (!files[file] || !Buffer.from(data).equals(files[file])) throw Error('Ошибка контроля архива');
}
// Keep previous files until their replacements have all been produced and
// verified. Never delete extra files the owner added to the unpacked view.
await mkdir('.work', { recursive: true });
const staging = await mkdtemp('.work/review-');
try {
  for (const [name, data] of Object.entries(files)) {
    const path = join(staging, name);
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    await writeFile(path, data, { mode: 0o600 });
  }
  await writeFile(join(staging, 'site-review.zip'), zip, { mode: 0o600 });
  for (const name of Object.keys(files)) {
    const next = join('site-review', name);
    await mkdir(dirname(next), { recursive: true, mode: 0o700 });
    await rename(join(staging, name), next);
  }
  await rename(join(staging, 'site-review.zip'), 'site-review.zip');
} finally {
  await rm(staging, { recursive: true, force: true });
}
console.log(
  'site-review.zip · ' +
    row.images +
    ' · ' +
    counts.count +
    ' изданий · ' +
    Math.round(zip.byteLength / 1048576) +
    ' МБ',
);
