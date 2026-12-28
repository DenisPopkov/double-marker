import { expect, it } from 'vitest';
import {
  locationInBook,
  restoreVoice,
  playTime,
  voiceKey,
  voicePath,
  releaseAudio,
} from '../src/school/reader/listening';
import { validItem } from '../src/school/sync-schema';
import { mapSiteUrl } from '../src/lib/host';
import { spoken, ordinal } from '../scripts/voice/pronounce';
import { library } from '../scripts/voice/catalog';
import tracks from '../src/data/narration.json';

it('Ноты, номера примеров, струны с ладами и размеры не смешиваются', () => {
  expect(spoken('A02, B07, C♯4, Dm7')).toEqual('а ноль два, бэ ноль семь, до диез четыре, ре мино́р семь');
  expect(spoken('6/5, 3/4', '04.7')).toBe('шесть через пять, три через четыре');
  expect(spoken('3/4, 6/8', '07.3')).toBe('три четверти, шесть восьмых');
  expect(ordinal(33)).toEqual('тридцать третья');
  expect(spoken('На пятом ладу, у края корпуса.')).toBe('На пятом ладу́, у края ко́рпуса.');
});
it('Все книги, главы и точки прослушивания совпадают с исходными текстами', () => {
  const books = library();
  expect(tracks.length).toBe(books.length);
  let issues = 0;
  for (const { id, source, chapters } of books) {
    const track = tracks.find((t) => t.id === id)!;
    expect(track.source, id).toBe(source);
    expect(track.offsets).toHaveLength(chapters.length);
    expect(track.offsets[0][0]).toBe(0);
    track.offsets.forEach((row, i) => {
      if (row.length !== 5) issues++;
      row.forEach((ms, j) => {
        const result = locationInBook(track, ms);
        const previous = locationInBook(track, ms - 1);
        if (
          result.chapter !== i + 1 ||
          result.part !== j ||
          result.at !== ms ||
          result.end <= ms ||
          (ms > 0 && previous.part !== (j + 4) % 5)
        )
          issues++;
      });
    });
    expect(mapSiteUrl(voicePath(id), '/double-marker', '')).toBe(releaseAudio + '/' + id + '.mp3');
    expect(mapSiteUrl(voicePath(id), '', '')).toBe(voicePath(id));
  }
  expect(issues).toBe(0);
});
it('Настройки прослушивания ограничены, безопасно переносятся и не меняют задания', () => {
  const book = tracks[0];
  const place = { position: 23555, rate: 1.1, chapterOnly: true };
  expect(validItem(voiceKey('p01'), place)).toBe(true);
  expect(validItem(voiceKey('p00'), place)).toBe(false);
  expect(validItem(voiceKey('p100'), { ...place, score: 20 })).toBe(false);
  expect(restoreVoice(book, place, 2)).toEqual(place);
  expect(restoreVoice(book, { position: NaN, rate: 100 }, 2)).toEqual({
    position: book.offsets[1][0],
    rate: 1,
    chapterOnly: false,
  });
  expect(playTime(3725000)).toBe('1:02:05');
});
