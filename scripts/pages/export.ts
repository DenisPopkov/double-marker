import { leftFiles } from '../../src/school/orientation/editions';
import { compactPDF } from '../pdfs/compact';
import { copyFile, cp, glob, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { strict as assert } from 'node:assert';
import { publishBooks } from './publish-books';
import { bundle } from './bundle';
import { listeningBundle } from '../listening/archive';
import { earPacket } from '../../src/data/ear-packet';
import { offlineApp } from '../offline-app';
import { makePoster } from '../share';
import { mapSiteUrl } from '../../src/lib/host';
import { formatIndex } from '../../server/materials';
import { bookForProduct } from '../../src/data/catalog';
import { sourcePDF } from '../pdfs/shelf';
import { doctorCases } from '../../server/school/doctor-data';
import { doctorWav } from '../../server/school/doctor-audio';
import { listeningSample } from '../../server/school/audition';
import { playExample } from '../../server/press/audio';
import { videoLessons } from '../../src/data/studies';
import { demos } from '../../server/school/demos';

const stage = '.work/pages';
const base = process.env.PUBLIC_PAGES_BASE!;
const release = process.env.PUBLIC_RELEASE!;
const site = process.env.PUBLIC_SITE_URL! + base;
assert(base && release && site.startsWith('https://'));
const link = (path: string) =>
  mapSiteUrl(
    path,
    base,
    release,
    process.env.PUBLIC_VOLUMES,
    process.env.PUBLIC_STUDIES,
    process.env.PUBLIC_WORKBOOKS,
  );
const css = (s: string) =>
  s.replace(/url\((["']?)(\/[^)"']+)\1\)/g, (_, q, path) => 'url(' + q + link(path) + q + ')');
const astro = (s: string) => s.replace(/(["'\x60(])\/_astro\//g, '$1' + base + '/_astro/');
function html(s: string) {
  return css(astro(s))
    .replace(
      /(\s(?:href|src|action|poster|component-url|renderer-url|data-(?:src|href))=["'])(\/[^"']*)(["'])/gi,
      (_m, attr, url, end) => attr + link(url) + end,
    )
    .replace(
      /(\s(?:imagesrcset|srcset)=")([^"]+)"/gi,
      (_m, attr, set) =>
        attr +
        set.replace(/(^|,\s*)(\/[\w./_-]+)/g, (_: string, before: string, url: string) => before + link(url)) +
        '"',
    );
}
async function emit(path: string, data: Uint8Array | string) {
  const file = join(stage, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, data);
}
async function copy(from: string, path: string) {
  const file = join(stage, path);
  await mkdir(dirname(file), { recursive: true });
  await copyFile(from, file);
}
await rm(stage, { recursive: true, force: true });
// Free editions already include the exact PDFs in api/editions. Keep the
// lightweight page previews for zoom, and avoid unused sample PDFs on Pages.
await cp('.work/press-build', stage, {
  recursive: true,
  filter: (from) => !/(?:^|\/)(?:previews|samples)\/[^/]+\.pdf$/i.test(from),
});
await emit('.nojekyll', '');
await emit('robots.txt', 'User-agent: *\nDisallow: /\n');
const manifest = JSON.parse(await readFile('public/app.webmanifest', 'utf8'), (_k, v) =>
  typeof v === 'string' ? link(v) : v,
);
await emit('app.webmanifest', JSON.stringify(manifest));
let pages = 0;
for await (const file of glob('**/*.{html,css,js,mjs}', { cwd: stage })) {
  const raw = await readFile(join(stage, file), 'utf8');
  if (file.endsWith('.html')) {
    pages++;
    assert(raw.includes('noindex, nofollow'), file);
    assert(
      !/\/(?:previews|samples)\/[^/"']+\.pdf/i.test(html(raw)),
      file + ' · ссылка на отсутствующий образец',
    );
    assert(raw.includes('rel="canonical" href="' + site + '/'), file);
    const image = raw.match(/property="og:image" content="([^"]+)"/)?.[1];
    if (image && (file === 'index.html' || !image.endsWith('/share/home.jpg'))) {
      assert(image.startsWith(site + '/share/'));
      const url = '/' + file.replace(/index\.html$/, '');
      const title = raw.match(/<title>([^<]+)<\/title>/)?.[1] || 'Двойная метка';
      await makePoster(join(stage, image.slice(site.length)), url, title);
    }
    await emit(file, html(raw));
  } else if (file.endsWith('.css')) await emit(file, css(raw));
  else if (file.startsWith('_astro/')) await emit(file, astro(raw));
}
assert(pages > 200);
await bundle(stage);
await publishBooks(stage);
await emit(earPacket.file.slice(1), await listeningBundle());
await offlineApp(stage, base);
for await (const file of glob('*/*.pcm', { cwd: 'server/press/instruments' }))
  await copy('server/press/instruments/' + file, 'instruments/' + file);
for (const { id, kind } of formatIndex) {
  const dir = 'api/editions/' + id + '/';
  if (kind === 'book') {
    const book = bookForProduct(id)!;
    const facts = book.facts!;
    assert.equal((await stat(sourcePDF(book))).size, facts.bytes);
    assert.equal((await stat('private/paper/' + id + '-print.pdf')).size, facts.paperBytes);
    const sizes = JSON.parse(process.env.PUBLIC_PDF_SIZES!)[book.id];
    const original = await compactPDF(sourcePDF(book));
    const printed = await compactPDF('private/paper/' + id + '-print.pdf');
    assert.deepEqual([original.length, printed.length], sizes);
    await emit(dir + 'book.pdf', original);
    await emit(dir + 'print.pdf', printed);
    const other = leftFiles(id);
    if (other)
      for (const [i, name] of ['left.pdf', 'left-print.pdf'].entries()) {
        const path: string = 'private/left/' + id + '-' + name;
        assert.equal((await stat(path)).size, other[i]);
        await copy(path, dir + name);
      }
    await copy('private/notebooks/' + id + '.pdf', dir + 'notebook.pdf');
    if (['p45', 'p46'].includes(id)) await copy('private/tracks/' + id + '.zip', dir + 'tracks.zip');
  } else {
    await copy('private/workbooks/' + id + '.pdf', dir + 'book.pdf');
    const other = leftFiles(id);
    if (other) {
      const file = 'private/left/' + id + '-left.pdf';
      assert.equal((await stat(file)).size, other[0]);
      await copy(file, dir + 'left.pdf');
    }
  }
  const sample = listeningSample(id);
  assert(sample, id);
  const { clip, timbre } = sample;
  await emit('api/school/sample/' + id + '.wav', playExample(clip, 'both', clip.bpm, 0, timbre));
}
for (const id of Object.keys(demos))
  await copy('private/demos/' + id + '.mp4', 'api/editions/' + id + '/demo.mp4');
for (const l of videoLessons) await copy('private/studies/' + l.number + '.mp4', l.video.slice(1));
for (const item of doctorCases) {
  if (item.audio)
    for (const side of ['a', 'b'])
      await emit(
        'api/school/doctor/' + item.id + '/' + side + '.wav',
        doctorWav(item.audio, side === 'a' ? 0 : 1),
      );
}
await copy('private/DoubleMarker-Practice.pdf', 'api/downloads/practice.pdf');
let total = 0;
for await (const file of glob('**/*', { cwd: stage })) {
  const f = await stat(join(stage, file));
  if (!f.isFile()) continue;
  assert(f.size < 100_000_000, file);
  total += f.size;
}
console.log(pages, 'страниц,', formatIndex.length, 'изданий,', total, 'байт');
assert(total < 1_000_000_000, 'Размер публикации превышает 1 ГБ');
