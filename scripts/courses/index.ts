import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';
import { academySets } from '../../src/data/academy-sets';
import { tools } from './manifest';
const list = await Promise.all(
  academySets.map(async (item) => {
    const raw = JSON.parse(await readFile('private/courses/' + item.id + '.json', 'utf8'));
    const expected = JSON.parse(await readFile('.work/courses/' + item.id + '/files.json', 'utf8'));
    const { file, size, unpacked, files, sha256, ...summary } = raw;
    assert.deepEqual(summary, expected.summary);
    assert.equal(files, Object.keys(expected.files).length);
    assert.equal(summary.tools, Object.keys(tools).length);
    assert.equal(summary.id, item.id);
    assert.equal(summary.title, item.title);
    assert.equal(file, 'DoubleMarker-Course-' + item.id + '.zip');
    assert.match(sha256, /^[0-9a-f]{64}$/);
    assert(
      Number.isSafeInteger(size) && Number.isSafeInteger(unpacked) && 0 < size && size < unpacked && size < 2e9,
    );
    return raw;
  }),
);
assert.equal(new Set(list.map((t) => t.sha256)).size, academySets.length);
await writeFile('src/data/courses.json', JSON.stringify(list, null, 2) + '\n');
// Load the new sizes only after writing the catalogue, even when a previous ZIP still exists.
const { onlineIndex } = await import('../review/online');
const programs = onlineIndex()['programs.csv'];
for (const item of list) assert(programs.includes(item.sha256));
await writeFile('private/courses/programs.csv', programs);
const checksums = list.map((t) => t.sha256 + '  ' + t.file + '\n').join('');
await writeFile('private/courses/courses.sha256', checksums);
await writeFile(
  'private/courses/SHA256SUMS.txt',
  checksums + createHash('sha256').update(programs).digest('hex') + '  programs.csv\n',
);
console.log(
  list.length,
  'курсов ·',
  list.reduce((v, t) => v + t.size, 0),
  'байт',
);
