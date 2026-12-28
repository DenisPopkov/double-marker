import Fastify from 'fastify';
import { describe, expect, it, afterAll } from 'vitest';
import { ZodError } from 'zod';
import { Problem } from '../server/common';
import { registerDoctor, doctorIndex } from '../server/school/doctor';
import { doctorCases } from '../server/school/doctor-data';
import { audioForIssue, doctorWav } from '../server/school/doctor-audio';
import { readPath } from '../src/data/presentation';
import { bookForProduct } from '../src/data/catalog';
import { lessonById } from '../src/data/lessons';
import {
  doctorMatches,
  doctorGroups,
  type DoctorStep,
  type DoctorEnd,
  type DoctorCard,
  type DoctorSession,
} from '../src/school/doctor-model';

const app = Fastify();
app.setErrorHandler((err, _req, reply) => {
  if (err instanceof Problem) return reply.code(err.status).send({ code: err.code });
  if (err instanceof ZodError) return reply.code(400).send({ code: 'bad' });
  throw err;
});
await registerDoctor(app);
afterAll(async () => {
  await app.close();
});
const root = '/api/school/doctor';
const get = (suffix = '') => app.inject({ method: 'GET', url: root + suffix });

describe('Гитарный диагност', () => {
  it('У каждого симптома отдельный маршрут, подходящие уроки и три или четыре разных исхода', () => {
    expect(new Set(doctorIndex.map((v) => v.id)).size).toBe(doctorCases.length);
    expect(doctorIndex.length).toBeGreaterThanOrEqual(36);
    expect(new Set(doctorCases.map((v) => v.group))).toEqual(new Set(doctorGroups));
    const titles = new Set();
    for (const item of doctorCases) {
      expect(item.id).toMatch(/^[a-z][a-z0-9-]{0,40}$/);
      expect(item.links.length).toBeGreaterThan(0);
      for (const [key, chapter] of item.links) {
        if (chapter) expect(bookForProduct(key)?.contents[chapter - 1], item.id).toBeTruthy();
        else expect(lessonById(key).href).toBe('/lessons/' + key + '/');
      }
      if (item.reference) expect(new URL(item.reference.href).protocol).toBe('https:');
      const seen = new Set();
      function visit(p: DoctorStep | DoctorEnd, depth: number) {
        expect(depth).toBeLessThanOrEqual(2);
        expect(seen.has(p), item.id).toBe(false);
        seen.add(p);
        if (p.kind === 'end') {
          expect(p.action.length).toBeGreaterThan(50);
          expect(p.check.length).toBeGreaterThan(30);
          expect(titles.has(p.title), p.title).toBe(false);
          titles.add(p.title);
        } else {
          expect(p.instruction.length).toBeGreaterThan(30);
          expect(p.choices).toHaveLength(2);
          expect(p.choices[0].label).not.toBe(p.choices[1].label);
          for (const choice of p.choices) visit(choice.next, depth + 1);
        }
      }
      visit(item.first, 0);
      expect([5, 7]).toContain(seen.size);
    }
  });
  it('Поиск учитывает бытовые формулировки и букву ё', () => {
    for (const [input, id] of [
      ['струна дребезжит', 'buzz'],
      ['ПРОМАХИВАЮСЬ мимо струны', 'miss'],
      ['глохнет соседняя струна', 'neighbor'],
      ['почему комбик фонит', 'hum'],
      ['не попадаю в ритм', 'pulse'],
      ['сбиваюсь со счета', 'rest'],
      ['почему не звучит барре', 'barre'],
      ['задержка в наушниках', 'latency'],
      ['треск в записи', 'buffer'],
    ]) {
      const item = doctorCases.find((entry) => entry.id === id)!;
      expect(doctorMatches(item, input), input).toBe(true);
    }
  });
  it('Аудиопары имеют две разные дорожки и реальные огибающие без переполнения амплитуды', () => {
    for (const { audio, id } of doctorCases) {
      if (!audio) continue;
      const a = doctorWav(audio, 0),
        b = doctorWav(audio, 1);
      expect(a.equals(b), audio).toBe(false);
      const pair = audioForIssue(id, audio);
      for (const [index, bytes] of [a, b].entries()) {
        expect(bytes.toString('ascii', 0, 4)).toBe('RIFF');
        expect(bytes.readUInt32LE(4)).toBe(bytes.length - 8);
        expect(bytes.readUInt32LE(40)).toBe(bytes.length - 44);
        expect(bytes.readUInt32LE(24)).toBe(24000);
        const track = pair.tracks[index];
        expect(track.seconds).toBe((bytes.length - 44) / 48000);
        expect(Math.max(...track.envelope)).toBeLessThanOrEqual(100);
        expect(Math.max(...track.envelope)).toBeGreaterThan(15);
      }
    }
  });
  it('Оглавление ведёт к источникам, а каждое занятие содержит все развилки и обе записи при их наличии', async () => {
    const response = await get();
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toContain('no-store');
    const cards = response.json<DoctorCard[]>();
    expect(cards.map((item) => item.id)).toEqual(doctorCases.map((item) => item.id));
    expect(response.body).not.toContain('envelope');
    for (const [i, item] of doctorCases.entries()) {
      expect(Object.keys(doctorIndex[i]).sort()).toEqual(['id', 'tags', 'title']);
      expect(response.body).not.toContain(item.first.instruction);
      expect(response.body).not.toContain(item.first.ask);
      expect(cards[i].sound).toBe(!!item.audio);
      expect(cards[i].sources.map((source) => source.href)).toEqual(
        item.links.map(([id, chapter]) =>
          chapter ? readPath(bookForProduct(id)!) + '?chapter=' + chapter : lessonById(id).href,
        ),
      );
      const r = await get('/' + item.id);
      expect(r.statusCode, item.id).toBe(200);
      const session = r.json<DoctorSession>();
      expect(session.first).toEqual(item.first);
      if (!item.audio) {
        expect(session.audio).toBeUndefined();
        continue;
      }
      const urls = ['a', 'b'].map((side) => '/' + item.id + '/' + side + '.wav');
      expect(session.audio?.tracks.map((track) => track.url)).toEqual(urls.map((suffix) => root + suffix));
      for (const [side, url] of urls.entries()) {
        const wav = await get(url);
        expect(wav.statusCode, item.id).toBe(200);
        expect(wav.headers['content-type']).toContain('audio/wav');
        expect(wav.headers['cache-control']).toContain('no-store');
        expect(wav.rawPayload.equals(doctorWav(item.audio, side === 0 ? 0 : 1)), url).toBe(true);
      }
    }
  }, 30000);
  it('Неизвестные случаи и отсутствующие записи возвращают корректные ошибки', async () => {
    expect((await get('/pull/a.wav')).statusCode).toBe(404);
    expect((await get('/not-listed')).statusCode).toBe(404);
    expect((await get('/not-listed/a.wav')).statusCode).toBe(404);
    expect((await get('/buzz/secret.wav')).statusCode).toBe(400);
  });
});
