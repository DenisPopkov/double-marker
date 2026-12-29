/**
 * Print the topic and level workbooks with local fonts, paper and plates.
 * No dev server, browser network access or intermediate HTML files are needed.
 * Run with tsx scripts/pdfs/workbooks.ts [optional-pack-id ...].
 */
import { existsSync } from 'node:fs';
import { readFile, writeFile, mkdir, chmod } from 'node:fs/promises';
import { chromium, type Page } from '@playwright/test';
import sharp from 'sharp';
import { drawing } from './figures';
import { studyFor } from '../../server/workshops';
import { brand } from '../../src/config/brand';
import {
  packs,
  workbookTocPages,
  workbookPages,
  workbookStart,
  workbookRevision,
  type Pack,
} from '../../src/data/packs';
import { duration, lessonCount, levelName, two } from '../../src/data/topics';
import { totalMinutes, type Lesson } from '../../src/data/lessons';

const fonts = [
  ['golos', '400 900'],
  ['oswald', '200 700'],
  ['plex-mono', '500'],
] as const;
const faces = await Promise.all(
  fonts.map(async ([name, weight]) => {
    const bytes = await readFile(`public/fonts/${name}.woff2`);
    return `@font-face { font-family:'${name}';font-weight:${weight};src:url("data:font/woff2;base64,${bytes.toString('base64')}") format('woff2') }`;
  }),
);
const styles = await readFile(new URL('./workbooks.css', import.meta.url), 'utf8');
const mark = (await readFile('public/mark.svg', 'utf8'))
  .replace('#ff632e', 'var(--ink)')
  .replace('#121212', 'var(--tint)');
const arrow =
  '<svg class="arrow" aria-hidden="true" viewBox="0 0 20 13"><path d="M0 6.5H18M12 1L18 6.5L12 12" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const burst = Array.from({ length: 44 }, (_, i) => {
  const radians = (Math.PI * i) / 22;
  const r = i % 2 ? 59 : 68;
  return [70 + r * Math.cos(radians), 70 + r * Math.sin(radians)].map((n) => n.toFixed(2)).join(',');
}).join(' ');

// Keep the headline, numbers and lesson text selectable. Only the cover's ink
// and substrate are composited, avoiding rasterisation of an entire PDF page.
const texture = await sharp('public/assets/press.webp').greyscale().resize(640, 640).raw().toBuffer();
async function plate(pack: Pack) {
  const width = 1320;
  const height = Math.round((width * 297) / 210);
  const scale = width / ((210 * 96) / 25.4);
  const { data: engraving, info } = await sharp('public' + pack.illustration)
    .resize({ width: Math.round(595 * scale), height: Math.round(536 * scale), fit: 'inside' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const left = Math.floor((width - info.width) / 2);
  const top = Math.floor(637 * scale - info.height / 2);
  const tint = pack.tint
    .slice(1)
    .match(/../g)!
    .map((h) => parseInt(h, 16));
  const ink = [25, 24, 20];
  const rgb = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tx = x - left,
        ty = y - top;
      const paper = texture[(y % 640) * 640 + (x % 640)];
      const tone =
        tx >= 0 && tx < info.width && ty >= 0 && ty < info.height ? engraving[ty * info.width + tx] / 255 : 1;
      const grain = 1 + (paper - 245) / 300;
      for (let c = 0; c < 3; c++) {
        rgb[(y * width + x) * 3 + c] = Math.min(255, Math.round((ink[c] + tone * (tint[c] - ink[c])) * grain));
      }
    }
  }
  const jpeg = await sharp(rgb, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 89, mozjpeg: true })
    .toBuffer();
  return 'data:image/jpeg;base64,' + jpeg.toString('base64');
}

function text(s: string) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/(^|\s)([авикосуя]|бы|из|на|не|но|по|от|до|со|за|во|об|ли) (?=\S)/giu, '$1$2 ')
    .replace(/(\d) (?=(?:Гц|мс|мин|дБ)(?!\p{L}))/gu, '$1 ');
}
const imprint = `<div class="brand">${mark}${text(brand.name)}</div>`;
const serial = (pack: Pack) => `${pack.kind === 'topic' ? 'Тема' : 'Уровень'} / ${pack.number}`;
const folio = (page: number, total: number) => `<span class="folio">${two(page)} / ${two(total)}</span>`;

async function cover(pack: Pack) {
  const [count, unit] = lessonCount(pack.items.length).split(/\s/);
  // Leave the sparks, stars and flames at the right of the plate unobstructed.
  const corner = pack.illustration.endsWith('etch-hands.webp')
    ? 'left'
    : /etch-(notes|pedals)\.webp$/.test(pack.illustration)
      ? 'lower'
      : '';
  return `<section class="sheet cover">
    <img src="${await plate(pack)}" alt="">
    <header>${imprint}<span>${left ? 'Для левшей' : 'Рабочая тетрадь'} · Ред. ${workbookRevision}</span><span class="tag">${serial(pack)}</span></header>
    <h1><span>${text(pack.title)}</span></h1>
    <div class="seal ${corner}">
      <svg viewBox="0 0 140 140" aria-hidden="true"><polygon points="${burst}"/></svg>
      <span><b>${count}</b>${unit}</span>
    </div>
    <div class="cover-foot">
      <p>${text(pack.description)}</p>
      <div class="cover-meta"><span>Основная часть / ${duration(totalMinutes(pack.items))}</span>
        <a href="#index-1">Оглавление ${arrow} 02</a></div>
    </div>
  </section>`;
}

function contents(pack: Pack, start: number, index: number, nIndexes: number, perIndex: number, total: number) {
  const rows = pack.items.slice(start, start + perIndex);
  const back = index === 1 ? '' : `<a class="back" href="#index-${index - 1}">${arrow} Начало оглавления</a>`;
  const next =
    index === nIndexes
      ? ''
      : `<a class="forward" href="#index-${index + 1}">Продолжение оглавления ${arrow}</a>`;
  const navigation = back + next || `<span>Время указано для первой страницы каждого урока</span>`;
  return `<section id="index-${index}" class="sheet contents ${rows.length > 12 ? 'dense' : ''}" style="--rows:${rows.length}">
    <header>${imprint}<span>${pack.number} / ${text(pack.title)}</span></header>
    <h2>Оглавление</h2>
    <p class="summary">${
      pack.topic
        ? `<b>Для занятий</b>${text(pack.topic.kit)}`
        : text(
            'На урок отведено три страницы. Время указано для первой. Разбор и задачу проходите в своём темпе.',
          )
    }</p>
    <div class="columns"><span>Урок</span><span>Название</span><span>Время</span><span>Стр.</span></div>
    <ol>${rows
      .map((lesson, i) => {
        const number = start + i + 1;
        return `<li><a class="entry" href="#lesson-${number}">
        <span class="sequence">${two(number)}</span>
        <span>${text(lesson.title)}</span><span class="time">${duration(lesson.minutes)}</span>
        <span class="target">${two(workbookStart(pack.items.length, number - 1))}</span>
      </a></li>`;
      })
      .join('')}</ol>
    <footer><div class="index-links">${navigation}</div>${folio(index + 1, total)}</footer>
  </section>`;
}

function worksheet(pack: Pack, lesson: Lesson, number: number, returnIndex: number, total: number) {
  const detail = pack.kind === 'topic' ? levelName(lesson.level) : lesson.topic.title;
  return `<section id="lesson-${number}" class="sheet lesson">
    <header>${imprint}<span>${text(detail)} / ${duration(lesson.minutes)} · 1 из 3</span></header>
    <main>
      <div class="headline"><div class="counter"><span class="tag">Урок</span><b>${two(number)}</b></div>
        <h2>${text(lesson.title)}</h2>
      </div>
      <p class="lead">${text(lesson.lead)}</p>
      <div class="body">${lesson.body.map((p) => `<p>${text(p)}</p>`).join('')}</div>
      ${drawing(lesson.id)}
      <div class="practice"><h3>Практика</h3>
        <ol class="steps">${lesson.steps.map((step, i) => `<li><span>${i + 1}</span><p>${text(step)}</p></li>`).join('')}</ol>
      </div>
      <div class="pair">
        <div><h3>Частая ошибка</h3><p>${text(lesson.mistake)}</p></div>
        <div><h3>Самопроверка</h3><p class="question">${text(lesson.question)}</p>
          <p><span class="tag answer">Ответ</span> ${text(lesson.answer)}</p></div>
      </div>
    </main>
    <div class="ruled"></div>
    <footer><a class="back" href="#index-${returnIndex}">${arrow} К оглавлению</a>
      <a class="forward" href="#case-${number}">К разбору ${arrow}</a>
      <a class="forward" href="#project-${number}">К задаче ${arrow}</a>
      ${folio(workbookStart(pack.items.length, number - 1), total)}</footer>
  </section>`;
}

function extension(lesson: Lesson, number: number, returnIndex: number, start: number, total: number) {
  const f = studyFor(lesson.id, left);
  const head = (type: string, title: string, part: number) =>
    `<header>${imprint}<span>${text(lesson.topic.short)} / ${two(number)} · ${part} из 3</span></header>
     <main><div class="headline"><div class="counter"><span class="tag">${type}</span><b>${two(number)}</b></div>
     <h2>${text(title)}</h2></div>`;
  const foot = (page: number, right: string) =>
    `</main><div class="ruled"></div>
     <footer><a class="back" href="#index-${returnIndex}">${arrow} К оглавлению</a>
     <a href="#lesson-${number}">Урок ${two(number)} · стр. ${two(start)}</a>${right}${folio(page, total)}</footer>`;
  const alphabet = 'АБВ';
  const table = f.table.map((row, i) => {
    const tag = i ? 'td' : 'th';
    return `<tr>${row.map((s) => `<${tag}>${text(s)}</${tag}>`).join('')}</tr>`;
  });
  return [
    `<section id="case-${number}" class="sheet lesson study">
      ${head('Разбор', f.title, 2)}
      <p class="lead">${text(f.premise)}</p>
      ${f.cases
        .map(
          ([title, body], i) => `<div class="field-example">
        <h3><span>${alphabet[i]}</span>${text(title)}</h3><p>${text(body)}</p></div>`,
        )
        .join('')}
      <table><thead>${table[0]}</thead><tbody>${table.slice(1).join('')}</tbody></table>
      <p class="conclusion">${text(f.point)}</p>
      ${foot(start + 1, `<a class="forward" href="#project-${number}">К задаче ${arrow}</a>`)}
    </section>`,
    `<section id="project-${number}" class="sheet lesson study">
      ${head('Задача', f.project, 3)}
      <p class="lead">${text(f.setup)}</p>
      <ol class="steps">${f.actions.map((s, i) => `<li><span>${i + 1}</span><p>${text(s)}</p></li>`).join('')}</ol>
      <div class="field-quiz">
        <h3>${text(f.ask)}</h3>
        <ol class="choices">${f.options.map((s, i) => `<li><b>${alphabet[i]}</b><span>${text(s)}</span></li>`).join('')}</ol>
      </div>
      <div class="reason"><p><strong>Ответ ${alphabet[f.key]}.</strong> ${text(f.why)}</p></div>
      <p class="again"><strong>Ещё одна проба.</strong> ${text(f.follow)}</p>
      ${foot(start + 2, `<a class="back" href="#case-${number}">${arrow} К разбору</a>`)}
    </section>`,
  ];
}

// Measure with the same engine and fonts used for printing. Prefer full-size
// text, use only the remaining height for handwriting, and fail on overflow.
async function fit(page: Page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    for (const img of document.images) await img.decode();
    for (const face of document.fonts) {
      if (face.status !== 'loaded') throw new Error('Не загружен шрифт ' + face.family);
    }
    const title = document.querySelector<HTMLElement>('h1')!;
    const label = title.querySelector('span')!;
    for (let size = 194; size >= 68; size -= 1) {
      title.style.fontSize = size + 'px';
      if (label.offsetHeight <= title.clientHeight && label.scrollWidth <= label.clientWidth + 1) break;
    }
    if (
      label.offsetHeight > title.clientHeight ||
      document.querySelector('.cover-foot')!.getBoundingClientRect().top < 910
    ) {
      throw new Error('Текст обложки заходит на гравюру');
    }
    const warnings: string[] = [];
    const imprint = document.querySelector<HTMLElement>('.cover header')!;
    const columns = Array.from(imprint.children, (el) => el.getBoundingClientRect());
    if (columns.some((col, i) => i > 0 && col.left - columns[i - 1].right < 12))
      warnings.push('Слишком тесный заголовок на обложке');
    const pages = document.querySelectorAll<HTMLElement>('.sheet');
    for (const [i, sheet] of pages.entries()) {
      const box = sheet.getBoundingClientRect();
      const bottom = box.bottom - parseFloat(getComputedStyle(sheet).paddingBottom);
      const footer = sheet.querySelector('footer');
      if (sheet.classList.contains('lesson')) {
        const aid = sheet.querySelector<HTMLElement>('.drawing, .aid-grid');
        const image = aid?.querySelector('img');
        if (sheet.id.startsWith('lesson-') && (!aid || aid.offsetHeight < 45 || (image && !image.naturalWidth)))
          warnings.push('Нет рисунка или таблицы · ' + sheet.id);
        const h = sheet.querySelector<HTMLElement>('h2')!;
        for (let size = 42; size >= 32; size--) {
          sheet.style.setProperty('--title-size', size + 'px');
          if (h.offsetHeight <= size * 2.3) break;
        }
        const lineArea = sheet.querySelector<HTMLElement>('.ruled')!;
        const maxY = bottom - footer!.getBoundingClientRect().height;
        let space = 0;
        for (const [font, gap] of [
          [16.5, 17],
          [16.5, 15],
          [16, 16],
          [16, 13],
          [15.5, 13],
          [15.5, 11],
          [15, 11],
          [14.75, 10],
        ]) {
          sheet.style.setProperty('--size', font + 'px');
          sheet.style.setProperty('--spacing', gap + 'px');
          space = maxY - lineArea.getBoundingClientRect().top;
          // Reserve at least one handwriting rule when the manuscript allows it.
          if (space >= 56) break;
        }
        if (space < 4) warnings.push('Недостаточно места для урока ' + sheet.id + ' (' + space + ' px)');
        const rows = Math.floor((space - 27) / 27);
        if (rows >= 1) lineArea.innerHTML = 'Заметки' + '<i></i>'.repeat(rows);
      }
      if (footer && footer.getBoundingClientRect().bottom > bottom + 1) warnings.push('Колонтитул ' + (i + 1));
      for (const item of sheet.querySelectorAll<HTMLElement>(
        '.entry,.headline,.counter,.steps li,.field-example,.study td,.study th,.field-quiz,.reason,.drawing,.aid-grid td,.aid-grid th',
      )) {
        const below = item.matches('.headline') ? parseFloat(getComputedStyle(item).marginBottom) : 0;
        if (item.scrollHeight > item.clientHeight + below + 1 || item.scrollWidth > item.clientWidth + 1) {
          warnings.push(
            'Не помещается ' +
              item.innerText +
              ' • ' +
              item.scrollWidth +
              '/' +
              item.clientWidth +
              ' × ' +
              item.scrollHeight +
              '/' +
              item.clientHeight,
          );
        }
      }
      const nodes = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      while (nodes.nextNode()) {
        const node = nodes.currentNode;
        if (!node.textContent?.trim()) continue;
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) {
          if (
            rect.top < box.top + 25 ||
            rect.bottom > box.bottom - 25 ||
            rect.left < box.left + 33 ||
            rect.right > box.right - 33
          ) {
            warnings.push('Вне полей на странице ' + (i + 1) + '. ' + node.textContent);
          }
        }
      }
    }
    if (warnings.length) throw new Error(warnings.join('\n'));
    return pages.length;
  });
}

// Chromium gives variable Type 3 fonts a box based on painted outlines alone.
// A blank glyph (e.g. a space) has its box at the origin. Expand positive left
// bounds to include it for Poppler, retaining every byte offset in the PDF.
function includeSpaceGlyphs(pdf: Buffer) {
  const type3 =
    /\/Subtype \/Type3\n\/FontMatrix \[[^\]\n]+\]\n\/FirstChar \d+\n\/LastChar \d+\n\/FontBBox \[([1-9]\d*)/g;
  for (const match of pdf.toString('latin1').matchAll(type3)) {
    const offset = match.index! + match[0].length - match[1].length;
    pdf.write('0'.padEnd(match[1].length), offset, 'ascii');
  }
}

const left = process.argv.includes('--left');
const sideStyles = left ? await readFile('src/school/orientation/mirror.css', 'utf8') : '';
const proof = process.argv.includes('--proof');
if (left && proof) throw Error('Укажите один вариант тетради');
const destination = left ? 'private/left' : proof ? '.work/workbook-proofs' : 'private/workbooks';
const selected = process.argv.slice(2).filter((argument) => argument !== '--proof' && argument !== '--left');
const queue = selected.length ? packs.filter((pack) => selected.includes(pack.id)) : packs;
if (queue.length !== new Set(selected.length ? selected : packs.map((pack) => pack.id)).size)
  throw new Error('Неизвестный номер тетради');
const executablePath =
  process.env.PDF_BROWSER_PATH ||
  [
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    chromium.executablePath(),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find((path) => existsSync(path));
const browser = await chromium.launch({ executablePath });
try {
  await mkdir(destination, { recursive: true });
  for (const pack of queue) {
    if (left && !pack.items.some((l) => /data-dm-(?:reflect|grip|pick|finger)|dm-spatial/.test(drawing(l.id))))
      continue;
    const n = pack.items.length;
    if (!n) throw new Error('Пустая тетрадь ' + pack.id);
    const nIndexes = workbookTocPages(n);
    const perIndex = Math.ceil(n / nIndexes);
    const total = workbookPages(pack);
    const pages = [
      await cover(pack),
      ...Array.from({ length: nIndexes }, (_, i) =>
        contents(pack, i * perIndex, i + 1, nIndexes, perIndex, total),
      ),
      ...pack.items.flatMap((lesson, i) => {
        const toc = 1 + Math.floor(i / perIndex);
        return [
          worksheet(pack, lesson, i + 1, toc, total),
          ...extension(lesson, i + 1, toc, workbookStart(n, i), total),
        ];
      }),
    ];
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 }, offline: true });
    await page.emulateMedia({ media: 'print' });
    await page.setContent(`<!doctype html><html lang="ru"${left ? ' data-dm-hand="left"' : ''}><head><meta charset="utf-8">
      <title>${text(brand.name)} / ${pack.number} / ${text(pack.title)}</title>
      <style>${faces.join('\n')}${styles}${sideStyles}:root{--tint:${pack.tint}}</style></head>
      <body>${pages.join('')}</body></html>`);
    const sheets = await fit(page);
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
    includeSpaceGlyphs(pdf);
    const path = destination + '/' + pack.id + (left ? '-left' : '') + '.pdf';
    const printed = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
    if (sheets !== total || printed !== total) throw new Error(`${pack.id} / ${printed} стр. вместо ${total}`);
    await writeFile(path, pdf);
    await chmod(path, 0o600);
    console.info(`${path} / ${total} стр. / ${Math.round(pdf.byteLength / 1024)} КБ`);
    await page.close();
  }
} finally {
  await browser.close();
}
