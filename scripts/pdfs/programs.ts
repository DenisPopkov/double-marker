import { readFile, writeFile, mkdir, rename, rm, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { zipSync, unzipSync, strToU8 } from 'fflate';
import { strict as assert } from 'node:assert';
import { academySets, type AcademySet } from '../../src/data/academy-sets';
import { bookForProduct } from '../../src/data/catalog';
import { inStart } from '../../src/academy/model';
import { programFor } from '../../server/school/programs';
import { files, catalog } from '../../server/workbook-files';
import { workbookEntries } from '../../server/workbook-zip';
import { countText } from '../../src/data/topics';
import { fileSize } from '../../src/lib/file-size';

const folder = 'private/programs';
const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const hash = (source: Uint8Array) => createHash('sha256').update(source).digest('hex');

function guide(set: AcademySet, pdfs: Map<string, { title: string; file: string }>, lessons: boolean) {
  const plan = programFor(set.id);
  const cards = plan.stages
    .map((stage, i) => {
      const entry = pdfs.get(stage.id)!;
      const page = bookForProduct(stage.id)!.facts!.starts![stage.chapter - 1];
      assert(page > 0 && entry);
      return (
        '<section><div class="line"><span>' +
        escape(stage.period) +
        '</span><label><input type="checkbox"> Выполнено</label></div>' +
        '<h2>' +
        String(i + 1).padStart(2, '0') +
        ' · ' +
        escape(stage.unit) +
        '</h2><p>' +
        escape(stage.work!.task) +
        '</p>' +
        '<div class="check"><strong>Самопроверка</strong><br>' +
        escape(stage.work!.pass) +
        '</div>' +
        '<a class="open" href="' +
        encodeURIComponent(entry.file) +
        '#page=' +
        page +
        '">' +
        escape(stage.book) +
        ' · Глава ' +
        stage.chapter +
        ' · с. ' +
        page +
        ' ↗</a></section>'
      );
    })
    .join('');
  const list = Array.from(
    pdfs,
    ([id, x]) =>
      '<li><a href="' +
      encodeURIComponent(x.file) +
      '">' +
      id.toUpperCase() +
      ' · ' +
      escape(x.title) +
      '</a></li>',
  ).join('');
  return (
    '<!doctype html><html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;">' +
    '<title>' +
    escape(set.title) +
    ' · Двойная метка</title>' +
    '<style>*{box-sizing:border-box}body{margin:0;background:#f6f1e5;color:#171a1d;font:17px/1.56 system-ui,Arial,sans-serif}header{background:#151515;color:#f6f1e5}header>div,main{max-width:850px;margin:auto;padding:clamp(20px,5vw,53px)}h1,h2{line-height:1.13;letter-spacing:-.035em}h1{color:#ffd600;font-size:clamp(34px,6vw,60px);margin:.4em 0}h2{margin:1em 0 .6em}header a{color:#ffd600}.line{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;text-transform:uppercase;font:700 14px/1.3 monospace}a{color:#2046a8;text-underline-offset:4px;display:inline-block;padding-block:7px}section{padding:29px 0;border-top:2px solid #161616;break-inside:avoid}.check{background:#171a1d0b;padding:14px 21px;border-left:4px solid #ff632e}.open{font-weight:650;margin-top:10px}ul{padding-left:20px}input{accent-color:#2046a8;width:18px;height:18px;vertical-align:middle}section:has(:checked) h2{text-decoration:line-through}@media print{body,header{background:white;color:black;font-size:10.5pt}h1,a,header a{color:black}header>div,main{padding:0}.line{font-size:9pt}.check{padding-block:7px}section{padding:15px 0}header nav{display:none}}</style></head><body>' +
    '<header><div><div class="line">● ● Двойная метка <span>' +
    escape(set.level) +
    ' · ' +
    countText(plan.weeks, 'неделя', 'недели', 'недель') +
    '</span></div>' +
    '<h1>' +
    escape(set.title) +
    '</h1><p>' +
    escape(plan.result) +
    '</p><nav><a href="#books">Материалы программы ↓</a></nav></div></header>' +
    '<main><p>Распакуйте всю папку. Ссылки ведут к главам PDF. Если книга открылась на обложке, введите номер страницы из ссылки. Отметки на этом листе действуют до закрытия страницы. Распечатайте его, чтобы сохранить результат.</p>' +
    cards +
    '<h2 id="books">Материалы программы</h2>' +
    (lessons
      ? '<a href="' + encodeURIComponent('План занятий.html') + '">Указатель уроков по тетрадям ↗</a>'
      : '') +
    '<ul>' +
    list +
    '</ul></main></body></html>'
  );
}

async function entries(set: AcademySet) {
  const workbooks = files.filter((f) => set.parts.includes(f.id));
  const parts = await workbookEntries(workbooks, catalog, (f) => readFile('private' + f.pdf));
  const pdfs = new Map<string, { title: string; file: string }>();
  for (const id of set.parts) {
    const book = bookForProduct(id);
    if (book) {
      const file = book.id + '-' + book.slug + '.pdf';
      const data = await readFile(
        inStart(id) ? 'public/samples/' + book.id + '.pdf' : 'private/editions/' + id + '.pdf',
      );
      assert.equal(data.byteLength, book.facts!.bytes);
      parts[file] = data;
      pdfs.set(id, { title: book.title, file });
    } else {
      const item = workbooks.find((f) => f.id === id);
      assert(item, id);
      pdfs.set(id, { title: item.name, file: item.filename });
    }
  }
  assert.equal(pdfs.size, set.parts.length);
  parts['index.html'] = strToU8(guide(set, pdfs, !!workbooks.length));
  for (const [name, bytes] of Object.entries(parts)) {
    assert(!/[\\/]/.test(name) && !name.startsWith('.'));
    if (!name.endsWith('.html')) continue;
    const html = Buffer.from(bytes).toString('utf8');
    assert(!/₽|оплатить|добавить в корзину|сумма заказа|<script/i.test(html));
    for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
      if (href === '#books') continue;
      const file = decodeURIComponent(href.split('#')[0]);
      assert(Object.hasOwn(parts, file), file);
    }
  }
  return parts;
}
export async function buildPrograms(force = false) {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  let total = 0;
  for (const set of academySets) {
    const target = folder + '/' + set.id + '.zip';
    const parts = await entries(set);
    const names = Object.keys(parts);
    const index = JSON.stringify(names.map((k) => [k, hash(parts[k])]));
    const previous = await readFile(target + '.manifest', 'utf8').catch(() => '');
    const existing =
      previous.startsWith(index + '\n') && !force ? await readFile(target).catch(() => null) : null;
    if (existing && previous === index + '\n' + hash(existing)) {
      total += existing.byteLength;
      continue;
    }
    const bytes = zipSync(parts, { level: 3, mtime: new Date(2026, 11, 27) });
    const generated = unzipSync(bytes);
    assert.deepEqual(Object.keys(generated), names);
    for (const name of names) assert.equal(hash(generated[name]), hash(parts[name]), name);
    const temp = target + '.' + process.pid + '.tmp';
    try {
      await writeFile(temp, bytes, { mode: 0o600 });
      await rename(temp, target);
      await writeFile(target + '.manifest', index + '\n' + hash(bytes), { mode: 0o600 });
    } finally {
      await rm(temp, { force: true });
    }
    total += (await stat(target)).size;
  }
  console.info('Архивы программ · ' + academySets.length + ' · ' + fileSize(total));
}
