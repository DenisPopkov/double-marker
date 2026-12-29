import { materials } from '../server/school/english/files';
import { listeningBundle } from './listening/archive';
import { earPacket } from '../src/data/ear-packet';
import { offlineApp } from './offline-app';
import { announcement, checkFreeText } from './content-check';
import { existsSync } from 'node:fs';
import { checkRelease } from './check-release';
import { editions, sku } from '../src/data/catalog';
import { inStart } from '../src/academy/model';
import { glob, readFile, writeFile, rm, rename } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { allowRobots, canIndex, origin, meta, privateSections } from '../src/config/seo';
import { makePoster } from './share';
import { packs } from '../src/data/packs';
import { PDFDocument } from 'pdf-lib';
import { monthFile, monthSheets } from '../src/data/month-book';
const decode = (s: string) => s.replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&quot;', '"');
const titles = new Set(),
  desc = new Set(),
  images = new Set();
const paths: string[] = [];
const env: Record<string, string | undefined> = {
  ...(existsSync('.env') ? parseEnv(await readFile('.env', 'utf8')) : {}),
  ...process.env,
};
const secrets = [
  'TOKEN_SECRET',
  'DATABASE_URL',
  'POSTGRES_PASSWORD',
  'YOOKASSA_SECRET_KEY',
  'MAIL_PASSWORD',
  'MARKETING_SECRET',
  'TELEGRAM_BOT_TOKEN',
  'VK_ACCESS_TOKEN',
  'MARKETING_VK_TOKEN',
  'MARKETING_MAX_TOKEN',
  'COURSE_SMTP_PASSWORD',
]
  .map((k) => env[k])
  .filter((v): v is string => !!v && v.length >= 8);
await checkRelease(origin.startsWith('https://') ? origin : undefined);
const staged = '.work/press-build/';
const previews = new Set(
  [...packs.map((p) => p.id), ...editions.filter((b) => !inStart(b.id)).map(sku)].map(
    (id) => 'previews/' + id + '.pdf',
  ),
);
const full = new Map(editions.filter((b) => inStart(b.id)).map((b) => ['samples/' + b.id + '.pdf', b.pages]));
if (full.size !== 2) throw Error('Неверный состав Старта');
full.set(monthFile.slice(1), monthSheets);
full.set(earPacket.sheets.slice(1), earPacket.tasks);
full.set(earPacket.answers.slice(1), earPacket.tasks);
// Permit only the generated classroom scores and recordings in this public directory.
const practiceFiles = new Map(materials().files);
for await (const source of glob(staged + '**/*', { exclude: [staged + 'share/*'] })) {
  const file = 'dist/' + source.slice(staged.length);
  if (file.startsWith('dist/en/practice/')) {
    const name = file.slice('dist/en/practice/'.length);
    const expected = practiceFiles.get(name);
    if (!expected || !(await readFile(source)).equals(Buffer.from(await expected.arrayBuffer())))
      throw Error('Неизвестный или изменённый материал ' + file);
    practiceFiles.delete(name);
    continue;
  }
  if (/\.(?:map|zip|wav|sql|env|pem|log|key)$|^dist\/(?:private|server|workbooks|admin|api)\//.test(file))
    throw Error('Лишний файл в dist');
  if (/^dist\/previews\/[^/]+\//.test(file) && !/^dist\/previews\/[a-z0-9-]+\/(?:cover|1|2)\.webp$/.test(file))
    throw Error('Лишняя страница образца ' + file);
  if (file.endsWith('.pdf')) {
    const path = file.slice(5);
    const expected = full.get(path) ?? (previews.delete(path) ? 2 : 0);
    full.delete(path);
    const pdf = await readFile(source);
    const doc = await PDFDocument.load(pdf);
    const count = doc.getPageCount();
    if (path.startsWith('previews/')) {
      const stream = pdf.toString('latin1');
      if (
        (stream.match(/\/Subtype \/Image\b/g)?.length ?? 0) !== 2 ||
        /\/(?:FontFile\d*|EmbeddedFiles|JavaScript)\b/.test(stream) ||
        doc.getPages().some((sheet) => sheet.node.Annots()?.size())
      )
        throw Error('Образец должен содержать только два изображения ' + file);
    }
    if (!expected || count !== expected) throw Error('Недопустимый публичный PDF ' + file);
  }
  if (!/\.(?:html|js|css|json|svg|xml|txt)$/.test(file)) continue;
  const raw = await readFile(source, 'utf8');
  if (!file.endsWith('.css')) {
    const decoded = decode(raw)
      .replace(/\\u([\da-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      .replace(/&#(\d{1,6});/g, (_, n) => String.fromCodePoint(Number(n)));
    checkFreeText(decoded, file);
    if (announcement(decoded)) throw Error('Анонс в ' + file);
  }
  if (
    secrets.some((key) => raw.includes(key)) ||
    /PRIVATE_STORAGE_PATH|YOOKASSA_SECRET_KEY|private\/workbooks\/|postgresql:\/\/[^/]+@/.test(raw)
  )
    throw Error('Проверьте публичную сборку ' + file);
  if (!file.endsWith('.html')) continue;
  const path = '/' + file.slice(5).replace(/index\.html$/, '');
  const title = decode(raw.match(/<title>([^<]*)<\/title>/)?.[1] || '');
  const description = raw.match(/name="description" content="([^"]*)"/)?.[1];
  if (!title || !description || titles.has(title) || desc.has(description))
    throw Error('Отсутствует или повторяется метаинформация ' + file);
  titles.add(title);
  desc.add(description);
  const info = meta(path, title, description);
  if (
    !raw.includes('rel="canonical" href="' + origin + path + '"') ||
    !raw.includes('property="og:image" content="' + info.image + '"') ||
    images.has(info.image)
  )
    throw Error('Canonical или OG ' + file);
  images.add(info.image);
  if (canIndex(path)) {
    const schema = JSON.parse(raw.match(/application\/ld\+json"[^>]*>([^<]+)<\/script>/)?.[1] || 'null');
    if (!schema?.['@graph']?.some((s: { url: string }) => s.url === origin + path))
      throw Error('Schema ' + path);
    paths.push(path);
  }
  if (!info.indexable && !raw.includes('noindex, nofollow')) throw Error('Закрыть индексацию ' + file);
  await makePoster(staged.slice(0, -1) + new URL(info.image).pathname, path, title);
}
const urls = paths
  .sort()
  .map((p) => '  <url><loc>' + origin + p + '</loc></url>')
  .join('\n');
await writeFile(
  staged + 'sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls +
    '\n</urlset>\n',
);
await writeFile(
  staged + 'robots.txt',
  'User-agent: *\n' +
    (allowRobots
      ? privateSections.map((v) => 'Disallow: /' + v).join('\n') + '\nSitemap: ' + origin + '/sitemap.xml'
      : 'Disallow: /') +
    '\n',
);
if (practiceFiles.size) throw Error('Неполный комплект материалов на английском');
if (previews.size || full.size) throw Error('Не все образцы на месте');
await writeFile(staged.slice(0, -1) + earPacket.file, await listeningBundle());
await offlineApp(staged);
{
  const src = staged.slice(0, -1),
    dst = 'dist';
  const old = src + '.previous';
  await rm(old, { force: true, recursive: true });
  if (existsSync(dst)) await rename(dst, old);
  try {
    await rename(src, dst);
  } catch (err) {
    if (existsSync(old)) await rename(old, dst);
    throw err;
  }
  await rm(old, { force: true, recursive: true });
}
console.log(
  'Страниц и карточек для ссылок',
  titles.size,
  '· в sitemap',
  paths.length,
  '· индексация',
  allowRobots ? 'разрешена' : 'закрыта',
);
