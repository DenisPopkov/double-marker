import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { studentShelf } from '../server/school/shelf';
import { books, editions, sku } from '../src/data/catalog';
import { packPath, topicPacks } from '../src/data/packs';
import { bookPath, readPath } from '../src/data/presentation';
import { SkillMap, skillRoute } from '../src/school/SkillMap';
import { courseOrder, schedule, suggest, type StudentShelf } from '../src/school/plan';
import {
  defaults,
  goals,
  profile,
  profileKey,
  schoolInstruments,
  skills,
  type Profile,
  type PracticeLog,
} from '../src/school/profile';
import { validItem } from '../src/school/sync-schema';

const day = '2026-12-27';
const complete = studentShelf();
const queue = (shelf: StudentShelf, settings: Partial<Profile>, done: string[] = []) =>
  suggest(shelf, { ...defaults, ...settings }, new Set(done), [], day);
const kinds = Object.keys(schoolInstruments) as Profile['instrument'][];
const levels = [0, 1, 2, 3] as const;
const allSkills = Object.keys(skills) as (keyof typeof skills)[];

describe('Маршруты и каталог школы', () => {
  it('даёт прямые ссылки на занятия и укладывается в отведённое время при любом профиле', () => {
    const links = new Set([
      ...complete.books.map((b) => b.href + '?chapter=1'),
      ...complete.lessons.map((l) => l.href),
      ...complete.month.map((m) => '/school/month/?day=' + m.day),
    ]);
    for (const instrument of kinds)
      for (const level of levels)
        for (const goal of Object.keys(goals) as Profile['goal'][]) {
          const rows = queue(complete, { instrument, goal, level });
          expect(rows.length).toBeGreaterThan(0);
          expect(new Set(rows.map((row) => row.ref)).size).toBe(rows.length);
          expect(rows.filter((row) => !links.has(row.href))).toEqual([]);
          for (const minutes of [5, 15, 30, 60] as const) {
            const slots = schedule({ ...defaults, instrument, level, goal, minutes }, rows);
            expect(slots.every((slot) => slot.time > 0)).toBe(true);
            expect(slots.reduce((sum, slot) => sum + slot.time, 0)).toBe(minutes);
          }
        }
  });

  it('передаёт для описания только заголовок и адрес опубликованного издания', () => {
    for (const b of books) {
      if (!b.facts) expect(complete.catalog?.[sku(b)]).toBeUndefined();
      else expect(complete.catalog?.[sku(b)]).toEqual({ title: b.title, href: bookPath(b) });
    }
    for (const pack of topicPacks)
      expect(complete.catalog?.[pack.id]).toEqual({ title: pack.title, href: packPath(pack) });
    expect(Object.keys(complete.catalog!)).toHaveLength(editions.length + topicPacks.length);
  });

  it('ведёт из карты навыков прямо к уроку или читалке', () => {
    const b = editions.find((b) => sku(b) === 'p37')!;
    const technique = skillRoute('technique', complete, 'electric').find((x) => x.id === 'p37');
    const sound = skillRoute('sound', complete).find((x) => x.id === 'amps-05');
    expect(technique?.href).toBe(readPath(b));
    expect(sound?.href).toBe('/lessons/amps-05/');
    for (const k of allSkills)
      for (const i of kinds) {
        const path = skillRoute(k, complete, i);
        expect(path.length).toBeGreaterThanOrEqual(4);
        expect(new Set(path.map((x) => x.id)).size).toBe(path.length);
        for (const { href } of path) expect(href).toMatch(/^\/(read|lessons)\/[^?]+\/$/);
      }
  });

  it('сохраняет четыре начальных шага на карте и отмечает только следующий шаг', () => {
    const html = renderToStaticMarkup(
      createElement(SkillMap, { shelf: complete, initial: 'technique', done: new Set<string>() }),
    );
    expect(html.match(/<li /g)).toHaveLength(4);
    expect(html).toContain('href="/read/odna-nota/"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('/search/');
    const steps = skillRoute('technique', complete);
    const done = new Set(
      steps
        .slice(
          0,
          steps.findIndex((x) => x.id === 'p37'),
        )
        .map((x) => x.id),
    );
    const more = renderToStaticMarkup(
      createElement(SkillMap, { shelf: complete, initial: 'technique', done, level: 3 }),
    );
    const current = more.match(/<li [^>]*aria-current="step"[^>]*>.*?<\/li>/g);
    expect(current).toHaveLength(1);
    expect(current![0]).toContain(complete.books.find((x) => x.id === 'p37')!.href);
  });
});

describe('План по инструменту, цели и опыту', () => {
  it('распределяет всю вторую серию по целям и показывает опубликованные ступени в карте', () => {
    const ordered = new Set<string>();
    const mapped = new Set<string>();
    for (const instrument of kinds) {
      for (const branch of allSkills)
        for (const step of skillRoute(branch, complete, instrument)) mapped.add(step.id);
      for (const level of levels)
        for (const goal of Object.keys(goals) as Profile['goal'][]) {
          const order = courseOrder({ ...defaults, goal, instrument, level });
          expect(new Set(order).size).toBe(order.length);
          for (const id of order) ordered.add(id);
        }
    }
    for (let n = 24; n <= 48; n++) {
      const id = 'p' + n;
      expect(ordered.has(id), id).toBe(true);
      expect(mapped.has(id), id).toBe(!!complete.catalog?.[id]);
    }
  });

  it.each([
    ['acoustic', 'p24'],
    ['electric', 'p25'],
    ['classical', 'p26'],
    ['bass', 'p40'],
  ] as const)(
    'начинает на своём инструменте %s и не перескакивает на другой учебник начального уровня',
    (instrument, id) => {
      const route = queue(complete, { instrument });
      expect(route[0].ref).toBe(id + '-1');
      for (const old of ['p24', 'p25', 'p26', 'p40'])
        if (old !== id) expect(route.some((x) => x.ref.startsWith(old + '-'))).toBe(false);
    },
  );

  it('ставит вводную книгу раньше сложной техники и сохраняет место в начатом разделе', () => {
    const opts: Profile = { ...defaults, instrument: 'electric', goal: 'solo' };
    const rows = queue(complete, opts);
    expect(rows[0].ref).toBe('p25-1');
    expect(rows.map((x) => x.ref)).toContain('p37-1');
    const resumed = suggest(complete, opts, new Set(), [], day, { p37: 2 });
    expect(resumed[0].ref).toBe('p25-1');
    expect(resumed.map((x) => x.ref)).toContain('p37-2');
    expect(resumed.map((x) => x.ref)).not.toContain('p37-1');
  });

  it('учитывает уровень и сохраняет текущую главу при смене цели', () => {
    expect(queue(complete, { instrument: 'electric', goal: 'solo', level: 1 })[0].ref).toBe('p14-1');
    expect(queue(complete, { instrument: 'electric', goal: 'solo', level: 3 })[0].ref).toBe('p37-1');
    expect(queue(complete, { instrument: 'classical', goal: 'solo', level: 3 })[0].ref).toBe('p34-1');
    expect(queue(complete, { goal: 'writing', level: 1 })[0].ref).toBe('p42-1');
    expect(queue(complete, { goal: 'stage', level: 3 })[0].ref).toBe('p44-1');
    const opts: Profile = { ...defaults, instrument: 'electric', goal: 'solo', level: 3 };
    const active = suggest(complete, opts, new Set(), [], day, { p37: 7 })[0];
    expect(active.ref).toBe('p37-7');
    expect(active.href).toBe(complete.books.find((x) => x.id === 'p37')!.href + '?chapter=7');
    const log: PracticeLog[] = [{ date: day, minutes: 15, skill: 'technique', quality: 3, source: active.ref }];
    expect(suggest(complete, opts, new Set(), log, day, { p37: 7 })[0].ref).toBe('p37-8');
    expect(suggest(complete, opts, new Set(), log, '2027-01-03', { p37: 8 })[0]).toMatchObject({
      ref: 'p37-7',
      type: 'repeat',
    });
  });

  it('не выдаёт шестиструнную вводную и календарь для баса, даже при старых записях журнала', () => {
    const log: PracticeLog[] = ['day-2', 'p01-1', 'p25-4', 'p40-99'].map((source) => ({
      source,
      date: '2026-12-01',
      minutes: 5,
      quality: 1,
      skill: 'technique',
    }));
    const opts: Profile = { ...defaults, instrument: 'bass', minutes: 30 };
    const rows = suggest(complete, opts, new Set(), log, day);
    expect(rows[0].ref).toBe('p40-1');
    expect(
      rows.every((x) => !x.href.includes('/month/') && !x.href.includes('intro=') && !x.ref.startsWith('p01-')),
    ).toBe(true);
    const blocks = schedule(opts, rows);
    expect(blocks[0].tip).toContain('баса');
    expect(blocks.reduce((n, b) => n + b.time, 0)).toBe(30);
    expect(queue(complete, {}, ['day-1'])[0].ref).toBe('day-2');
    expect(queue(complete, { instrument: 'bass', level: 2, goal: 'stage' })[0].ref).toBe('p43-1');
  });
});

describe('Профиль басиста', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('сохраняет настройку профиля и отдельно проверяет ограничения вводной и календаря', () => {
    const setting = { ...defaults, instrument: 'bass' };
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (key === profileKey ? JSON.stringify(setting) : null),
    });
    expect(profile()).toEqual(setting);
    expect(validItem(profileKey, setting)).toBe(true);
    expect(validItem(profileKey, { ...setting, instrument: 'constructor' })).toBe(false);
    const intro = { instrument: 'acoustic', left: false, step: 0, done: false, heard: [] };
    const month = { day: 1, instrument: 'classical', done: {}, checks: {} };
    expect(validItem('dm.month.v1', month)).toBe(true);
    expect(validItem('dm.intro.v1', intro)).toBe(true);
    expect(validItem('dm.month.v1', { ...month, instrument: 'bass' })).toBe(false);
    expect(validItem('dm.intro.v1', { ...intro, instrument: 'bass' })).toBe(false);
  });
});
