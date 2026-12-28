// Convert only individual CC0 string sounds. Original SFZ mappings and sources in docs/academy/sound.md.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
const input = process.argv[2] || '.work/academy/sounds';
const base = 'server/press/instruments';
const mapping: Record<string, number[]> = {};
for (const [id, prefix] of [
  ['nylon', 'SpanishClassical'],
  ['electric', 'EGuitarFSBS-clean'],
  ['direct', 'EGuitarFSBS-direct'],
]) {
  const root = readdirSync(input).find((f) => f.startsWith(prefix));
  if (!root) continue;
  const path = join(input, root);
  const file = readdirSync(path).find((f) => f.endsWith('.sfz') && !f.toLowerCase().includes('neck'))!;
  const sfz = join(path, file);
  const source = readFileSync(sfz, 'utf8');
  const items =
    id === 'direct'
      ? source
          .split('<group>')
          .slice(1)
          .filter((g) => g.includes('lovel=93'))
          .map((g) => g.split('<region>').slice(0, 2).join('\n'))
      : source.split('<region>').slice(1);
  mkdirSync(join(base, id), { recursive: true });
  for (const part of items) {
    const n = Number(part.match(/\b(?:key|pitch_keycenter)=(\d+)/)?.[1]);
    const sample = part
      .match(/sample=([^\n\r]+)/)?.[1]
      .trim()
      .replaceAll('\\', '/');
    if (!sample || n < 35 || n > 88 || !n || mapping[id]?.includes(n)) continue;
    if (id === 'direct' && (/neck|muted|noise|release/i.test(sample) || n > 78)) continue;
    const dest = join(base, id, n + '.pcm');
    const result = spawnSync(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-i',
        join(dirname(sfz), sample),
        '-t',
        '5',
        '-ac',
        '1',
        '-ar',
        '24000',
        '-f',
        's16le',
        '-',
      ],
      { maxBuffer: 1000000 },
    );
    if (result.status !== 0) throw Error(result.stderr.toString());
    const data = result.stdout;
    let peak = 0;
    for (let i = 0; i < data.length; i += 2) peak = Math.max(peak, Math.abs(data.readInt16LE(i)));
    if (peak < 20) throw Error('empty note ' + sample);
    let at = 0;
    while (Math.abs(data.readInt16LE(at)) < peak * 0.05) at += 2;
    const out = data.subarray(Math.max(0, at - 120));
    for (let i = 0; i < out.length; i += 2) {
      const fade = Math.min(1, i / 18, (out.length - i) / 3600);
      out.writeInt16LE(Math.round((out.readInt16LE(i) / peak) * 28000 * fade), i);
    }
    writeFileSync(dest, out);
    (mapping[id] ??= []).push(n);
  }
  console.log(id, mapping[id], file);
}
writeFileSync(base + '/mapping.json', JSON.stringify(mapping, null, 2) + '\n');
