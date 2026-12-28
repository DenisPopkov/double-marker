import { offlinePlayer, trackPages } from './listen';
import { zipSync, strToU8 } from 'fflate';
import { writeFile, mkdir } from 'node:fs/promises';
import { playExample } from '../../server/press/audio';
import { audioIndex, rev } from '../../server/press/pagination';
import type { Work } from '../../server/press/kit';
export async function writeAudio(w: Work, title: string) {
  const index = audioIndex(w),
    pages = trackPages(w),
    entries: Record<string, Uint8Array> = {};
  const list = [
    'Двойная метка · ' + w.id + ' · ' + title + ' · редакция ' + rev(w),
    '',
    'Распакуйте архив целиком. Для поиска, изменения темпа и повтора откройте index.html в браузере. Файлы WAV можно слушать и отдельно.',
    '',
    'Первая пара цифр указывает номер главы. Литеры A, B и Q обозначают разбор, практический лист и проверочный вопрос. Сверьте код с подписью в PDF. Для раздельного воспроизведения партий откройте тот же пример в веб-читалке.',
    '',
    'Оригинальные учебные примеры. Синтез щипка, WAV PCM, моно, 24 кГц, 16 бит. Темп указан в четвертях в минуту.',
    '',
  ];
  for (const { code, caption, clip } of index) {
    const file = code + '.wav';
    if (entries[file]) throw Error('Одинаковые имена аудио ' + file);
    entries[file] = playExample(clip);
    list.push(file + '   ' + caption + '   ·   ' + clip.bpm + ' уд/мин   ·   стр. ' + pages.get(code)!.page);
  }
  entries['index.html'] = strToU8(offlinePlayer(w, title));
  entries['index.txt'] = strToU8('\ufeff' + list.join('\r\n') + '\r\n');
  const id = w.id.toLowerCase(),
    bytes = zipSync(entries, { level: 1, mtime: new Date(2026, 11, 27) });
  await mkdir('private/audio', { mode: 0o700, recursive: true });
  await writeFile('private/audio/' + id + '.zip', bytes, { mode: 0o600 });
  return bytes.length;
}
