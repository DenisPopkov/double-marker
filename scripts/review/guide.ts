import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { strict as assert } from 'node:assert';
import { readFile, mkdir, rename, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { strToU8, zipSync, unzipSync } from 'fflate';
import sharp from 'sharp';
import { gallery } from './gallery';
import { labels, sizes } from './labels';
import { onlineIndex } from './online';

// Only the named, generated Chromium views go into the portable guide. Local
// Safari captures and the local copy of the catalog stay on the owner's Mac.
const expected = new Set(
  sizes.flatMap(([w]) => Object.keys(labels).map((id) => 'after/' + w + '/' + id + '.webp')),
);
const files = unzipSync(await readFile('site-review.zip'), {
  filter: ({ name }) => expected.has(name),
});
const frames = new Map<string, { width: number; height: number }>();
for (const path of expected) {
  const data = files[path];
  assert(data?.length > 2000, path);
  const meta = await sharp(data).metadata();
  assert(
    meta.format === 'webp' &&
      meta.width === Number(path.split('/')[1]) &&
      meta.height >= 60 &&
      (meta.pages ?? 1) === 1 &&
      !meta.exif &&
      !meta.xmp &&
      !meta.iptc,
    path,
  );
  frames.set(path, { width: meta.width, height: meta.height });
}
const root = 'https://github.com/DenisPopkov/double-marker/blob/main/';
const guide = (await readFile('docs/academy/README.md', 'utf8'))
  .replaceAll('../screenshots/academy.webp', 'after/1440/pathway.webp')
  .replaceAll('../screenshots/technique-films.webp', 'after/1440/firstClass.webp')
  .replace(/\]\((?!https:|after\/)([^)]+)\)/g, (_, path) => {
    const to = new URL(path, root + 'docs/academy/').href;
    assert(to.startsWith(root), path);
    return '](' + to + ')';
  });
const videos = await readFile('docs/academy/video-guide.md', 'utf8');
const csv = onlineIndex();
const index = gallery(frames, true);
const sections = Array.from(index.matchAll(/\sid="([^"]+)"/g), (m) => m[1]);
assert.equal(new Set(sections).size, sections.length);
const renderer = await createMarkdownProcessor({ gfm: true, smartypants: false, syntaxHighlight: false });
async function article(title: string, markdown: string) {
  const { code } = await renderer.render(markdown);
  assert(!/<(?:script|style|iframe|link|form|video|object|embed)\b|\son[a-z]+=/i.test(code));
  for (const [, href] of code.matchAll(/href="([^"]+)"/g))
    assert(href.startsWith(root) || href.startsWith('https://denispopkov.github.io/double-marker/'), href);
  for (const [, src] of code.matchAll(/src="([^"]+)"/g)) assert(frames.has(src), src);
  return `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src 'self' file:;style-src 'unsafe-inline';base-uri 'none'"><title>${title} · Двойная метка</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#171715;background:#f6f0e2;font:18px/1.55 -apple-system,BlinkMacSystemFont,Arial,sans-serif}
nav{background:#171715;color:#ffdc23}nav div,main{max-width:58rem;margin:auto;padding:18px max(16px,4vw)}nav div{display:flex;gap:12px 24px;flex-wrap:wrap}nav a{color:inherit}
h1,h2{line-height:1.06;letter-spacing:-.04em}h1{font-size:clamp(40px,6vw,78px)}h2{font-size:clamp(30px,4vw,46px);margin-top:1.6em;border-top:3px solid;padding-top:.5em}a{color:#143d9f;font-weight:650;text-underline-offset:.18em}a:focus-visible{outline:3px solid currentColor;outline-offset:4px}img{display:block;width:100%;margin:2em auto;border:1px solid #171715}
table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{text-align:left;vertical-align:top;padding:14px;overflow-wrap:anywhere;border-bottom:1px solid #a59e93}th{color:#ffdc23;background:#171715}td:first-child,th:first-child{width:3.2em;text-align:center;font-variant-numeric:tabular-nums}th:nth-child(2){width:31%}tbody tr:nth-child(even){background:#ece5d6}
@media(max-width:620px){body{font-size:16px}table,tbody,td{display:block}thead{position:absolute;clip-path:inset(100%);width:1px;height:1px;overflow:hidden}tr{display:grid;grid-template-columns:3em minmax(0,1fr);padding:16px 4px;border-bottom:1px solid #948c80}td{border:0;padding:0}td:first-child{font-weight:700;width:2em;background:#ffdc23;grid-row:span 2;align-self:start}td:nth-child(2){font-weight:700}td:last-child{grid-column:2;margin-top:6px}}
@media print{nav{display:none}body{background:white;font-size:11pt}tr{break-inside:avoid}th{color:black;background:white}img{max-height:18cm;object-fit:contain}}
</style>
<nav><div><a href="index.html">← К галерее</a><a href="review.html">40 способов заниматься</a><a href="videos.html">О видео</a></div></nav><main>${code}</main></html>`;
}
const text = {
  ...csv,
  'index.html': index,
  'review.html': await article('40 способов заниматься', guide),
  'videos.html': await article('О видео', videos.split('## Внешние материалы')[0]),
};
for (const [file, src] of Object.entries(text)) {
  assert(
    !/localhost|127\.0\.0\.1|\/Users\/|file:\/\/|(?:^|\s)₽|оформить заказ|восстановить покупк|{{\w+}}/i.test(
      src,
    ),
    file,
  );
  files[file] = strToU8(src);
}
const links = new Set(Object.keys(files));
links.delete('index.html');
for (const [, href] of index.matchAll(/href="([^"]+)"/g)) {
  if (href.startsWith('#')) assert(sections.includes(href.slice(1)), href);
  else if (href.startsWith('https://'))
    assert(href.startsWith('https://denispopkov.github.io/double-marker/'), href);
  else assert(links.delete(href), href);
}
assert.deepEqual([...links], []);
for (const [, src] of index.matchAll(/src="([^"]+)"/g)) assert(frames.has(src), src);
for (const [, src] of guide.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) assert(frames.has(src), src);
const zip = zipSync(files, { level: 0 });
const check = unzipSync(zip);
assert.equal(Object.keys(check).length, Object.keys(files).length);
for (const [k, v] of Object.entries(files)) assert(Buffer.from(v).equals(check[k]), k);
await mkdir('private', { recursive: true });
const final = join('private', 'DoubleMarker-Guide.zip'),
  tmp = final + '.' + process.pid + '.tmp';
try {
  await writeFile(tmp, zip, { flag: 'wx' });
  await rename(tmp, final);
} finally {
  await rm(tmp, { force: true });
}
console.log(final, frames.size, 'снимков ·', zip.length, 'байт');
