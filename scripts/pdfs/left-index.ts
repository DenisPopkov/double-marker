import { verifyWorkbook } from './verify';
import { packs, workbookPages } from '../../src/data/packs';
import { drawing } from './figures';
import { readFile, writeFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import assert from 'node:assert/strict';
import { works } from '../../server/press';
import { paginate } from '../../server/press/pagination';
import { leftEdition } from './left';

const sizes: Record<string, number[]> = {};
for (const w of works) {
  if (!leftEdition(w)) continue;
  const id = w.id.toLowerCase();
  const bytes: number[] = [];
  for (const ending of ['', '-print']) {
    const src = await readFile('private/left/' + id + '-left' + ending + '.pdf');
    const pdf = await PDFDocument.load(src, { updateMetadata: false });
    assert.equal(pdf.getPageCount(), paginate(w).length, id);
    assert(pdf.getTitle()?.includes('Для левшей'), id);
    bytes.push(src.length);
  }
  sizes[id] = bytes;
}
const path = 'src/data/left-editions.json';
if (process.argv.includes('--verify')) assert.deepEqual(sizes, JSON.parse(await readFile(path, 'utf8')));
else
  await writeFile(
    path,
    '{\n' +
      Object.entries(sizes)
        .map(([id, [a, b]]) => '  "' + id + '": [' + a + ', ' + b + ']')
        .join(',\n') +
      '\n}\n',
  );
console.log(
  'Для левшей · книг',
  Object.keys(sizes).length,
  '· байт',
  Object.values(sizes)
    .flat()
    .reduce((a, b) => a + b, 0),
);

const packsBySide: Record<string, number> = {};
for (const pack of packs) {
  if (!pack.items.some((l) => /data-dm-(?:reflect|grip|pick|finger)|dm-spatial/.test(drawing(l.id)))) continue;
  const file = await readFile('private/left/' + pack.id + '-left.pdf');
  await verifyWorkbook(pack, file, true);
  const pdf = await PDFDocument.load(file, { updateMetadata: false });
  assert.equal(pdf.getPageCount(), workbookPages(pack));
  packsBySide[pack.id] = file.length;
}
const index = 'src/data/left-workbooks.json';
if (process.argv.includes('--verify')) assert.deepEqual(packsBySide, JSON.parse(await readFile(index, 'utf8')));
else await writeFile(index, JSON.stringify(packsBySide, null, 2) + '\n');
console.log('Тетради для левшей', Object.keys(packsBySide).length);
