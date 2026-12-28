import { strict as assert } from 'node:assert';
import { readFile, writeFile, rename, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { zipSync, unzipSync, strToU8 } from 'fflate';
import { packs, workbookPages, workbookStart, pagesPerLesson } from '../../src/data/packs';
import { fileSize } from '../../src/lib/file-size';
import { shelf } from './shelf';
import { verifyWorkbook } from './verify';
import { localWorkbook, zipWorkbook, workbookShelf, zipName } from './workbook-shelf';

// Verify every jump, including the last task of each level volume.
// The offline bundle contains only its index and the 14 checked originals.
function check(content: string, owner: boolean) {
  const found = [...content.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).sort();
  const needed = owner ? ['books.html', 'practice.html', zipName, '#top'] : ['#top'];
  for (const p of packs) {
    const path = owner ? localWorkbook(p) : zipWorkbook(p);
    needed.push(path, path);
    for (const [i] of p.items.entries()) {
      const first = workbookStart(p.items.length, i);
      for (let n = 0; n < pagesPerLesson; n++) needed.push(path + '#page=' + (first + n));
    }
  }
  assert.deepEqual(found, needed.sort());
  assert(!content.includes('undefined') && !/(?:href|src)="(?:https?:|\/\/)/i.test(content));
}
const staging = await mkdtemp('private/.notebooks-');
try {
  assert.equal(packs.length, 14);
  const members: Record<string, Uint8Array> = {};
  const local = await workbookShelf(true);
  const offline = await workbookShelf(false);
  check(local, true);
  check(offline, false);
  members['index.html'] = strToU8(offline);
  let pages = 0,
    checks = 0;
  for (const p of packs) {
    const data = await readFile('private/' + localWorkbook(p));
    checks += await verifyWorkbook(p, data);
    const name = zipWorkbook(p);
    assert(/^workbooks\/[TU]\d{2}-[a-z0-9-]+\.pdf$/.test(name) && !members[name]);
    members[name] = data;
    pages += workbookPages(p);
  }
  const zip = zipSync(members, { level: 4, mtime: new Date(2026, 11, 27) });
  const extracted = unzipSync(zip);
  assert.deepEqual(Object.keys(extracted).sort(), Object.keys(members).sort());
  for (const [name, expected] of Object.entries(members))
    assert(Buffer.from(extracted[name]).equals(expected), name);
  await writeFile(join(staging, zipName), zip, { mode: 0o600 });
  await writeFile(join(staging, 'workbooks.html'), local, { mode: 0o600 });
  const books = await shelf('local');
  assert(books.includes('href="workbooks.html"') && books.includes('href="practice.html"'));
  const guide = await readFile('private/practice.html', 'utf8');
  assert(guide.includes('href="books.html"') && guide.includes('href="workbooks.html"'));
  await writeFile(join(staging, 'books.html'), books, { mode: 0o600 });
  for (const name of [zipName, 'workbooks.html', 'books.html'])
    await rename(join(staging, name), join('private', name));
  console.log(
    zipName +
      ' · ' +
      packs.length +
      ' PDF · ' +
      pages +
      ' стр. с повторной группировкой · ' +
      checks +
      ' сверок · ' +
      fileSize(zip.byteLength),
  );
} finally {
  await rm(staging, { force: true, recursive: true });
}
