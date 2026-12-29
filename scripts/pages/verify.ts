import { strict as assert } from 'node:assert';
import { readFile, readdir } from 'node:fs/promises';
import { gunzipSync, unzipSync } from 'fflate';
import { works } from '../../server/press';
import { audioIndex } from '../../server/press/pagination';
import { studies } from '../../server/workshops';
import { sessionExample } from '../../server/press/lab';
import { handle } from './full';
import { decodePackage, groupFor, version, type Package } from './packages';
import { practice } from './practice';

const directory = '.work/pages/study/';
let read = 0,
  actions = 0,
  chapters = 0,
  archived = 0,
  variations = 0;
const deep = process.env.DM_VERIFY_WAV === 'all';
async function check(data: Package, path: string, body?: unknown) {
  const query = {
    url: new URL(path, 'https://school.invalid'),
    method: body ? 'POST' : 'GET',
    body: JSON.stringify(body),
  };
  assert.deepEqual(groupFor(query), { name: data.name, action: true }, path);
  const report = await practice(query, data);
  const ref = await handle(query);
  assert.equal(ref.status, 200, path);
  if (ref.type === 'application/json') assert.equal(JSON.stringify(report), JSON.stringify(ref), path);
  else assert.deepEqual(report, ref, path);
  actions++;
}
for (const file of await readdir(directory)) {
  const content = new TextDecoder().decode(gunzipSync(await readFile(directory + file)));
  const data = decodePackage(content);
  assert.equal(data.v, version);
  assert.equal(file, data.name + '.bin');
  for (const [path, page] of Object.entries(data.pages)) {
    const query = { url: new URL(path, 'https://school.invalid'), method: 'GET' };
    assert.equal(groupFor(query)?.name, data.name, path);
    const result = await handle(query);
    assert.equal(result.status, 200, path);
    assert(JSON.stringify(result.value) === JSON.stringify(page), path);
    read++;
  }
  if (data.atlas) {
    for (let from = 0; from < data.atlas.length; from += 15)
      await check(data, '/api/editions/p20/lookup?from=' + from);
    await check(data, '/api/editions/p20/lookup?query=C%2FE&top=7');
  }
  if (data.keys) {
    for (const task of studies) {
      const path = '/api/lessons/' + task.id + '/fieldwork';
      await check(data, path, { choice: (task.key + 1) % 3 });
      await check(data, path, { reveal: true });
    }
  }
  if (data.matches) {
    for (const query of Object.keys(data.matches)) await check(data, '/api/school/find', { query });
  }
  if (data.questions) {
    for (const query of Object.keys(data.questions)) await check(data, '/api/school/coach', { query });
  }
  if (!data.chapters) continue;
  const work = works.find((w) => w.id.toLowerCase() === data.name)!;
  const id = work.id.toLowerCase();
  const prefix = '/api/editions/' + id + '/chapters/';
  assert.equal(data.chapters.length, work.units.length);
  const info = data.pages['/api/editions/' + id] as { pages: number };
  for (let page = 1; page <= info.pages; page++)
    await check(data, '/api/school/find', { query: work.id + ' с. ' + page });
  for (const [i, unit] of work.units.entries()) {
    const path = prefix + (i + 1);
    for (const query of [
      'О чём эта глава?',
      'Дай ещё упражнение',
      unit.title.slice(0, 95),
      'Что такое медиатор?',
      'Как сварить компот?',
    ])
      await check(data, '/api/school/coach', { query, context: { book: id, chapter: i + 1 } });
    await check(data, '/api/school/find', { query: work.id + ' гл. ' + (i + 1) });
    await check(data, '/api/school/coach', { query: work.id + ' гл. ' + (i + 1) });
    const { tasks, sheets } = (data.pages[path] as import('../../src/academy/model').Chapter).unit;
    for (const row of [...tasks, ...sheets])
      for (const key of ['answer', 'correct', 'why', 'hints'])
        assert(!Object.hasOwn(row, key), path + ' ' + key);
    for (const [j, q] of unit.tasks.entries()) {
      const target = path + '/answers/' + (j + 1);
      await check(data, target, { choice: q.correct });
      await check(data, target, { choice: q.choices.find((s) => s !== q.correct) });
      if (q.hints?.length) await check(data, target, { hint: 1 });
    }
    for (const [j, sheet] of unit.sheets.entries()) {
      const target = path + '/sheets/' + (j + 1) + '/check';
      await check(data, target, {});
      if (sheet.hints?.length) await check(data, target, { hint: 1 });
      if (sheet.dictation) await check(data, target, { cells: Array(sheet.dictation).fill('') });
    }
    const lab = sessionExample(id, i + 1, unit);
    for (let k = 0; k < (lab?.audio.length || 0); k++) {
      await check(data, path + '/audio/lab' + (k + 1) + '.wav?tempo=87&click=1');
      variations++;
    }
    chapters++;
  }
  const files = unzipSync(await readFile('private/audio/' + id + '.zip'));
  const refs = audioIndex(work);
  assert.equal(Object.keys(files).filter((x) => x.endsWith('.wav')).length, refs.length);
  for (const { code } of deep ? refs : refs.slice(0, 1)) {
    const [, c, kind, k] = /^(\d+)-([ABQ])(\d+)$/.exec(code)!;
    const track =
      kind === 'A' ? String(+k) : kind === 'B' ? 'b' + Number(k) : 'q' + (Number(k) - 2 * (Number(c) - 1));
    const path = prefix + Number(c) + '/audio/' + track + '.wav';
    const res = await practice({ url: new URL(path, 'https://school.invalid'), method: 'GET' }, data);
    assert(
      res.status === 200 &&
        res.value instanceof Uint8Array &&
        Buffer.compare(res.value, files[code + '.wav']) === 0,
      id + ' ' + path + ' ' + code,
    );
    archived++;
  }
  if (chapters % 10 === 0 || Number(id.slice(1)) % 10 === 0)
    console.log(id, { read, chapters, actions, archived, variations });
}
assert.equal(
  chapters,
  works.reduce((sum, w) => sum + w.units.length, 0),
);
assert.equal(archived, deep ? works.reduce((sum, w) => sum + audioIndex(w).length, 0) : works.length);
console.log('Готово', { read, chapters, actions, archived, variations });
