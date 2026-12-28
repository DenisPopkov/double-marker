import { describe, expect, it } from 'vitest';
import { lessonById } from '../src/data/lessons';
import { month, monthIndex } from '../server/school/month';
import { levelPacks, topicPacks } from '../src/data/packs';
import { bookForProduct } from '../src/data/catalog';
import { pitch, tones } from '../src/academy/model';

describe('Первые 30 дней с гитарой', () => {
  it('Оглавление идёт по порядку и не дублирует задания и объяснения', () => {
    expect(month).toHaveLength(30);
    expect(monthIndex).toEqual(
      month.map(({ day, week, title, goal, minutes, source }) => ({ day, week, title, goal, minutes, source })),
    );
    expect(new Set(monthIndex.map((entry) => entry.title)).size).toBe(30);
    monthIndex.forEach(({ day, week }, i) => {
      expect(day).toBe(i + 1);
      expect(week).toBe(Math.ceil(day / 7));
    });
  });

  it('Первые три дня опираются на две вводные книги', () => {
    const start = monthIndex.slice(0, 3);
    expect(start.map(({ day, source }) => [day, source])).toEqual([
      [1, 'p01'],
      [2, 'p01'],
      [3, 'p02'],
    ]);
    for (const { source } of start) expect(bookForProduct(source)?.facts).toBeTruthy();
  });

  it('Все следующие занятия входят в тетрадь «С нуля» и встречаются в одной тетради по теме', () => {
    const first = levelPacks.find((pack) => pack.id === 'level-0')!;
    for (const { day, source } of monthIndex.slice(3)) {
      expect(lessonById(source).href).toBe('/lessons/' + source + '/');
      expect(
        first.items.some((lesson) => lesson.id === source),
        'День ' + day,
      ).toBe(true);
      expect(
        topicPacks.filter((pack) => pack.items.some((lesson) => lesson.id === source)),
        'День ' + day,
      ).toHaveLength(1);
    }
  });

  it('У каждого дня своё задание, разбор ошибки, облегчённая проба и подсказки к трём инструментам', () => {
    expect(month[0].minutes).toBe(15);
    for (const day of month) {
      expect(day.steps).toHaveLength(4);
      expect(day.steps.reduce((sum, step) => sum + step.minutes, 0)).toBe(day.minutes);
      expect(day.steps.every(({ minutes }) => Number.isInteger(minutes) && minutes > 0)).toBe(true);
      expect(Object.keys(day.variants).sort()).toEqual(['acoustic', 'classical', 'electric']);
      expect(new Set(Object.values(day.variants)).size).toBe(3);
      for (const text of [
        day.intro,
        day.check,
        day.fix,
        day.fallback,
        day.mistake,
        ...Object.values(day.variants),
      ]) {
        expect(text.trim().length, 'День ' + day.day).toBeGreaterThan(25);
      }
      for (const manual of Object.values(day.manuals ?? {})) {
        expect(new URL(manual.href).protocol).toBe('https:');
        expect(manual.title).toContain('англ.');
      }
    }
    expect(new Set(month.flatMap((day) => day.steps.map((item) => item.text))).size).toBe(120);
    expect(new Set(month.flatMap((day) => Object.values(day.variants))).size).toBe(90);
  });

  it('Партитуры читаются по четыре доли до карты из восьми тактов, у финального дубля правильные басы', () => {
    const scores = month.filter((entry) => entry.score);
    for (const { day, score } of scores) {
      expect(score!.legend).toBeTruthy();
      expect(score!.bars.length).toBeGreaterThan(0);
      for (const bar of score!.bars) {
        if (day < 26) expect(bar.trim().split(/\s+/), 'День ' + day + ', такт ' + bar).toHaveLength(4);
      }
    }
    const arrangement = month[25].score!.bars;
    const bass = month[29].score!.bars.map(Number);
    expect(arrangement).toHaveLength(8);
    expect(bass).toEqual(arrangement.map((bar) => (bar.endsWith('Em') ? 6 : 5)));
    expect(bass.map((string) => pitch(string, 0))).toEqual([40, 45, 45, 40, 40, 45, 45, 45]);
  });

  it('В заданных формах есть общий ми и изменяется только верхний голос в паре Am и F/A', () => {
    expect(pitch(6, 5)).toBe(pitch(5, 0));
    expect(tones('022000')).toEqual([40, 47, 52, 55, 59, 64]);
    expect(tones('x02210')).toEqual([45, 52, 57, 60, 64]);
    const shape = (code: string) => tones('xxx' + code);
    const melody = month[19].score!.bars.map((bar) => shape(bar.split(' ')[0]));
    expect(melody).toEqual([
      [57, 60, 64],
      [57, 60, 65],
      [57, 60, 64],
    ]);
    expect(pitch(5, 0) + 12).toBe(pitch(3, 2));
  });
});
