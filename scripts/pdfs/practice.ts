// Cross-book sessions. The same exercise and check appear in Markdown, the local guide and the paper handout.
import { strict as assert } from 'node:assert';
import { existsSync } from 'node:fs';
import { readFile, stat, writeFile, mkdtemp, rename, rm } from 'node:fs/promises';
import { relative, join } from 'node:path';
import { chromium } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { editions } from '../../src/data/catalog';
import { topicPacks, workbookStart, workbookPages } from '../../src/data/packs';
import { sheetFonts, sourcePDF } from './shelf';
import { localWorkbook } from './workbook-shelf';

const title = 'С чего начать занятие';
const printFile = 'DoubleMarker-Practice.pdf';
const md = await readFile('docs/stage6/practice.md', 'utf8');
const { assets, licenses } = await sheetFonts();
const css = await readFile(new URL('practice.css', import.meta.url), 'utf8');
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fmt = (s: string) => escape(s.trim()).replace(/`([\w-]+)`/g, '<code>$1</code>');
const used = new Set<string>();
const num = (n: number) => String(n).padStart(2, '0');

const publicPdf = (key: string) =>
  'https://denispopkov.github.io/double-marker/api/editions/' + key + '/book.pdf';
async function reference(id: string, page: number, file: string) {
  const b = editions.find((x) => x.id === id);
  const pack = topicPacks.find((x) => x.number === id);
  assert(b || pack, id);
  const path = b ? sourcePDF(b) : 'private/' + localWorkbook(pack!);
  const pages = b ? b.pages : workbookPages(pack!);
  assert(page > 0 && page <= pages && file === publicPdf(b ? b.id.toLowerCase() : pack!.id), id + ' ' + file);
  assert((await stat(path)).isFile());
  if (pack)
    assert(
      pack.items.some((_, i) => workbookStart(pack.items.length, i) === page),
      pack.id,
    );
  const label = b?.title ?? pack!.title;
  used.add(id);
  const href = relative('private', path).replaceAll('\\', '/') + '#page=' + page;
  return `<a class="ref" href="${href}" target="_blank" rel="noopener"><b>${id} · с. ${page}</b> <span>${escape(label)}</span></a>`;
}
const diary = await reference('P21', 6, publicPdf('p21'));
const entries = md
  .split(/^## /m)
  .slice(1)
  .filter((s) => /^\d+\. /.test(s));
assert(entries.length >= 14);
const observations: [string, string[], string[]][] = [
  [
    'Сыграйте ми на двух струнах. Отметьте место каждой ноты и опишите начало звука.',
    ['Струна', 'Лад', 'Чем извлекли', 'Что слышно'],
    ['Первая', 'Вторая'],
  ],
  [
    'Отметьте щипок точкой, продолжение чертой, тишину кружком. Сверьте замысел с записью.',
    ['Счёт', '1', 'и', '2', 'и', '3', 'и', '4', 'и'],
    ['План', 'Дубль'],
  ],
  [
    'Запишите номер струны и лад для четырёх звуков. Найдите второй путь с теми же высотами.',
    ['Путь', 'Звук 1', 'Звук 2', 'Звук 3', 'Звук 4'],
    ['Первый', 'Второй'],
  ],
  [
    'Запишите два способа получить один аккорд. Отдельно укажите, какую форму берёт рука и что слышно.',
    ['Версия', 'Каподастр', 'Форма', 'Аккорд на слух', 'Бас'],
    ['А', 'Б'],
  ],
  [
    'Сравните окончания одной строки над двумя басами. Запишите предполагаемую опору до проверки.',
    ['Версия', 'Бас', 'Конец мелодии', 'Опора на слух'],
    ['А', 'Б'],
  ],
  [
    'Отметьте, на каких долях начинается и заканчивается каждая партия. Обведите пересечения.',
    ['Партия', 'Такт 1', 'Такт 2', 'Такт 3', 'Такт 4'],
    ['Голос', 'Гитара'],
  ],
  [
    'Сравните два дубля одной громкости. Сначала опишите звук, потом раскройте названия настроек.',
    ['Дубль', 'Атака', 'Затухание', 'Настройка'],
    ['А', 'Б'],
  ],
  [
    'Запишите результаты одного и того же движения в двух положениях гитары.',
    ['Вариант', 'Опоры', 'До первого лада', 'Две струны'],
    ['А', 'Б'],
  ],
  [
    'Поставьте крестик на доле, где бас потерял пульс. Повторите без верхнего голоса.',
    ['Партия', '1', '2', '3', '4'],
    ['Бас', 'Два голоса'],
  ],
  [
    'Отметьте звук буквой З, щелчок буквой Щ, тишину прочерком. Обведите акценты.',
    ['Сетка', '1', 'и', '2', 'и', '3', 'и', '4', 'и'],
    ['Рифф', 'Вариант'],
  ],
  [
    'Для каждой версии отметьте путь к цели и время окончания фразы.',
    ['Версия', 'Звук перед целью', 'Цель', 'Доля', 'На слух'],
    ['А', 'Б'],
  ],
  [
    'Сравните число разных высот с числом щипков. Отметьте первый неясный переход.',
    ['Вариант', 'Темп', 'Высоты', 'Щипки', 'Переход'],
    ['Обычный', 'Легато'],
  ],
  [
    'Отметьте, кто даёт сигнал входа и где снимается звук.',
    ['Часть', 'Отсчёт', 'Первый звук', 'Смена', 'Стоп'],
    ['А', 'Б'],
  ],
  [
    'Запишите точку монтажа и причину выбора для каждой части.',
    ['Отрезок', 'Дубль', 'Граница', 'Что слышно'],
    ['Начало', 'Конец'],
  ],
  [
    'Сверьте два способа получить октаву. Запишите, к чему и когда прикасаетесь.',
    ['Способ', 'Касание', 'Граница', 'Что слышно'],
    ['Флажолет', 'Прижим'],
  ],
  [
    'Сравните два исполнения одного ритма, меняя только акценты.',
    ['Вариант', 'Счёт', 'Акценты', 'Где вступить'],
    ['Первый', 'Второй'],
  ],
  [
    'Зафиксируйте момент первого расхождения. После отдыха начните с него.',
    ['Дубль', 'Такт', 'Первая ошибка', 'Что помогло'],
    ['Исходный', 'После отдыха'],
  ],
  [
    'Сравните начало и окончание каждой ноты. Выберите удобный способ перехода.',
    ['Ход', 'Первый звук', 'Второй звук', 'Шум'],
    ['Попеременно', 'В одну сторону'],
  ],
  [
    'Сосчитайте отдельно изменения высоты и начальные атаки.',
    ['Запись', 'Атаки', 'Путь высоты', 'Последний звук'],
    ['Слайд', 'Рычаг'],
  ],
  [
    'Зафиксируйте момент снятия каждого голоса и сверяйтесь с ним при повторе.',
    ['Такт', 'Последний бас', 'Верх', 'Момент тишины'],
    ['Седьмой', 'Восьмой'],
  ],
  [
    'Вместо ускорения попробуйте называть вслух обе партии по очереди.',
    ['Ритм', 'Первый звук', 'Пауза', 'С кем совпал'],
    ['На долю', 'После доли'],
  ],
  [
    'Запишите паузу и посмотрите, есть ли на ней отдельная атака следующей ноты.',
    ['Источник', 'Когда снял', 'Что осталось', 'До какой доли'],
    ['Струна', 'Обработка'],
  ],
  [
    'На отдельной дорожке отметьте только начала долей и сравните с акцентами риффа.',
    ['Такт', 'Мои акценты', 'Доли', 'Пересечения'],
    ['Первый', 'Второй'],
  ],
  [
    'Попробуйте один дубль с изображением и второй с закрытым экраном под счёт.',
    ['План', 'Метка кадра', 'Мой щипок', 'Разница'],
    ['Огонь катера', 'Луч маяка'],
  ],
  [
    'Сыграйте один мотив и поменяйте только один элемент на схеме. Опишите разницу.',
    ['Условие', 'Что меняю', 'Щипок', 'Затухание'],
    ['Исходное', 'Изменённое'],
  ],
  [
    'Отметьте первоначальное положение капсюля и сохраните настройку эха. Повторите после паузы.',
    ['Дубль', 'Место', 'Поворот', 'Первое эхо'],
    ['До паузы', 'После'],
  ],
  [
    'Сначала сравните две версии в одних наушниках. Затем перенесите тот же файл на колонки.',
    ['Прослушивание', 'Источник', 'Атаки', 'Нижняя нота'],
    ['В наушниках', 'В комнате'],
  ],
  [
    'Нарисуйте две атаки на одной шкале. Запишите паузу со знаком плюс, если второй голос вступил позже.',
    ['Фрагмент', 'Первый голос', 'Второй голос', 'Разница'],
    ['Полоса дождя', 'Сад на крыше'],
  ],
  [
    'Назовите ориентир вслух до первого звука. Во второй попытке сыграйте с тем же временем прихода.',
    ['Попытка', 'Ориентир', 'Мой вход', 'Расхождение'],
    ['С мелодией', 'Через паузу'],
  ],
  [
    'Отметьте два звука и запишите, какой из них уже звучал к моменту общего созвучия.',
    ['Партия', 'Первый звук', 'Второй звук', 'Момент встречи'],
    ['Гитара', 'Бас'],
  ],
  [
    'Запишите момент общего старта и рассчитайте снятие. Включите секундомер и сверьте с исполнением.',
    ['Проход', 'Начало', 'Снятие', 'Конец'],
    ['Репетиция', 'Выступление'],
  ],
];
assert.equal(observations.length, entries.length);
const links: string[] = [];
const sheets: string[] = [];
for (const [i, text] of entries.entries()) {
  const [line, ...body] = text.split('\n');
  assert(line.startsWith(i + 1 + '. '));
  const name = escape(line.replace(/^\d+\. /, ''));
  const id = 'study-' + (i + 1);
  links.push(`<a href="#${id}"><b>${num(i + 1)}</b><span>${name}</span></a>`);
  const steps: string[] = [];
  for (const row of body.filter((s) => s.startsWith('| ['))) {
    const [sources, task, check] = row.slice(1, -1).split('|');
    assert(task && check);
    const refs = [];
    for (const entry of sources.trim().split(' и ')) {
      const m = entry.match(/^\[([PТ](?:\d\d|100)) · (\d+)\]\(([^#]+\.pdf)#page=(\d+)\)$/u);
      assert(m && m[2] === m[4], entry);
      refs.push(await reference(m[1], Number(m[2]), m[3]));
    }
    steps.push(`<li><div class="resources">${refs.join('')}</div>
   <div class="try"><p>${fmt(task)}</p><p><strong>Как проверить</strong> ${fmt(check)}</p></div></li>`);
  }
  assert.equal(steps.length, 3);
  const [task, columns, labels] = observations[i];
  const log = `<table class="record"><caption>${escape(task)}</caption>
    <thead><tr>${columns.map((col) => '<th scope="col">' + escape(col) + '</th>').join('')}</tr></thead>
    <tbody>${labels.map((label) => '<tr><th scope="row">' + escape(label) + '</th>' + '<td></td>'.repeat(columns.length - 1) + '</tr>').join('')}</tbody></table>`;
  sheets.push(`<section id="${id}" aria-labelledby="name-${id}">
 <div class="heading"><span class="imprint">Двойная метка</span><span>Занятие ${num(i + 1)} / ${entries.length}</span></div>
 <h2 id="name-${id}">${name}</h2><ol>${steps.join('')}</ol>${log}
 <div class="note"><h3>После игры</h3><p>Запишите, что изменилось во второй попытке. В следующий раз проверьте тот же фрагмент без подсказки.</p>
 <div class="ruled"><span>Дата</span><span>Темп или время</span><span>Первая попытка</span><span>Что изменю</span><span>Вторая попытка</span></div></div>
 <a class="back" href="#top">К выбору занятия ↑</a></section>`);
}
assert.equal(used.size, editions.length + topicPacks.length);
const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';font-src data:;base-uri 'none'">
<title>${title} · Двойная метка</title><style>${assets}\n${css}</style></head>
<body><header id="top"><div class="wrap">
<div class="mast"><span class="imprint">Двойная метка</span><div><a href="books.html">Книги</a><a href="workbooks.html">Тетради</a></div></div>
<div class="intro"><div><span>Практика · ${entries.length} занятий</span><h1>С чего начать <em>занятие</em></h1></div>
<div><p>Выберите задачу и сыграйте первый дубль. Измените одну вещь, затем сыграйте ещё раз в том же темпе.</p><a class="print" href="${printFile}">Листы для печати <small>PDF · ${entries.length} стр. ↓</small></a></div></div>
</div></header>
<main class="wrap"><aside><nav aria-label="Выбрать занятие">${links.join('')}</nav>
<p>Ссылки открывают PDF в новой вкладке. Если просмотрщик начинает с обложки, введите номер страницы вручную.</p>
<p>Для работы над одной целью в течение нескольких дней откройте план занятия.</p>${diary}</aside>
<div class="lessons">${sheets.join('')}</div></main>
<footer class="wrap"><details><summary>Лицензии шрифтов</summary><pre>${licenses}</pre></details><a href="#top">К началу ↑</a></footer></body></html>`;
const executablePath =
  process.env.PDF_BROWSER_PATH ||
  [
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    chromium.executablePath(),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find((p) => existsSync(p));
const browser = await chromium.launch({ executablePath });
try {
  const tab = await browser.newPage({ locale: 'ru-RU', offline: true });
  await tab.emulateMedia({ media: 'print' });
  await tab.setContent(html);
  await tab.evaluate(async () => {
    await document.fonts.ready;
    // The printable handout travels separately. Keep page numbers, never absolute file links.
    for (const a of document.querySelectorAll('a')) a.removeAttribute('href');
  });
  const bytes = await tab.pdf({ format: 'A4', preferCSSPageSize: true, printBackground: true });
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(), sheets.length, 'Проверьте разрывы листов');
  pdf.setTitle(title + ' · Практика с гитарой');
  pdf.setAuthor('Двойная метка');
  const tmp = await mkdtemp('private/.practice-');
  try {
    await writeFile(join(tmp, printFile), await pdf.save(), { mode: 0o600 });
    await writeFile(join(tmp, 'practice.html'), html, { mode: 0o600 });
    for (const name of [printFile, 'practice.html']) await rename(join(tmp, name), join('private', name));
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
  console.log(
    'Занятий · ' + entries.length + ' · ' + used.size + ' изданий · ' + pdf.getPageCount() + ' листов A4',
  );
} finally {
  await browser.close();
}
