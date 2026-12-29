import { academySets } from '../src/data/academy-sets';
import { packs } from '../src/data/packs';
import { courseUrl } from '../src/lib/courses';
import { schoolFiles, workbookFiles } from '../src/lib/material-releases';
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

it('обновляет видеопрактикум без переноса томов, книг и программ', () => {
  const route = (s: string, base = '/school') => mapSiteUrl(s, base, '/files', '/library', '/video');
  const practice = '/api/downloads/studies.zip';
  expect(route(practice)).toBe('/video/DoubleMarker-Studies.zip');
  expect(route(practice, '')).toBe(practice);
  expect(route('/api/downloads/complete-b.zip')).toBe('/library/DoubleMarker-Complete-B.zip');
  expect(route('/api/downloads/books.zip')).toBe('/files/DoubleMarker-Books.zip');
  expect(route('/api/school/programs/first-set/files.zip')).toBe('/files/DoubleMarker-first-set.zip');
});

it('использует обновлённые архивы только для программ с тетрадями', () => {
  const ids = new Set(packs.map((pack) => pack.id));
  const route = (url: string) => mapSiteUrl(url, '/double-marker', schoolFiles);
  expect(route('/api/downloads/workbooks.zip')).toBe(workbookFiles + '/DoubleMarker-Workbooks.zip');
  for (const plan of academySets) {
    const url = '/api/school/programs/' + plan.id + '/files.zip';
    const withWorkbooks = plan.parts.some((id) => ids.has(id));
    expect(route(url)).toBe(
      (withWorkbooks ? workbookFiles : schoolFiles) + '/DoubleMarker-' + plan.id + '.zip',
    );
    expect(courseUrl(plan.id).startsWith(workbookFiles + '/')).toBe(withWorkbooks);
    expect(mapSiteUrl(url, '', schoolFiles)).toBe(url);
    expect(mapSiteUrl(url, '/books', '/pdf', '/tomes', '/studies', '/notepads')).toBe(
      (withWorkbooks ? '/notepads' : '/pdf') + '/DoubleMarker-' + plan.id + '.zip',
    );
  }
});
