import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { transform } from 'esbuild';
import { unzipSync, zipSync } from 'fflate';
import { workById } from '../../server/press';
import { playExample } from '../../server/press/audio';
import { clickPattern } from '../../server/press/metre';
import { earPacket } from '../../src/data/ear-packet';
import { sheetFonts } from '../pdfs/shelf';
import { lessonCards, type Card } from './cards';
import { pageBody } from './page';

const guide = `ДВОЙНАЯ МЕТКА
Проверка на слух

Распакуйте ZIP целиком в отдельную папку. Откройте index.html в браузере на компьютере.
Рядом с ним должна остаться папка audio. Приложения для предварительного просмотра
архивов могут скрывать звук и кнопки. Каждый WAV можно открыть отдельно.

Сначала послушайте пример без подсказок. Ответьте, затем повторите задание на гитаре.
Номер карточки, название главы и страницы помогают найти задание в книге.
Номер после Q обозначает номер вопроса в книге, B относится к практическому листу.
В двух дополнительных файлах с окончанием -click к записи добавлен метроном.

В списке для повторения остаются ошибки с первой попытки. Кнопка «Пройти заново»
сбрасывает ответ на одной карточке. Состояние хранится только до перезагрузки страницы.
Без JavaScript можно слушать WAV и раскрывать разбор под каждым вопросом.

Файл student.pdf содержит листы для учеников, answers.pdf — ключи и упражнения.
Ученический PDF можно заполнять на экране. Сохраните свою копию после занятия.
Оба файла рассчитаны на листы A4. Номер задания совпадает с номером страницы. На бумаге
наведите камеру на QR-код справа вверху, в PDF нажмите на него. По ссылке откроется
карточка на сайте школы, запись запускается вручную.

Для урока отметьте задания кнопкой «В подборку». В разделе «Подборка и печать»
сначала распечатайте листы ученика, а отдельно ответы и разборы. Формат A4, масштаб 100 %.
Если ничего не отметили, распечатается текущее задание.
Для самостоятельной работы можно скопировать ссылку на подборку. На сайте школы
по этому адресу откроются выбранные карточки без результатов ваших попыток.
Для занятия в паре один человек включает пробы, второй называет порядок.

Все записи и упражнения доступны без сети. Интернет нужен для перехода на сайт
из PDF, по ссылке на подборку или по кнопке «В учебник». Сайт школы https://denispopkov.github.io/double-marker/
`;

export async function originalAudio(cards: Card[]) {
  const audio: Record<string, Uint8Array> = {};
  for (const id of new Set(cards.map((c) => c.id))) {
    const group = cards.filter((c) => c.id === id);
    const clips = group.flatMap((c) => c.clips);
    const names = new Set(clips.map((c) => c.name));
    const wavs = unzipSync(await readFile('private/audio/' + id + '.zip'), {
      filter: (f) => names.has(f.name),
    });
    for (const clip of clips) {
      const bytes = wavs[clip.name];
      assert(bytes?.length > 44 && !audio[clip.file], clip.file);
      audio[clip.file] = bytes;
    }
    for (const card of group)
      if (card.tick) {
        const unit = workById(id)!.units[card.chapter - 1],
          clip = unit.tasks[1].ear!;
        const pattern = clickPattern(unit, clip);
        assert.equal(pattern, id === 'p75' ? 1 : 2);
        audio[card.tick] = playExample(clip, 'both', clip.bpm, pattern);
      }
  }
  return audio;
}

export async function listeningBundle(withPaper = true) {
  const cards = lessonCards();
  const system = await sheetFonts();
  const asset = 'data:image/svg+xml;base64,' + (await readFile('public/mark.svg')).toString('base64');
  const js = (
    await transform((await readFile('scripts/listening/player.ts', 'utf8')) + '\nmount();', {
      loader: 'ts',
      target: 'es2020',
      minify: true,
      format: 'iife',
      charset: 'utf8',
    })
  ).code.trim();
  assert(!js.includes('</script'));
  const sha = createHash('sha256').update(js).digest('base64');
  const css = await readFile('scripts/listening/style.css', 'utf8');
  const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; media-src 'self' file:; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'sha256-${sha}'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Проверка на слух · Двойная метка</title>
<link rel="icon" href="${asset}">
<style>${system.assets}\n${css}</style>
</head>
<body style="margin:0"><main>${pageBody(cards, asset)}</main><script>${js}</script></body>
</html>`;
  const audio = await originalAudio(cards);
  assert.equal(Object.keys(audio).length, earPacket.recordings + earPacket.clicks);
  const data = zipSync(
    {
      'index.html': Buffer.from(html),
      'README.txt': Buffer.from('\uFEFF' + guide),
      'fonts/golos-LICENSE.txt': await readFile('public/fonts/golos-LICENSE.txt'),
      'fonts/oswald-LICENSE.txt': await readFile('public/fonts/oswald-LICENSE.txt'),
      ...(withPaper
        ? {
            'student.pdf': await readFile('public' + earPacket.sheets),
            'answers.pdf': await readFile('public' + earPacket.answers),
          }
        : {}),
      ...audio,
    },
    { mtime: new Date(2026, 11, 29, 12, 0, 0), level: 6 },
  );
  assert(data.length < 20_000_000 && data.length > 1_000_000);
  return data;
}
