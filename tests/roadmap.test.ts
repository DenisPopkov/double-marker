import { describe, expect, it } from 'vitest';
import { books } from '../src/data/catalog';
import { roadmap } from '../src/data/roadmap';
import { topics } from '../src/data/topics';

describe('Редакционный план', () => {
  it('сводит десять предложений к семи существующим рукописям и трём новым позициям', () => {
    // Only the original 18 codes existed at the time these ten briefs were written.
    const seen = new Set(books.filter((b) => Number(b.id.slice(1)) <= 18).map((book) => book.id as string));
    expect(roadmap).toHaveLength(10);
    expect(new Set(roadmap.map((entry) => entry.title)).size).toBe(10);
    expect(new Set(roadmap.map((entry) => entry.slot)).size).toBe(10);
    expect(roadmap.filter((entry) => entry.treatment === 'new').map((entry) => entry.slot)).toEqual([
      'P19',
      'P20',
      'P21',
    ]);
    for (const brief of roadmap) {
      expect(seen.has(brief.slot)).toBe(brief.treatment === 'revision');
      expect(brief.related.every((id) => id !== brief.slot && seen.has(id))).toBe(true);
      seen.add(brief.slot);
    }
    expect(seen.size).toBe(21);
    expect(books.find((b) => b.id === 'P19')?.slug).toBe('ot-riffa-k-pripevu');
    expect(
      books
        .filter((b) => Number(b.id.slice(1)) <= 48 && !seen.has(b.id))
        .map((b) => b.id)
        .sort(),
    ).toEqual(Array.from({ length: 27 }, (_, i) => 'P' + (22 + i)));
  });

  it('связывает каждый редакционный план с готовой книгой, проверяет содержание и оформление', () => {
    for (const brief of roadmap) {
      expect(brief.status).toBe('completed');
      expect(books.find((book) => book.id === brief.slot)?.status).toBe('ready');
      expect(books.find((b) => b.id === brief.slot)?.facts?.pages).toBeGreaterThanOrEqual(32);
      expect(brief).not.toHaveProperty('price');
      expect(brief).not.toHaveProperty('file');
      expect(brief).not.toHaveProperty('preview');
      expect(new Set(brief.contents).size).toBeGreaterThanOrEqual(5);
      expect(topics.some((t) => t.id === brief.art.image)).toBe(true);
      expect(brief.art.ink).toMatch(/^#[a-f\d]{6}$/i);
      for (const field of [brief.audience, brief.summary, brief.project, brief.boundary, brief.art.direction]) {
        expect(field.length).toBeGreaterThan(35);
      }
    }
  });
});
