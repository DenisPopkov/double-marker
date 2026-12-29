import type { ChapterRef } from '../../src/school/coach/types';

// Printed pages are calculated at runtime. These are editorial references
// by volume and chapter, so re-pagination doesn't break the links.
export function chapterRef(ref: string): ChapterRef {
  const [book, n] = ref.split('.');
  return { book: 'p' + book.padStart(2, '0'), chapter: Number(n) };
}

// Only a complete, explicit reference can be handled by a single volume.
// Free text containing a book number still goes to the library search.
export function explicitChapter(question: string) {
  if (question.length > 100) return;
  const q = question.trim().toLowerCase();
  const explicit = q.match(
    /^(?:объясни(?: проще)?\s+)?[pрп]\s*0?(100|[1-9]\d?)\s*[,·. -]?\s*(?:гл(?:ава|аву)?[. ]*)0?([1-9]\d?)[?.!]*$/,
  );
  return explicit ? chapterRef(explicit[1] + '.' + explicit[2]) : undefined;
}
