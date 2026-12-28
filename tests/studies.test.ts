import { describe, expect, it } from 'vitest';
import { allLessons, videoLessons, sections, volumes } from '../src/data/studies';
import { selections, numbers, reference } from '../src/data/studies/selection';
import { movie, rate, fps } from '../server/school/study-movie';
import { validItem } from '../src/school/sync-schema';
import { continuation, workbookFor } from '../src/lib/progress';
import { lookUp } from '../server/school/find';

describe('Самостоятельная практика по книгам', () => {
  it('в каждом томе восемь отдельных задач, подтверждённые ссылки и три разных ответа', () => {
    expect(allLessons).toHaveLength(500);
    expect(videoLessons).toHaveLength(400);
    expect(volumes).toHaveLength(50);
    expect(sections.map((v) => v.count)).toEqual([80, 80, 80, 80, 80]);
    expect(sections.reduce((n, v) => n + v.count, 0)).toBe(videoLessons.length);
    for (const key of ['id', 'href', 'title'] as const)
      expect(new Set(allLessons.map((l) => l[key])).size, key).toBe(allLessons.length);
    for (const key of ['lead', 'text', 'mistake', 'question', 'because'] as const)
      expect(new Set(videoLessons.map((l) => l[key])).size, key).toBe(videoLessons.length);
    expect(new Set(videoLessons.flatMap((l) => l.steps)).size).toBe(videoLessons.length * 2);
    const distribution = [0, 0, 0];
    for (const [i, v] of volumes.entries()) {
      expect(v.items.map((l) => l.chapter)).toEqual(selections[i]);
      expect(new Set(v.items.map((l) => l.chapter)).size).toBe(8);
      for (const l of v.items) {
        const p = reference(l.number);
        expect(l.href).toBe(p.href);
        expect(l.topic.id).toBe(p.id);
        expect(l.page).toBe('/read/' + v.book.slug + '/?chapter=' + p.chapter);
        expect(l.video).toBe('/api/studies/' + l.number + '.mp4');
        expect(new Set(l.choices).size, l.id).toBe(3);
        expect(l.choices[l.answerIndex]).toBe(l.correct);
        distribution[l.answerIndex]++;
        expect(l.question, l.id).toMatch(/\?$/);
        expect(l.text.length, l.id).toBeGreaterThan(84);
        expect(
          l.steps.every((s) => s.length >= 50),
          l.id,
        ).toBe(true);
        expect(l.mistake.length, l.id).toBeGreaterThan(45);
        expect(l.because.length, l.id).toBeGreaterThan(35);
        expect(
          [l.title, l.text, l.lead, ...l.steps, l.mistake, l.question, l.answer, ...l.choices].join(' '),
          l.id,
        ).not.toMatch(/undefined|\[object |[;]|\s{2,}/);
      }
    }
    for (const n of distribution) expect(n).toBeGreaterThan(videoLessons.length / 4);
  });
  it('у всех видео два такта, ровный отсчёт, текстовая расшифровка нот и совпадающее время', () => {
    expect(numbers).toEqual(Array.from({ length: 400 }, (_, i) => 101 + i));
    const bars = new Set<string>();
    for (const n of numbers) {
      const scene = movie(n);
      const l = videoLessons[n - 101];
      if (l) expect(scene.title, l.id).toBe(volumes[Math.floor((n - 101) / 8)].book.contents[l.chapter - 1]);
      expect(scene.start).toBe(scene.split - scene.start);
      expect(scene.end).toBe(scene.bars[1].samples + scene.split);
      expect(scene.frames / fps).toBeCloseTo(scene.end / rate + 0.55, 0);
      const pair = scene.bars.map((b) => b.cells.map((c) => [c.text, c.len, c.accent]));
      expect(pair[0], String(n)).not.toEqual(pair[1]);
      bars.add(JSON.stringify(pair));
      for (const b of scene.bars) {
        expect(b.clip.bpm).toBe(scene.bpm);
        expect(b.ticks).toBe(b.cells.reduce((sum, c) => sum + c.len, 0));
        expect(b.cells.every((c) => c.text.length > 3 && !c.text.includes('undefined'))).toBe(true);
      }
    }
    expect(bars.size).toBe(400);
  });
  it('сохраняет номера всех уроков, не записывая их как страницы тетради', () => {
    const ids = allLessons.map((l) => l.id);
    expect(validItem('dm.lessons.v1', ids)).toBe(true);
    expect(validItem('dm.lessons.v1', ['practice-101', 'practice-101'])).toBe(false);
    for (const id of ['practice-100', 'practice-501', 'practice-101:level-0', 'practice-299x'])
      expect(validItem('dm.recent.v1', id)).toBe(false);
    for (const id of ['practice-101', 'practice-500', 'practice-299', 'practice-110']) {
      expect(validItem('dm.recent.v1', id), id).toBe(true);
      expect(workbookFor(id)).toBeUndefined();
      expect(validItem('dm.workbooks.v1', { 'level-0': id })).toBe(false);
    }
    expect(continuation('practice-101', new Set(['practice-101']), ids, [])?.id).toBe('practice-102');
    expect(continuation('practice-101', new Set(ids), ids, [])?.repeat).toBe(true);
  });
  it('находит новую задачу по названию и указывает на практическую часть', () => {
    for (const l of [videoLessons[0], videoLessons.at(-1)!]) {
      const entry = lookUp(l.title).hits.find((h) => h.id === l.id);
      expect(entry).toMatchObject({ kind: 'lesson', href: l.href, practice: l.href + '#practice' });
    }
  });
});
