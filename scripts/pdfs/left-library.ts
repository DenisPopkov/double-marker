import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { unzipSync, zipSync, strToU8 } from 'fflate';
import { leftFiles } from '../../src/school/orientation/editions';
import { editions, sku } from '../../src/data/catalog';
import { packs } from '../../src/data/packs';
import { compactPDF } from './compact';
import { sourcePDF } from './shelf';

const root = 'private/left';
const name = 'DoubleMarker-Left.zip';
const items: Record<string, Uint8Array> = {};
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function link(label: string, file: string, title: string) {
  assert(items[file]);
  return '<a href="' + file + '" aria-label="' + escape(label + ' · ' + title) + '">' + label + '</a>';
}
const rows: string[] = [];
const paper: string[] = [];
for (const book of editions) {
  const id = sku(book);
  const title = book.id + ' · ' + book.title;
  const sizes = leftFiles(id);
  const a = 'books/' + id + '.pdf',
    b = 'print/' + id + '.pdf';
  items[a] = sizes ? await readFile(root + '/' + id + '-left.pdf') : await compactPDF(sourcePDF(book));
  items[b] = sizes
    ? await readFile(root + '/' + id + '-left-print.pdf')
    : await compactPDF('private/paper/' + id + '-print.pdf');
  if (sizes) assert.deepEqual([items[a].length, items[b].length], sizes);
  rows.push(
    '<li data-sided="' +
      !!sizes +
      '"><div><b>' +
      escape(title) +
      '</b><span>' +
      book.pages +
      ' стр. · ' +
      (sizes ? 'для левшей' : 'для обеих рук') +
      '</span></div>' +
      link('Читать', a, title) +
      link('Печать', b, title) +
      '</li>',
  );
}
for (const pack of packs) {
  const id = pack.id,
    sizes = leftFiles(id);
  const a = 'workbooks/' + id + '.pdf';
  items[a] = await readFile(sizes ? root + '/' + id + '-left.pdf' : 'private/workbooks/' + id + '.pdf');
  if (sizes) assert.equal(items[a].length, sizes[0]);
  paper.push(
    '<li data-sided="' +
      !!sizes +
      '"><div><b>' +
      escape(pack.title) +
      '</b><span>' +
      (sizes ? 'для левшей' : 'для обеих рук') +
      '</span></div>' +
      link('Тетрадь', a, pack.title) +
      '</li>',
  );
}
const template = await readFile('scripts/pdfs/left-shelf.html', 'utf8');
items['index.html'] = strToU8(
  template.replace('<!--books-->', () => rows.join('\n')).replace('<!--workbooks-->', () => paper.join('\n')),
);
const hash = (src: Uint8Array) => createHash('sha256').update(src).digest('hex');
const list = (index: Record<string, Uint8Array>) =>
  Object.entries(index)
    .map(([file, data]) => hash(data) + '  ' + file)
    .join('\n') + '\n';
items['SHA256SUMS.txt'] = strToU8(list(items));
const zip = zipSync(items, { level: 0, mtime: new Date(2026, 11, 29) });
const restored = unzipSync(zip);
assert.equal(list(restored), list(items));
await mkdir(root, { recursive: true, mode: 0o700 });
await writeFile(root + '/' + name, zip, { mode: 0o600 });
await writeFile(root + '/SHA256SUMS.txt', list({ [name]: zip }));
console.log(rows.length, 'книг и печатных изданий,', paper.length, 'тетрадей,', zip.length, 'байт', hash(zip));
