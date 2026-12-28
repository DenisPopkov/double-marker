import { strict as assert } from 'node:assert';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { zipSync, unzipSync, strToU8 } from 'fflate';
import { playExample } from '../../server/press/audio';
import { type Tone } from '../../src/academy/model';
import { phrase } from '../../server/press/series/group';
import { soundtrack } from '../../server/press/kit';
import type { Timbre } from '../../server/press/sample-bank';

// A classroom multitrack, original nine-bar 4/4 sessions (including tail).
const bpm = 80,
  rate = 24000,
  bar = rate * 3,
  n = bar * 9;
const rest: Tone = [[], 8];
const blank = () => new Float32Array(n);
function score(bars: string[]) {
  assert.equal(bars.length, 8);
  const out: Tone[] = [];
  for (const s of bars) {
    const line = soundtrack(phrase('Студия', s))[0].events;
    assert.equal(
      line.reduce((x, [, d]) => x + d, 0),
      8,
      s,
    );
    out.push(...line);
  }
  return [...out, rest];
}
function track(events: Tone[], timbre: Timbre = 'direct', gain = 1) {
  const bytes = playExample({ label: 'Дорожка', events, bpm }, 'both', bpm, 0, timbre);
  assert.equal(bytes.length, 44 + n * 2);
  return blank().map((_, i) => (bytes.readInt16LE(44 + i * 2) / 32768) * gain);
}
type Wave = Float32Array;
function wav(a: Wave, b?: Wave) {
  const lanes = b ? [a, b] : [a];
  const width = lanes.length * 2;
  const file = Buffer.alloc(44 + n * width);
  file.write('RIFF');
  file.writeUInt32LE(file.length - 8, 4);
  file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(lanes.length, 22);
  file.writeUInt32LE(rate, 24);
  file.writeUInt32LE(rate * width, 28);
  file.writeUInt16LE(width, 32);
  file.writeUInt16LE(16, 34);
  file.write('data', 36);
  file.writeUInt32LE(n * width, 40);
  let top = 0;
  for (const [c, source] of lanes.entries())
    for (let i = 0; i < n; i++) {
      const x = source[i];
      top = Math.max(top, Math.abs(x));
      file.writeInt16LE(Math.round(x * 32767), 44 + width * i + c * 2);
    }
  assert(top > 0.03 && top < 0.98, 'Проверьте уровень ' + top);
  assert(lanes.every((lane) => lane.subarray(-rate / 5).every((x) => Math.abs(x) < 1e-5)));
  return file;
}
type Stem = [Wave, number, number];
function stereo(...parts: Stem[]) {
  const channel = (k: 1 | 2) => blank().map((_, i) => parts.reduce((s, p) => s + p[0][i] * p[k], 0));
  return wav(channel(1), channel(2));
}
const click = blank().map((_, i) => {
  const pos = i % (rate * 0.75);
  return i >= bar * 8
    ? 0
    : 0.24 *
        Math.exp(-pos / (rate * 0.009)) *
        Math.sin(((pos * 2 * Math.PI) / rate) * (i % bar === pos ? 1550 : 970));
});
const base =
  'Восемь тактов и один такт для окончания, темп 80 BPM, размер 4/4. Все дорожки от одной нулевой точки, без предварительного счёта. Восьмой такт заканчивается на 24-й секунде, файл на 27-й. Формат WAV, PCM 16 бит, 24 кГц. Отключите автоматическую привязку к темпу, используйте исходники на одном старте и сохраните работу под новым именем. При импорте в 48 кГц используйте штатное преобразование с сохранением времени. Прослушивайте на небольшой громкости. CLICK — подсказка, REF — отдельная стереосумма для сравнения. При работе с отдельными партиями выключите REF и исключите CLICK из результата.\n\nАвторская учебная музыка. Синтез и записанные по отдельности гитарные ноты. Исполнение составлено из отдельных звуков.\n';
await mkdir('private/tracks', { recursive: true, mode: 0o700 });
async function put(id: string, label: string, text: string, tracks: Record<string, Buffer>) {
  const data: Record<string, Uint8Array> = {
    'README.txt': strToU8(
      'Двойная метка · ' + id.toUpperCase() + ' · ' + label + '\n\n' + base + '\n' + text + '\n',
    ),
  };
  for (const [key, value] of Object.entries(tracks)) data[key + '.wav'] = value;
  const bytes = zipSync(data, { level: 3, mtime: new Date(2026, 11, 27) });
  const file = 'private/tracks/' + id + '.zip';
  await writeFile(file, bytes, { mode: 0o600 });
  const copy = unzipSync(await readFile(file));
  for (const [path, source] of Object.entries(data))
    assert.deepEqual(Buffer.from(copy[path]), Buffer.from(source));
  console.log(id, bytes.length, Object.keys(tracks).length, 'WAV · 27 секунд');
}
const a = track(score(Array(8).fill('50:2 -:2 42:2 -:2')));
const b = track(
  score(Array.from({ length: 8 }, (_, i) => (i === 4 ? '-:2 23 20 -:2 20 21' : '-:2 20 21 -:2 23 20'))),
);
await put(
  'p45',
  'Два движения навстречу',
  'По главе 24. LOW — одиночные басы на первой и третьей долях. HIGH — пары ответов на второй и четвёртой. В такте 5 (12-я секунда) ответы меняются местами. Проверьте эти точки после восстановления своего проекта.',
  { LOW: wav(a), HIGH: wav(b), CLICK: wav(click), REF: stereo([a, 0.72, 0.6], [b, 0.58, 0.72]) },
);
const low = track(
  score([
    '50:3 52 53:2 -:2',
    '63:4 40:3 -',
    '61:3 63 53:2 -:2',
    '60:4 52:2 54:2',
    '50:3 52 53:2 -:2',
    '53:4 42:2 -:2',
    '40:3 42 43:2 42:2',
    '50:8',
  ]),
  'nylon',
  0.82,
);
const rhythm = [
  '42 32 21 - 32:2 21 -',
  '40 30 20 - 30:2 20 -',
  '43 32 21 - 32:2 21 -',
  '42 31 20 - 31:2 20 -',
  '42 32 21 - 32:2 21 -',
  '42 30 21 - 30:2 21 -',
  '43 32 23 - 32:2 23 -',
  '42 32 21 10 21:4',
];
const backing = track(score(rhythm), 'direct', 0.83);
const alt = track(
  score([
    '- 32 - 21 - 32 - 21',
    '- 30 - 20 - 30 - 20',
    '- 32 - 21 - 32 - 21',
    '- 31 - 20 - 31 - 20',
    '- 32 - 21 - 32 - 21',
    '- 30 - 21 - 30 - 21',
    '- 32 - 23 - 32 - 23',
    '-:4 32:4',
  ]),
  'electric',
  0.64,
);
const top = [
  '-:2 10 13 15:2 13 -',
  '10:2 23:2 20:2 -:2',
  '21:2 10 13 11:2 10 -',
  '20:2 24 10 14:2 -:2',
  '-:2 10 13 15 17 18:2',
  '17:2 13 10 21:2 -:2',
  '11:2 15:2 13 11 10 23',
  '21 20 32:4 -:2',
];
const t1 = track(score(top), 'electric');
const t2 = track(
  score(
    top.map((s, i) =>
      i === 4 ? '-:2 10 13 15:2 18:2' : i === 5 ? '17:2 15 13 10:2 -:2' : i === 0 ? '-:4 15:2 13 -' : s,
    ),
  ),
  'direct',
);
const t1bad = t1.slice();
t1bad.fill(0, bar * 4 + rate * 1.5, bar * 4 + rate * 1.85);
const joined = t1.map((x, i) => (i >= 4 * bar && i < 6 * bar ? t2[i] : x));
const fx = joined.map((_, i) => (joined[i - 13500] ?? 0) * 0.43 + (joined[i - 27000] ?? 0) * 0.18);
await put(
  'p46',
  'Переулок',
  'LOW — нижняя партия. GRID — перебор. OFF — самостоятельные ответы на слабых восьмых. LEAD_T01 и LEAD_T02 — две версии мелодии. В первой есть намеренный дефект в пятом такте, во второй другое начало. Откройте только одну версию одновременно. SEND — готовые повторы для собранной линии, используйте вместо собственной задержки для сверки. REF содержит первые четыре такта из T01, такты 5–6 из T02 и конец T01. Граница частей на 12 и 18 секундах. Попробуйте свой вариант. Восстановите восьмитактовую форму и проверьте переходы в моно.',
  {
    LOW: wav(low),
    GRID: wav(backing),
    OFF: wav(alt),
    LEAD_T01: wav(t1bad),
    LEAD_T02: wav(t2),
    SEND: wav(fx),
    CLICK: wav(click),
    REF: stereo(
      [low, 0.38, 0.38],
      [backing, 0.41, 0.14],
      [alt, 0.15, 0.4],
      [joined, 0.5, 0.5],
      [fx, 0.19, 0.28],
    ),
  },
);
