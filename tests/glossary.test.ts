import { it, expect, describe } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { glossary } from '../server/school/terms/rows';
import { words } from '../server/school/terms/public';
import { dictionary } from '../server/school/glossary';
import { spokenTerms } from '../scripts/voice/terms';
import { byTerm } from '../src/school/atlas/directory';
import {
  clear,
  indexed,
  findWords,
  fromURL,
  readSaved,
  selected,
  locationFor,
  atlasLookup,
  initialOf,
} from '../src/school/glossary/model';
import { demoFor, plucks } from '../src/school/glossary/sounds';
import hints from '../src/data/term-hints.json';
import voices from '../src/data/term-voices.json';
const list = indexed(words);
const matches = (q: string) => findWords(list, { ...clear, q }, []);
describe('Музыкальный словарь', () => {
  it('открывает все статьи из энциклопедии и каждую подсказку из читалки', () => {
    expect(words.length).toBeGreaterThanOrEqual(365);
    expect(
      words.every((w) => w.name && w.brief.length > 36 && w.example.length > 55 && w.aliases.length > 1),
    ).toBe(true);
    for (const { term, chapter } of byTerm)
      expect(matches(atlasLookup(term))[0]?.atlas?.chapter, term).toBe(chapter);
    for (const term of dictionary) {
      const id = hints[term.name as keyof typeof hints];
      expect(words.find((w) => w.id === id)).toMatchObject({ name: term.name, sound: { notes: term.notes } });
    }
    expect(Object.values(hints)).toHaveLength(dictionary.length);
  });
  it('все 1 095 переходов, номера страниц и примеры существуют', () => {
    const names = new Set(words.map((w) => w.name)),
      keys = new Set(words.map((w) => w.id));
    expect(names.size).toBe(words.length);
    expect(keys.size).toBe(words.length);
    for (const w of words) {
      expect(w.related, w.id).toHaveLength(3);
      expect(new Set([...w.related, w.id]).size, w.id).toBe(4);
      expect(
        w.related.every((id) => keys.has(id)),
        w.id,
      ).toBe(true);
      expect(w.lesson.href).toMatch(/^\/read\/[\w-]+\/\?chapter=\d+$/);
      expect(w.lesson.page).toBeGreaterThan(0);
      expect(w.lesson.chapter.length).toBeGreaterThan(1);
      expect(w.lesson.clips.length).toBeGreaterThan(0);
      expect(w.lesson.clips.every((x) => x.length > 0)).toBe(true);
      expect(matches(w.name)[0]?.id, w.name).toBe(w.id);
    }
  });
  it('ищет по написанию, знаку, английскому названию и форме слова', () => {
    for (const [q, id] of Object.entries({
      '♯': 'sharp',
      '#': 'sharp',
      '♭': 'flat',
      '♮': 'natural',
      барре: 'barre',
      хорУс: 'chorus-effect',
      'P.M.': 'palm-mute',
      XLR: 'xlr',
      кабеля: 'cable',
      'дроп д': 'drop-d',
      септаккорда: 'seventh-chord',
      'HammER-ON': 'hammer',
      pima: 'pima',
      CAGED: 'caged',
      '3/4': 'time',
      квинты: 'fifth',
      'power chord': 'power-chord',
      'Босса-нова': 'bossa',
    })) {
      expect(matches(q)[0]?.id, q).toBe(id);
    }
    expect(matches('никогданетакого')).toEqual([]);
  });
  it('ссылки, фильтры и избранное сохраняют состояние', () => {
    for (const w of words) {
      const f = { q: 'слово ♯', section: w.section, initial: initialOf(w.name), saved: true, word: w.id };
      expect(fromURL(locationFor(f).split('?')[1], words)).toEqual(f);
      expect(selected(words, [], f)).toBe(w);
    }
    expect(selected(words, words, { ...clear, word: 'bad' })).toBeUndefined();
    expect(readSaved('["unknown","tone","tone"]', words)).toEqual(['tone']);
    expect(() => readSaved('false', words)).toThrow();
    expect(findWords(list, { ...clear, saved: true }, ['delay']).map((w) => w.id)).toEqual(['delay']);
  });
  it('для всех определений есть проверенная свежая русская озвучка и 48 отсчётов огибающей', () => {
    const terms = spokenTerms();
    expect(terms).toHaveLength(glossary.length);
    for (const { id, source, lines } of terms) {
      const rec = voices[id as keyof typeof voices];
      expect(rec.source, id).toBe(source);
      expect(rec.peaks).toMatch(/^[\da-z]{48}$/);
      expect(rec.ms).toBeGreaterThan(2000);
      expect(lines.join(' ')).not.toMatch(/[A-Za-z0-9♯♭]/);
      const file = readFileSync('public/terms/' + id + '.mp3');
      expect(file.length, id).toBe(rec.size);
      expect(createHash('sha256').update(file).digest('hex'), id).toBe(rec.sha256);
    }
  });
  it('повтор во второй половине примера дилея совпадает с заданием', () => {
    const w = words.find((x) => x.id === 'delay')!;
    const demo = demoFor(w)!;
    expect(w.example).toContain('100 четвертей');
    expect(w.example).toContain('600 мс');
    const rate = 12000;
    const x = plucks(demo, rate);
    const attack = Math.round(rate * ((demo.spacing ?? 0) + 0.6));
    const peak = (i: number) => Math.max(...x.slice(i, i + 300).map((v) => Math.abs(v)));
    expect(peak(attack)).toBeGreaterThan(peak(attack - 400) * 1.7);
  });
  it('в звуках для сравнения нет тишины, бесконечностей и перегруза', () => {
    let total = 0;
    for (const word of words) {
      const demo = demoFor(word);
      if (!demo) continue;
      total++;
      const samples = plucks(demo, 12000);
      expect(
        samples.every((x) => Number.isFinite(x) && Math.abs(x) < 1),
        word.id,
      ).toBe(true);
      expect(
        samples.some((x) => Math.abs(x) > 0.05),
        word.id,
      ).toBe(true);
    }
    expect(total).toBeGreaterThanOrEqual(90);
  }, 25000);
});
