import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { sessions, shots, shotFor } from '../src/school/hands/scenes';
import { fps, readSelection, linkFor, whole, limit, mark, commonSpan } from '../src/school/hands/timeline';
import { words } from '../server/school/terms/public';
import { lessonById } from '../src/data/lessons';

describe('Живая съёмка', () => {
  it('все три ракурса связаны с разбором, словарём, уроком и автором', () => {
    expect(sessions).toHaveLength(5);
    expect(new Set(sessions.flatMap((s) => s.views))).toEqual(new Set(shots.map((s) => s.id)));
    for (const s of sessions) {
      expect(new Set(s.views.map((k) => shotFor(k).src)).size).toBe(3);
      expect(words.some((w) => w.id === s.id)).toBe(true);
      expect(lessonById(s.lesson).id).toBe(s.lesson);
      expect(s.reference).toMatch(/^https:\/\/www\.(thisisclassicalguitar|justinguitar)\.com\//);
    }
    expect(shots).toHaveLength(13);
    expect(fps).toBe(25);
    const ids = new Set();
    for (const shot of shots) {
      expect(shot.source).toMatch(/^https:\/\/www\.pexels\.com\/video\//);
      expect(shot.credit.length).toBeGreaterThan(5);
      expect(
        readFileSync('public' + shot.poster)
          .subarray(0, 2)
          .toString('hex'),
      ).toBe('ffd8');
      const data = readFileSync('public' + shot.src);
      expect(data.indexOf('vide')).toBeGreaterThan(0);
      expect(data.indexOf('soun')).toBe(-1);
      expect(data.indexOf('moov')).toBeLessThan(data.indexOf('mdat'));
      expect(shot.cues).toHaveLength(3);
      let last = -1;
      for (const c of shot.cues) {
        expect(c.frame).toBeGreaterThan(last);
        last = c.frame;
        expect(c.frame).toBeLessThan(shot.frames);
        ids.add(c.text);
      }
    }
    expect(ids.size).toBe(39);
  });
  it('открывает любую пару, проверяет точные номера кадров и отбрасывает посторонние пути', () => {
    for (const session of sessions)
      for (const view of session.views) {
        const shot = shotFor(view);
        for (const still of shots) {
          const v = { session, shot, frame: shot.frames - 1, still: { shot: still, frame: still.frames - 1 } };
          expect(readSelection(new URL(linkFor(v), 'https://example.org').search)).toEqual(v);
        }
      }
    expect(readSelection('?lesson=__proto__&view=https://example.org&frame=evil&pin=../bad')).toEqual(
      readSelection(''),
    );
    expect(readSelection('?lesson=shift&view=pluck&frame=98').shot.id).toBe('backstage');
    expect(readSelection('?lesson=pick&view=strum&frame=9999').frame).toBe(shotFor('strum').frames - 1);
    expect(limit(shots[0], NaN)).toBe(0);
  });
  it('обе метки остаются в ролике и не могут образовать пустую петлю', () => {
    for (const shot of shots) {
      let cut = whole(shot);
      for (let n = -10; n <= shot.frames + 10; n += 2) {
        for (const k of ['start', 'end'] as const) {
          cut = mark(shot, cut, k, n);
          expect(cut.end - cut.start).toBeGreaterThanOrEqual(4);
          expect(cut.start >= 0 && cut.end < shot.frames).toBe(true);
        }
      }
    }
    expect(mark(shots[0], { start: 35, end: 85 }, 'start', 28)).toEqual({ start: 28, end: 85 });
  });
  it('пересекает два дубля относительно независимых точек касания струны', () => {
    expect(commonSpan([4, 9], [2, 7])).toEqual({ start: -2, end: 2 });
    expect(commonSpan([11, 7], [1, 4])).toEqual({ start: -1, end: 3 });
  });
});
