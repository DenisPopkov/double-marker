import { expect, it } from 'vitest';
import { mapSiteUrl } from '../src/lib/host';
import { libraryParts } from '../src/lib/volumes';
it.each([88, 100])('раздаёт каждую аудиокнигу ровно в одном томе · %i', (count) => {
  const parts = libraryParts(count);
  expect(parts[0].range).toBe('P01–P58');
  expect(parts[1].range).toBe('P59–P' + count);
  for (let i = 0; i <= 101; i++) {
    const id = 'P' + String(i).padStart(2, '0');
    expect(parts.filter((p) => p.includes(id))).toHaveLength(i > 0 && i <= count ? 1 : 0);
    for (const p of parts) expect(p.includes(id)).toBe(p.includes(id.toLowerCase()));
  }
});
it('сохраняет единый локальный архив и два автономных тома на Pages', () => {
  const local = '/api/downloads/';
  const download = 'https://github.com/DenisPopkov/double-marker/releases/download/school-88';
  for (const p of libraryParts(88))
    expect(mapSiteUrl(local + p.key, '/double-marker', download)).toEqual(download + '/' + p.file);
  expect(mapSiteUrl(local + 'complete.zip', '', download)).toBe(local + 'complete.zip');
  expect(mapSiteUrl(local + 'other.zip', '/base', download)).toBe('/base' + local + 'other.zip');
  expect(() => libraryParts(58)).toThrow();
});
it('обновляет два полных тома независимо от уже опубликованных записей и тетрадей', () => {
  const map = (url: string) => mapSiteUrl(url, '/school', '/downloads', '/volumes');
  for (const part of libraryParts(100)) expect(map('/api/downloads/' + part.key)).toBe('/volumes/' + part.file);
  expect(map('/api/downloads/books.zip')).toBe('/downloads/DoubleMarker-Books.zip');
  expect(map('/api/downloads/studies.zip')).toBe('/downloads/DoubleMarker-Studies.zip');
  expect(map('/api/editions/p100/audio.zip')).toBe('/downloads/p100-audio.zip');
  expect(map('/api/downloads/complete-other.zip')).toBe('/school/api/downloads/complete-other.zip');
});
