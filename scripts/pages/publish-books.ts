import { lookUp } from '../../server/school/find';
import { searchTopics } from '../../src/school/results';
import { atlasDirectory } from '../../server/press/books/atlas';
import { gzipSync, gunzipSync } from 'node:zlib';
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { works } from '../../server/press';
import { sessionExample } from '../../server/press/lab';
import { studies } from '../../server/workshops';
import { answer, chapterDetails } from '../../server/school/coach';
import { prompts } from '../../src/school/coach/types';
import { studentShelf } from '../../server/school/shelf';
import { doctorIndex } from '../../server/school/doctor';
import { pieces } from '../../server/school/pieces';
import { month } from '../../server/school/month';
import { practiceIndex } from '../../server/school/rehearsal';
import { academySets } from '../../src/data/academy-sets';
import { library } from '../../src/school/recall/queue';
import { handle } from './full';
import { encodePackage, decodePackage, groupFor, version, type Package } from './packages';

// Compile from the same HTTP handlers the reader uses. Only public GET
// routes in this list are eligible. No request from a learner is ever stored.
export async function publishBooks(destination: string) {
  const folder = join(destination, 'study');
  await mkdir(folder, { recursive: true });
  let pages = 0,
    bytes = 0,
    files = 0,
    largest = 0;
  async function pack(
    name: string,
    paths: string[],
    extra: Partial<Pick<Package, 'keys' | 'chapters' | 'atlas' | 'matches' | 'questions'>> = {},
  ) {
    const result: Package = { v: version, name, pages: {}, ...extra };
    for (const path of paths) {
      const query = { url: new URL(path, 'https://school.invalid'), method: 'GET' };
      assert.equal(groupFor(query)?.name, name, path);
      assert.equal(Object.hasOwn(result.pages, path), false, path);
      const { status, type, value } = await handle(query);
      assert(status === 200 && type === 'application/json' && value !== undefined, path);
      result.pages[path] = value;
      pages++;
    }
    const text = encodePackage(result);
    const compressed = gzipSync(text, { level: 9 });
    const decoded = decodePackage(gunzipSync(compressed).toString());
    assert(encodePackage(decoded) === text, name + ' · ошибка упаковки');
    assert(compressed.length < 1_000_000, name + ' превышает 1 МБ');
    await writeFile(join(folder, name + '.bin'), compressed);
    files++;
    bytes += compressed.length;
    largest = Math.max(largest, compressed.length);
  }
  const reviews = new Map<string, string[]>();
  for (const topic of library(studentShelf())) {
    for (const interval of ['week', 'month']) {
      for (const side of ['prompt', 'solution']) {
        const path = '/api/school/review/' + topic.ref.replace('.', '_') + '/' + interval + '/' + side;
        const key = groupFor({ url: new URL(path, 'https://school.invalid'), method: 'GET' })!.name;
        if (!reviews.has(key)) reviews.set(key, []);
        reviews.get(key)!.push(path);
      }
    }
  }
  for (const work of works) {
    const id = work.id.toLowerCase();
    const path = '/api/editions/' + id;
    const chapters = work.units.map((entry, index) => {
      const demo = sessionExample(id, index + 1, entry);
      const lab = demo && { audio: demo.audio, figure: demo.figure };
      return { entry, lab, coach: chapterDetails({ book: id, chapter: index + 1 }) };
    });
    await pack(id, [path, ...work.units.map((_, i) => path + '/chapters/' + (i + 1)), ...reviews.get(id)!], {
      chapters,
    });
    reviews.delete(id);
    const scores = practiceIndex(id).map(
      ({ chapter, key }) => path + '/chapters/' + chapter + '/practice/' + key,
    );
    await pack('scores-' + id, [path + '/practice', ...scores]);
  }
  for (const [name, paths] of reviews) await pack(name, paths);
  await pack('shelf', ['/api/editions', '/api/school/me']);
  await pack('questions', [], {
    matches: Object.fromEntries(searchTopics.map((q) => [q, lookUp(q)])),
    questions: Object.fromEntries(prompts.map((q) => [q, answer(q)])),
  });
  await pack('doctor', ['/api/school/doctor', ...doctorIndex.map((s) => '/api/school/doctor/' + s.id)]);
  await pack(
    'programs',
    academySets.map((s) => '/api/school/programs/' + s.id),
  );
  await pack('band', ['/api/school/band', ...pieces.map((s) => '/api/school/band/' + s.id)]);
  await pack('month', ['/api/school/month', ...month.map((d) => '/api/school/month/' + d.day)]);
  await pack('atlas', [], { atlas: atlasDirectory });
  await pack('field', [], {
    keys: Object.fromEntries(studies.map(({ id, key, why, follow }) => [id, { key, why, follow }])),
  });
  console.log('Материалы для быстрого открытия', { files, pages, bytes, largest });
}
