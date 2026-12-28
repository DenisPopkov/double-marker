import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { strict as assert } from 'node:assert';
import { library } from './catalog';
import { releaseAudio, type Voice } from '../../src/school/reader/listening';
type Track = Voice & { source: string; sha256: string; id: string };
const books = library();
const args = process.argv.slice(2);
const make = args.includes('--index'),
  partial = args.includes('--partial');
const out = 'src/data/narration.json',
  dir = 'private/voice/';
const index: Track[] = make ? [] : JSON.parse(readFileSync(out, 'utf8'));
const hash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');
const sums: string[] = [];
let total = 0,
  count = 0,
  size = 0;
if (args.includes('--fetch')) mkdirSync(dir, { recursive: true });
for (const book of books) {
  const { id, source, titles, chapters } = book;
  if (make && partial && !existsSync(dir + id + '.json')) continue;
  const track: Track = make
    ? JSON.parse(readFileSync(dir + id + '.json', 'utf8'))
    : index.find((x) => x.id === id);
  if (!make && partial && !track) continue;
  assert(
    track && track.id === id && track.source === source,
    'Текст изменился в ' + id + '. Обновите озвучку.',
  );
  assert.equal(track.offsets.length, titles.length);
  const { offsets, duration, sha256 } = track;
  assert.equal(offsets[0][0], 0);
  offsets.forEach((row, i) => {
    assert.equal(row.length, 5);
    row.forEach((v, j) => {
      const span = (row[j + 1] ?? offsets[i + 1]?.[0] ?? duration) - v;
      assert(Number.isInteger(v) && span >= 400 && span < 98000, 'Длина фрагмента ' + [id, i + 1, j, span]);
      if (args.includes('--audit')) {
        const pace = span / chapters[i][j].length;
        if (pace > 145 || pace < 40) console.log('Темп', id, i + 1, j, pace.toFixed(1), chapters[i][j]);
      }
    });
  });
  const file = dir + id + '.mp3';
  if (!args.includes('--text')) {
    if (args.includes('--fetch') && !existsSync(file)) {
      const response = await fetch(releaseAudio + '/' + id + '.mp3', { signal: AbortSignal.timeout(120000) });
      if (!response.ok) throw Error('Загрузка ' + id + ' · HTTP ' + response.status);
      const bytes = new Uint8Array(await response.arrayBuffer());
      assert.equal(hash(bytes), sha256, id);
      writeFileSync(file + '.part', bytes, { flag: 'wx' });
      renameSync(file + '.part', file);
      console.log('Загружена ' + id);
    }
    const bytes = readFileSync(file);
    assert.equal(hash(bytes), sha256, id);
    assert.equal(bytes.byteLength, track.size);
    if (!args.includes('--fetch')) {
      const probe = JSON.parse(
        execFileSync(
          'ffprobe',
          [
            '-v',
            'error',
            '-show_entries',
            'chapter=start_time,end_time:chapter_tags=title:format=duration:stream=codec_name,sample_rate,channels',
            '-of',
            'json',
            file,
          ],
          { encoding: 'utf8' },
        ),
      );
      assert.equal(probe.streams.length, 1);
      const [{ codec_name, sample_rate, channels }] = probe.streams;
      assert(codec_name === 'mp3' && sample_rate === '24000' && channels === 1);
      assert(Math.abs(Number(probe.format.duration) * 1000 - duration) < 100, id);
      assert.equal(probe.chapters.length, titles.length);
      titles.forEach((title, i) => {
        const chapter = probe.chapters[i];
        assert.equal(chapter.tags.title, i + 1 + '. ' + title);
        assert.equal(Math.round(Number(chapter.start_time) * 1000), offsets[i][0]);
        assert.equal(Math.round(Number(chapter.end_time) * 1000), offsets[i + 1]?.[0] ?? duration);
      });
      if (args.includes('--decode'))
        execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-xerror', '-i', file, '-f', 'null', '-']);
    }
  }
  if (make) index.push(track);
  sums.push(sha256 + '  ' + id + '.mp3');
  total += duration;
  count += titles.length;
  size += track.size;
}
if (!partial) assert.equal(index.length, books.length);
if (make) {
  writeFileSync(out, JSON.stringify(index, null, 2) + '\n');
  writeFileSync(dir + 'SHA256SUMS.txt', sums.join('\n') + '\n');
}
console.log(index.length, 'MP3 ·', count, 'глав ·', count * 5, 'меток ·', total, 'мс ·', size, 'байт');
