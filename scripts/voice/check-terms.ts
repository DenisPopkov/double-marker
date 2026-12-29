import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { glossary } from '../../server/school/terms/rows';
import { spokenTerms } from './terms';

const generate = process.argv.includes('--index');
const path = 'src/data/term-voices.json';
const records = generate
  ? JSON.parse(readFileSync((process.env.DM_VOICE_HOME || '.work/voice') + '/terms-index.json', 'utf8'))
  : JSON.parse(readFileSync(path, 'utf8'));
const index: Record<string, { source: string; sha256: string; ms: number; size: number; peaks: string }> = {};
const terms = spokenTerms();
const expected = terms.map((t) => t.id + '.mp3').sort();
assert.deepEqual(
  readdirSync('public/terms')
    .filter((x) => !x.startsWith('.'))
    .sort(),
  expected,
);
for (const { id, source } of terms) {
  const rec = records[id];
  assert.match(id, /^[a-z]+(?:-[a-z]+)*$/);
  assert.equal(rec?.source, source, 'Озвучка от другой редакции · ' + id);
  const file = 'public/terms/' + id + '.mp3';
  const mp3 = readFileSync(file);
  assert.equal(mp3.length, rec.size, id);
  assert.equal(createHash('sha256').update(mp3).digest('hex'), rec.sha256, id);
  const raw = execFileSync('ffmpeg', [
    '-nostdin',
    '-loglevel',
    'error',
    '-xerror',
    '-i',
    file,
    '-ac',
    '1',
    '-ar',
    '24000',
    '-f',
    's16le',
    '-',
  ]);
  const samples = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
  assert(Math.abs(samples.length / 24 - rec.ms) < 65 && rec.ms >= 2000 && rec.ms < 36000, id);
  const bars = Array.from({ length: 48 }, (_, j) => {
    const piece = samples.subarray(
      Math.floor((j * samples.length) / 48),
      Math.floor(((j + 1) * samples.length) / 48),
    );
    return Math.sqrt(piece.reduce((a, v) => a + v * v, 0) / piece.length);
  });
  const peak = Math.max(...bars);
  assert(peak > 250 && peak < 30000 && bars.filter((x) => x > 100).length > 19, id);
  const peaks = bars.map((x) => Math.round(35 * Math.sqrt(x / peak)).toString(36)).join('');
  const { ms, size, sha256 } = rec;
  if (!generate) assert(/^[\da-z]{48}$/.test(rec.peaks));
  index[id] = { source, sha256, ms, size, peaks };
}
assert.equal(Object.keys(records).length, terms.length);
if (generate) {
  writeFileSync(path, JSON.stringify(index) + '\n');
  const hints = Object.fromEntries(glossary.filter((t) => t.sound).map((t) => [t.name, t.id]));
  writeFileSync('src/data/term-hints.json', JSON.stringify(hints, null, 2) + '\n');
}
const all = Object.values(index);
console.log(
  all.length,
  'MP3 ·',
  all.reduce((s, x) => s + x.size, 0),
  'байт ·',
  all.reduce((s, x) => s + x.ms, 0),
  'мс',
);
