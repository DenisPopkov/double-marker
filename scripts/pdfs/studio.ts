// Run with node --import tsx scripts/pdfs/studio.ts [P49 ...].
// Compare the actual uncompressed samples, not names or score objects.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { audioIndex, paginate } from '../../server/press/pagination';
import { playExample } from '../../server/press/audio';
import { works } from '../../server/press';
import { checkBook } from './manuscripts';
import { recording } from '../../server/press/lab';
const only = process.argv.slice(2).map((x) => x.toUpperCase());
let count = 0,
  pages = 0,
  conflicts = 0;
const archive = new Map<string, string>();
const repeat = new Map<string, string>();
for (const w of works.filter((w) => (only.length ? only.includes(w.id) : Number(w.id.slice(1)) >= 49))) {
  checkBook(w);
  pages += paginate(w).length;
  const local = new Map<string, string>();
  for (const [i, u] of w.units.entries()) {
    const name = w.id + ' ' + (i + 1) + ' ' + u.title;
    const pending = new Set<string>();
    for (const s of u.sheets) {
      const normalized = (s.ask + s.answer)
        .toLowerCase()
        .normalize()
        .replace(/[^\p{L}\p{N}]/gu, '');
      assert(!repeat.has(normalized), name + ' повторяет ' + repeat.get(normalized));
      repeat.set(normalized, name);
      assert(!pending.has(s.title), name);
      pending.add(s.title);
      for (const txt of [s.intro, s.walkthrough, s.ask, s.answer])
        assert(
          !/\b(?:undefined|NaN|Infinity)\b|атаки — 0|номер атаки 0|[\d]undefined/.test(txt),
          name + ' ' + txt,
        );
      if (s.figure.kind === 'bar')
        assert.equal(recording(s.audio[0], s.figure).markers?.length, s.figure.beats.length, name);
    }
    if (u.figure.kind === 'bar')
      assert.equal(recording(u.audio[0], u.figure).markers?.length, u.figure.beats.length, name);
  }
  const unprocessed = new Map<string, Buffer>();
  for (const { clip, code } of audioIndex(w)) {
    const name = w.id + ' ' + code + ' «' + clip.label + '»';
    const wav = playExample(clip);
    const buf = wav.subarray(44);
    // Dither alone may produce different hashes. Compare the printed A/B
    // experiment against its own dry take in 16-bit PCM as well.
    if (/-[AB]01$/.test(code)) unprocessed.set(code.slice(0, -2), buf);
    if (/-[AB]02$/.test(code) && Number(w.id.slice(1)) >= 49) {
      const reference = unprocessed.get(code.slice(0, -2));
      assert(reference, 'Оригинал для ' + name);
      if (reference.length === buf.length) {
        let square = 0,
          signal = 0,
          peakDiff = 0;
        for (let z = 0; z < buf.length; z += 2) {
          const clean = reference.readInt16LE(z);
          const difference = buf.readInt16LE(z) - clean;
          square += difference * difference;
          signal += clean * clean;
          peakDiff = Math.max(peakDiff, Math.abs(difference));
        }
        const relativeDb = 10 * Math.log10(square / signal);
        if (process.env.DM_AUDIT_LEVELS && relativeDb < -26)
          console.log('Разница', name, relativeDb.toFixed(1), 'дБ, пик', peakDiff);
        assert(peakDiff > 8 && relativeDb > -60, 'Различие на уровне округления PCM · ' + name);
      }
      unprocessed.delete(code.slice(0, -2));
    }
    const rate = wav.readUInt32LE(24),
      sp = (30 * rate) / clip.bpm;
    assert.equal(wav.readUInt16LE(22), 1, name);
    assert.equal(wav.readUInt16LE(34), 16, name);
    let when = 0;
    const effect = clip.process?.[0] ?? '';
    // Check the entire second half, including rests. Muting before the delay
    // may leave three earlier taps, muting after it must cut those taps too.
    const half = Math.floor(buf.length / 4);
    const cut = effect === 'footMute' ? clip.process![1] : 0;
    if (cut) {
      const stop = half + (cut === 1 ? 3 * Math.round(rate / 4) : 0);
      let trail = 0;
      for (let i = half; i < buf.length / 2; i++) {
        const sample = Math.abs(buf.readInt16LE(i * 2));
        if (i >= stop) assert.equal(sample, 0, name + ' · звук после отключения');
        else trail = Math.max(trail, sample);
      }
      if (cut === 1) assert(trail > 36, name + ' · обрыв старого эха');
    }
    // Edits with an intentional gap or threshold can hide an entire attack.
    // Compare the peaks of every other pitch window, even if the whole clip passed.
    for (const [j, [notes, length]] of clip.events.entries()) {
      const start = Math.round(when * sp);
      when += length;
      const end = Math.round(when * sp);
      assert(end > start && end <= buf.length / 2, name + ' · длительность');
      if (cut && start >= half) continue;
      if (clip.second || ['end', 'start', 'gap', 'gate', 'drop', 'sag', 'bits', 'fade'].includes(effect))
        continue;
      let peak = 0;
      for (let pos = start; pos < end; pos++) peak = Math.max(peak, Math.abs(buf.readInt16LE(pos * 2)));
      if (notes.length) {
        const blindDamping = effect === 'damp' && !/-(A02|B02)$/.test(code);
        if (!blindDamping) assert(peak > 36, name + ' · пропала атака ' + (j + 1) + ' · пик ' + peak);
      } else if (!effect) assert.equal(peak, 0, name + ' · звук вместо паузы ' + (j + 1));
    }
    assert.equal(Math.round(when * sp) * 2, buf.length, name);
    if (clip.second)
      assert(Math.abs(clip.second.reduce((t, e) => t + e[1], 0) - when) < 0.001, name + ' · длина партий');
    const sum = createHash('sha256').update(buf).digest('hex');
    let energy = 0;
    for (let i = 0; i < buf.length; i += 2) energy += buf.readInt16LE(i) ** 2;
    assert(energy > 100 * buf.length, name + ' · тишина');
    if (local.has(sum)) {
      conflicts++;
      console.warn('Совпали', name, local.get(sum));
    }
    if (archive.has(sum) && process.env.DM_AUDIT_DUPES) console.log('В серии', name, '=', archive.get(sum));
    if (!archive.has(sum)) archive.set(sum, name);
    local.set(sum, name);
    count++;
  }
  console.log(w.id, local.size, 'звуковых примеров', w.units.length, 'глав');
}
console.log('Проверено', count, 'записей. Уникальных фонограмм', archive.size, 'страниц', pages);
assert(count > 0);
assert.equal(conflicts, 0, 'Замените одинаковые записи внутри книги');
