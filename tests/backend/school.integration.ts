import { allLessons } from '../../src/data/studies';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openLibrary, request } from '../support/library';
import { academySets } from '../../src/data/academy-sets';
import { academyPaths } from '../../src/data/academy-paths';
import { editions, sku } from '../../src/data/catalog';
import { studies } from '../../server/workshops';
import { workById } from '../../server/press';
import { pieces } from '../../server/school/pieces';
import { month } from '../../server/school/month';
import { doctorCases } from '../../server/school/doctor-data';
import type { StudentShelf } from '../../src/school/plan';
import type { Chapter } from '../../src/academy/model';
import type { ProgramCard } from '../../src/school/program-model';
import type { Entry } from '../../src/school/practice/model';

let server: Awaited<ReturnType<typeof openLibrary>>;
beforeAll(async () => {
  server = await openLibrary();
});
afterAll(async () => {
  await server?.close();
});

async function data<T>(path: string, body?: Record<string, unknown>) {
  const response = await request(server.app, '/api/' + path, { body });
  expect(response.statusCode, path).toBe(200);
  expect(response.headers['set-cookie']).toBeUndefined();
  expect(response.headers['cache-control']).toContain('no-store');
  return response.json<T>();
}

async function sound(path: string) {
  const response = await request(server.app, path);
  expect(response.statusCode, path).toBe(200);
  expect(response.headers['content-type']).toBe('audio/wav');
  expect(response.rawPayload.subarray(0, 4).toString()).toBe('RIFF');
  expect(response.rawPayload.subarray(8, 12).toString()).toBe('WAVE');
  expect(response.rawPayload.length).toBeGreaterThan(1000);
}
it('На первом визите видны все материалы, все 30 дней и полные задания всех 30 программ', async () => {
  const index = await data<StudentShelf>('school/me');
  expect(index.books).toHaveLength(editions.length);
  expect(index.lessons.map((l) => l.id)).toEqual(allLessons.map((l) => l.id));
  expect(index.programs).toHaveLength(academySets.length);
  expect(index.month).toHaveLength(30);
  for (const { day, title } of month) {
    const entry = await data<{ day: number; title: string; reference: { title: string; href: string } }>(
      'school/month/' + day,
    );
    expect(entry).toMatchObject({ day, title });
    expect(entry.reference.href).toMatch(/^\/(?:lessons|read)\//);
  }
  let count = 0;
  for (const set of academySets) {
    const plan = await data<ProgramCard>('school/programs/' + set.id);
    expect(plan.stages).toHaveLength(academyPaths[set.id].stages.length);
    for (const [i, part] of plan.stages.entries()) {
      const stage = academyPaths[set.id].stages[i];
      expect(part.work).toEqual({ task: stage.task, pass: stage.pass });
      expect(part.url).toContain('?chapter=' + stage.chapter);
      expect(part.unit).toBe(workById(stage.id)!.units[stage.chapter - 1].title);
      count++;
    }
  }
  expect(count).toBe(201);
});

it('У каждой книги открываются первая и последняя главы, вопросы, решения, печатные страницы и репетиция', async () => {
  let total = 0;
  let chapters = 0;
  for (const book of editions) {
    const id = sku(book);
    const work = workById(id)!;
    const endpoint = 'editions/' + id;
    const details = await data(endpoint);
    expect(details).toEqual(book.facts);
    chapters += work.units.length;
    for (const n of [1, work.units.length]) {
      const base = endpoint + '/chapters/' + n;
      const result = await data<Chapter>(base);
      const source = work.units[n - 1];
      expect(result.count).toBe(work.units.length);
      expect(result.unit.title).toBe(source.title);
      expect(result.unit.prose).toEqual(source.prose);
      expect(result.unit.tasks[0]).not.toHaveProperty('correct');
      expect(result.unit.sheets).toHaveLength(source.sheets.length);
      for (const leaf of result.unit.sheets) expect(leaf).not.toHaveProperty('answer');
      expect(await data(base + '/answers/1', { choice: source.tasks[0].correct })).toMatchObject({
        right: true,
        why: source.tasks[0].why,
      });
      if (source.sheets.length)
        expect(await data(base + '/sheets/1/check', {})).toEqual({ answer: source.sheets[0].answer });
      const page = await request(
        server.app,
        '/api/' + endpoint + '/pages/' + (n === 1 ? 1 : book.pages) + '.webp',
      );
      expect(page.statusCode).toBe(200);
      expect(page.rawPayload.subarray(8, 12).toString()).toBe('WEBP');
    }
    const index = await data<Entry[]>(endpoint + '/practice');
    total += index.length;
    const track = index.at(-1)!;
    const base = endpoint + '/chapters/' + track.chapter;
    expect(await data(base + '/practice/' + track.key)).toBeTruthy();
    await sound('/api/' + base + '/audio/' + track.key + '.wav');
  }
  expect(chapters).toBe(editions.reduce((n, b) => n + b.contents.length, 0));
  expect(total).toBe(4660 + (chapters - 812) * 8);
});

it('Дополнительный разбор и следующее задание есть у всех 100 уроков', async () => {
  expect(studies).toHaveLength(100);
  for (const { id, key, why, follow } of studies) {
    const path = 'lessons/' + id + '/fieldwork';
    expect(await data(path, { choice: key })).toEqual({ correct: true, key, why, follow });
  }
  const first = studies[0];
  const path = 'lessons/' + first.id + '/fieldwork';
  expect(await data(path, { choice: (first.key + 1) % 3 })).toEqual({ correct: false });
  expect(await data(path, { reveal: true })).toMatchObject({ correct: null, why: first.why });
});

it('Все разборы ошибок, звуковые пары, партии и каналы педалборда работают у нового читателя', async () => {
  const cards = await data<{ id: string; sound: boolean; sources: { href: string }[] }[]>('school/doctor');
  expect(cards).toHaveLength(36);
  expect(cards.filter((c) => c.sound)).toHaveLength(29);
  for (const card of cards) {
    const session = await data('school/doctor/' + card.id);
    expect(session).toMatchObject({ id: card.id, first: doctorCases.find((c) => c.id === card.id)!.first });
    expect(card.sources.length).toBeGreaterThan(0);
    for (const source of card.sources) expect(source.href).toMatch(/^\/(?:lessons|read)\//);
    if (card.sound)
      for (const side of ['a', 'b']) await sound('/api/school/doctor/' + card.id + '/' + side + '.wav');
  }
  const list = await data<{ id: string }[]>('school/band');
  expect(list).toHaveLength(300);
  // Isolate each batch of 100 pieces, while retaining the application's per-reader rate limit.
  for (let begin = 0; begin < list.length; begin += 100) {
    const player = await openLibrary();
    try {
      for (const { id } of list.slice(begin, begin + 100)) {
        const res = await request(player.app, '/api/school/band/' + id);
        expect(res.statusCode, id).toBe(200);
        expect(res.json()).toEqual(pieces.find((p) => p.id === id));
      }
    } finally {
      await player.close();
    }
  }
  for (const bank of ['direct', 'electric', 'nylon', 'steel', 'twelve'])
    for (const track of [1, 2, 3]) await sound('/api/school/rig/' + bank + '/' + track + '.wav');
});
it('Поиск и помощник ведут прямо к материалу, включая последнюю книгу', async () => {
  expect(await data('school/find', { query: 'P04 стр. 25' })).toMatchObject({
    hits: expect.arrayContaining([expect.objectContaining({ href: '/read/intervaly/?view=print&paper=25' })]),
  });
  expect(await data('school/coach', { query: 'Как держать гитару стоя?' })).toMatchObject({
    card: { href: '/lessons/hands-03/' },
  });
  const context = { book: 'p48', chapter: 22 };
  expect(await data('school/coach', { query: 'Покажи пример', context })).toMatchObject({
    card: { context, href: '/read/enciklopediya-oborudovaniya/?chapter=22' },
  });
  for (const [url, body] of [
    ['school/find', { query: '' }],
    ['school/coach', { query: 'Покажи пример', context: { ...context, chapter: 999 } }],
    ['lessons/guitars-01/fieldwork', { choice: 4 }],
  ] as const)
    expect((await request(server.app, '/api/' + url, { body })).statusCode).toBe(400);
  for (const url of [
    'editions/p48/chapters/999',
    'editions/p24/pages/999.webp',
    'school/programs/unknown-set',
    'school/band/unknown',
    'school/doctor/unknown',
    'editions/p00/practice',
  ])
    expect((await request(server.app, '/api/' + url)).statusCode).toBe(404);
});
