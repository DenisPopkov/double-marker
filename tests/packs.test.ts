import { describe, expect, it } from 'vitest';
import { lessons } from '../src/data/lessons';
import { topics, levels } from '../src/data/topics';
import {
  packs,
  levelPacks,
  topicPacks,
  workbookStart,
  packFlow,
  packByTopic,
  packPath,
  packPdf,
  packType,
  workbookPages,
  workbookTocPages,
} from '../src/data/packs';

describe('Состав тетрадей', () => {
  it('разделяет библиотеку по десяти темам и четырём уровням без потерь или повторов внутри серии', () => {
    expect(packs).toHaveLength(14);
    expect(topicPacks).toHaveLength(10);
    expect(levelPacks).toHaveLength(4);
    const all = lessons.map((l) => l.id).sort();
    for (const series of [levelPacks, topicPacks]) {
      expect(series.flatMap((p) => p.items.map((l) => l.id)).sort()).toEqual(all);
    }
    for (const topic of topics) {
      const pack = packByTopic(topic.id);
      expect(pack.kind).toBe('topic');
      expect(packType(pack)).toBe('По теме');
      expect(pack.topic).toBe(topic);
      expect(pack).not.toHaveProperty('price');
      expect(pack.items).toEqual(lessons.filter((l) => l.topic.id === topic.id));
    }
    for (const [level, pack] of levelPacks.entries()) {
      expect(pack.level).toBe(level);
      expect(pack.kind).toBe('level');
      expect(packType(pack)).toBe('По уровню');
      expect(pack.title).toBe(levels[level]);
      expect(pack.items).toEqual(lessons.filter((l) => l.level === level));
    }
  });

  it('отделяет маршруты тетрадей от тем, общего списка и первых шагов', () => {
    const keys = ['all', 'start', ...topics.map((t) => t.id), ...packs.map(packFlow)];
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(packs.map((p) => p.number)).size).toBe(14);
    expect(new Set(packs.map(packPath)).size).toBe(14);
    expect(new Set(packs.map(packPdf)).size).toBe(14);
    for (const pack of packs) {
      expect(packPath(pack)).toBe('/packs/' + pack.id + '/');
      expect(packPdf(pack)).toBe('/api/editions/' + pack.id + '/file');
      expect(pack.number).toMatch(pack.kind === 'topic' ? /^Т\d{2}$/ : /^У\d{2}$/);
    }
  });

  it('даёт прямые ссылки на все уроки и точные страницы заданий с ответами в PDF', () => {
    for (const pack of packs) {
      expect(pack).not.toHaveProperty('price');
      const ids = pack.items.map((item) => item.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBeGreaterThan(0);
      for (const [i, item] of pack.items.entries()) {
        expect(item.href).toBe('/lessons/' + item.id + '/');
        const answer = workbookStart(pack.items.length, i) + 2;
        expect(answer).toBe(1 + Math.ceil(pack.items.length / 21) + (i + 1) * 3);
        if (i === ids.length - 1) expect(answer).toBe(workbookPages(pack));
      }
    }
  });

  it('сравнивает тетради без повторного счёта одних и тех же уроков', () => {
    const a = packByTopic('sound').items.map((l) => l.id);
    const b = levelPacks[0].items.map((l) => l.id);
    expect(a.filter((id) => b.includes(id))).toHaveLength(8);
    expect(new Set([...a, ...b]).size).toBe(44);
  });

  it('добавляет обложку и достаточно места для оглавления на границе 21 строки', () => {
    expect([1, 21, 22, 42, 43].map(workbookTocPages)).toEqual([1, 1, 2, 2, 3]);
    expect(topicPacks.every((p) => workbookPages(p) === 32)).toBe(true);
    for (const p of levelPacks)
      expect(workbookPages(p)).toBe(1 + Math.ceil(p.items.length / 21) + 3 * p.items.length);
  });
});
