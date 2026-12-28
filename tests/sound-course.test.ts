import { it, expect } from 'vitest';
import { soundCourse, sourceLinks } from '../src/school/sound-course';
import { places, styles, fourCables, planKit, type Place, type Style } from '../src/school/gear-planner';
import { lessonById } from '../src/data/lessons';
import { existsSync } from 'node:fs';
import { activities } from '../src/school/directory';
import { lookUp } from '../server/school/find';

it('Для каждого занятия есть источник и одна проверка', () => {
  expect(soundCourse).toHaveLength(16);
  for (const u of soundCourse) {
    expect(u.refs.every((k) => new URL(sourceLinks[k][1]).protocol === 'https:') && u.refs.length > 0).toBe(
      true,
    );
    expect(u.options[u.correct], u.title).toBeTruthy();
    expect(new Set(u.options).size).toBe(3);
    if (u.route) expect(lessonById(u.route).href, u.route).toMatch(/^\/lessons\//);
  }
  expect(new Set(fourCables.map((x) => x[1])).size).toBe(4);
  expect(activities.length).toBeGreaterThanOrEqual(12);
  expect(new Set(activities.map((a) => a.href)).size).toEqual(activities.length);
  for (const { href } of activities) expect(existsSync('src/pages' + href + 'index.astro'), href).toBe(true);
});
it('Комплект соответствует выбранным условиям и позволяет сверить цепочку от инструмента до динамика', () => {
  for (const p of Object.keys(places) as Place[])
    for (const s of Object.keys(styles) as Style[])
      for (const own of [true, false])
        for (const pedal of [true, false]) {
          const { items, signal, warnings } = planKit(p, s, own, pedal);
          expect(items.length).toBeGreaterThanOrEqual(2);
          expect(items.every((i) => i.name && i.why)).toBe(true);
          expect(signal.length).toBeGreaterThan(1);
          expect(new Set(items.map((i) => i.name)).size).toEqual(items.length);
          expect(JSON.stringify({ items, signal, warnings })).not.toMatch(
            /₽|бюджет|ориентир|price|cost|рубл/iu,
          );
          expect(items.some((i) => /гитара/i.test(i.name))).toBe(!own);
          const acoustic = s === 'classic' || s === 'folk';
          if (p === 'studio') expect(signal).toContain(acoustic ? 'XLR' : 'Hi-Z');
          if (p === 'quiet' && !acoustic) expect(signal.at(-1)).toBe('Наушники');
          if (p === 'band' && acoustic) expect(signal).toContain('DI');
          const overdrive = (p === 'room' || p === 'band') && s === 'rock' && pedal;
          expect(signal.includes('Перегруз')).toBe(overdrive);
          if (overdrive) expect(signal.slice(1, 5)).toEqual(['TS', 'Перегруз', 'TS', 'Input комбика']);
        }
});
it('Поиск направляет сразу в проверки техники и аппаратуры', () => {
  for (const [query, id] of [
    ['почему дребезжат струны', 'buzz'],
    ['фонит комбик', 'hum'],
  ]) {
    const match = lookUp(query, 3).hits.find((h) => h.kind === 'issue');
    expect(match?.href).toBe('/school/doctor/?issue=' + id);
    expect(match?.practice).toBe(match?.href);
    expect(match).not.toHaveProperty('locked');
  }
});
