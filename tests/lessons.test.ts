import { describe, expect, it } from 'vitest';
import { firstSteps, forTopic, lessonById, lessons, totalMinutes } from '../src/data/lessons';
import { gearTopics, routes } from '../src/data/gear';
import {
  duration,
  groups,
  lessonCount,
  levelName,
  levels,
  countText,
  topicById,
  topicPath,
  topics,
} from '../src/data/topics';

describe('Библиотека занятий', () => {
  it('содержит десять упорядоченных тем и сто отдельных страниц', () => {
    expect(topics.map((topic) => topic.id)).toEqual([
      'sound',
      'guitars',
      'hands',
      'rhythm',
      'notes',
      'harmony',
      'cables',
      'amps',
      'pedals',
      'processors',
    ]);
    expect(new Set(topics.map((t) => t.group))).toEqual(new Set(groups.map((_, i) => i)));
    expect(lessons).toHaveLength(100);
    expect(new Set(lessons.map((l) => l.href)).size).toBe(100);
    expect(topics.flatMap(forTopic)).toEqual(lessons);
    for (const topic of topics) {
      expect(topicById(topic.id)).toBe(topic);
      expect(topic).not.toHaveProperty('price');
      expect(topicPath(topic)).toBe('/topics/' + topic.id + '/');
      expect(topic.kit.trim()).not.toBe('');
      const items = forTopic(topic);
      expect(items).toHaveLength(10);
      for (const [i, lesson] of items.entries()) {
        const id = topic.id + '-' + String(i + 1).padStart(2, '0');
        expect(lessonById(id)).toBe(lesson);
        expect(lesson.position).toBe(i + 1);
        expect(lesson.href).toBe('/lessons/' + id + '/');
      }
    }
    expect(() => lessonById('hands-11')).toThrow();
  });

  it('сохраняет порядок первых шагов от знакомства со звуком к чистой ноте', () => {
    expect(firstSteps.map((l) => l.id)).toEqual(['sound-01', 'guitars-01', 'hands-02', 'hands-05', 'hands-08']);
    expect(totalMinutes(firstSteps)).toBe(firstSteps.reduce((sum, item) => sum + item.minutes, 0));
    expect(totalMinutes([])).toBe(0);
  });

  it('даёт каждому уроку самостоятельный разбор, практику и самопроверку', () => {
    expect(levels).toHaveLength(4);
    expect(new Set(lessons.map((l) => l.level))).toEqual(new Set([0, 1, 2, 3]));
    for (const l of lessons) {
      expect(l.title.length, l.id).toBeLessThanOrEqual(55);
      expect(l.lead.match(/[.!?]/g), l.id).toHaveLength(1);
      expect(Number.isInteger(l.minutes) && l.minutes > 0, l.id).toBe(true);
      expect(levelName(l.level)).toBe(levels[l.level]);
      expect(l.body, l.id).toHaveLength(3);
      for (const paragraph of l.body) {
        const sentences = paragraph.split(/[.!?]+\s+/u).length;
        expect(sentences, l.id).toBeGreaterThanOrEqual(2);
        expect(sentences, l.id).toBeLessThanOrEqual(4);
      }
      expect(l.steps, l.id).toHaveLength(3);
      expect(l.question, l.id).toMatch(/\?$/);
      const text = [l.lead, ...l.body, ...l.steps, l.mistake, l.question, l.answer];
      expect(
        text.every((s) => s.trim().length > 0),
        l.id,
      ).toBe(true);
      const words = text.join(' ').split(/\s+/u).length;
      expect(words, l.id).toBeGreaterThanOrEqual(130);
      expect(words, l.id).toBeLessThanOrEqual(230);
    }
    for (const key of ['title', 'lead', 'question', 'answer'] as const) {
      expect(new Set(lessons.map((l) => l[key].trim())).size, key).toBe(lessons.length);
    }
  });
});

describe('Подключение гитары', () => {
  it('последовательно ведёт сигнал к усилителю, наушникам или компьютеру', () => {
    expect(gearTopics).toEqual(['guitars', 'cables', 'amps', 'pedals', 'processors']);
    expect(routes.map((r) => r.steps.map(([icon]) => icon))).toEqual([
      ['guitars', 'cables', 'amps'],
      ['guitars', 'cables', 'pedals', 'amps'],
      ['guitars', 'processors', 'phones'],
      ['guitars', 'processors', 'tape'],
    ]);
    for (const route of routes) {
      expect(route.hint.trim()).not.toBe('');
      for (const [, title, instruction, id] of route.steps) {
        expect(title.trim()).not.toBe('');
        expect(instruction.trim()).not.toBe('');
        expect(gearTopics).toContain(lessonById(id).topic.id);
      }
    }
  });
});

describe('Счётчики библиотеки', () => {
  it.each([
    [0, 'уроков', 'тетрадей'],
    [1, 'урок', 'тетрадь'],
    [3, 'урока', 'тетради'],
    [11, 'уроков', 'тетрадей'],
    [14, 'уроков', 'тетрадей'],
    [21, 'урок', 'тетрадь'],
    [32, 'урока', 'тетради'],
    [111, 'уроков', 'тетрадей'],
  ] as const)('учитывает исключения при числе %i', (count, lesson, pack) => {
    expect(lessonCount(count)).toBe(count + '\u00a0' + lesson);
    expect(countText(count, 'тетрадь', 'тетради', 'тетрадей')).toBe(count + '\u00a0' + pack);
  });
  it('показывает полные и неполные часы и не разрывает число с единицей', () => {
    expect(duration(0)).toBe('0\u00a0мин');
    expect(duration(59)).toBe('59\u00a0мин');
    expect(duration(60)).toBe('1\u00a0ч');
    expect(duration(121)).toBe('2\u00a0ч 1\u00a0мин');
  });
});
