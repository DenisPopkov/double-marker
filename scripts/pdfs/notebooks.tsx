import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PDFDocument } from 'pdf-lib';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile, rename, rm, mkdtemp } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import QR from 'qrcode';
import { works } from '../../server/press';
import { examFor, project } from '../../server/school/teaching';
import type { Work } from '../../server/press/kit';
import { bookForProduct } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import { sheetFonts } from './shelf';
import { loadConfig, loopback } from '../../server/config';
import { paginate, starts } from '../../server/press/pagination';

const cfg = loadConfig();
const origin = process.env.DM_READER_URL || (
  cfg.lanHosts.length && loopback(new URL(cfg.site).hostname)
    ? 'http://' + cfg.lanHosts[0] + (cfg.port === 80 ? '' : ':' + cfg.port)
    : cfg.site);
if(!/^https?:\/\/[a-z0-9.:\[\]-]+(?:\/[a-z0-9-]+)?$/i.test(origin))throw Error('Проверьте адрес читалки');
const pad = (n: number) => String(n).padStart(2, '0');
function Link({ url, label }: { url: string; label: string }) {
  const { modules } = QR.create(url, { errorCorrectionLevel: 'M' });
  const cells = modules.size;
  let draw = '';
  for (let r = 0; r < cells; r++)
    for (let c = 0; c < cells; c++) if (modules.get(r, c)) draw += 'M' + c + ' ' + r + 'h1v1h-1z';
  return (
    <a className="code" href={url}>
      <svg viewBox={[-4, -4, cells + 8, cells + 8].join(' ')} shapeRendering="crispEdges">
        <rect x="-4" y="-4" width={cells + 8} height={cells + 8} fill="white" />
        <path d={draw} />
      </svg>
      <span>{label} ↗</span>
    </a>
  );
}
function Grid({ id }: { id: string }) {
  const count = id === 'p40' ? 4 : id === 'p41' ? 8 : 6;
  const technical = ['p44', 'p45', 'p46', 'p47', 'p48'].includes(id);
  const dy = 80 / (count - 1);
  if (technical)
    return (
      <svg viewBox="0 0 692 99" className="tab">
        {['Исходные условия', 'Проба или сигнал', 'Результат'].map((label, i) => (
          <g key={i}>
            <text x="0" y={23 + i * 32} fontSize="13">
              {label}
            </text>
            <line x1="133" y1={26 + i * 32} x2="690" y2={26 + i * 32} stroke="#777" />
          </g>
        ))}
      </svg>
    );
  return (
    <svg viewBox="0 0 692 99" className="tab">
      {Array.from({ length: count }, (_, n) => n + 1).map((v, i) => (
        <g key={v}>
          <text x="1" y={14 + i * dy} fontSize="11">
            {v}
          </text>
          <line x1="17" y1={10 + i * dy} x2="690" y2={10 + i * dy} stroke="#777" strokeWidth=".8" />
        </g>
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={'M' + (17 + 168 * i) + ' 10v80'} stroke="#444" />
      ))}
    </svg>
  );
}
function Notebook({ w }: { w: Work }) {
  const id = w.id.toLowerCase();
  const book = bookForProduct(id)!;
  const exam = examFor(w);
  const url = origin + readPath(book);
  const pageNos = starts(paginate(w));
  const count = w.units.length + 2;
  function frame(n: number, title: string, caption: string, href: string, children: React.ReactNode) {
    return (
      <article key={n}>
        <header>
          <strong>● ● &nbsp; Двойная метка</strong>
          <span>
            {w.id} &nbsp;/&nbsp; {book.title}
          </span>
        </header>
        <main>
          <section className="heading">
            <div>
              <b>{caption}</b>
              <h1>{title}</h1>
            </div>
            <Link url={href} label={n > count - 2 ? 'Итог' : 'В главу'} />
          </section>
          {children}
        </main>
        <footer>
          <span>{new URL(origin).host} &nbsp; · &nbsp; Откройте QR камерой или нажмите на код в PDF</span>
          <strong>
            {pad(n)} / {pad(count)}
          </strong>
        </footer>
      </article>
    );
  }
  return (
    <>
      {w.units.map((unit, i) => {
        const pos = i + 1,
          work = project(w, pos);
        return frame(
          pos,
          unit.title,
          'Домашняя работа ' + pad(pos) + '   /   Книга, с. ' + pageNos[i],
          url + '?chapter=' + pos,
          <>
            <p className="goal">{work.assignment}</p>
            <h2>Без подсказки</h2>
            <p>{work.repeat}</p>
            <div className="ruled" />
            <h2>Две попытки</h2>
            <table>
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Темп или время</th>
                  <th>Что слышно</th>
                  <th>Что меняю</th>
                </tr>
              </thead>
              <tbody>
                {[0, 1].map((j) => (
                  <tr key={j}>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {work.check ? (
              <div className="verify">
                <b>Промежуточная проверка</b>
                <p>{work.check.task}</p>
                <p className="small">Сверьте результат на последнем листе после попытки.</p>
              </div>
            ) : (
              <>
                <h2>Мой пример</h2>
                <p className="small">
                  {['p44', 'p45', 'p46', 'p47', 'p48'].includes(id)
                    ? 'Опишите последовательность и запишите, где что-то изменилось.'
                    : id === 'p41'
                      ? 'Первая струна сверху. Для семиструнной гитары оставьте нижнюю строку пустой.'
                      : 'Запишите табулатуру, схему или ход решения. Первая струна сверху.'}
                </p>
                <Grid id={id} />
              </>
            )}
            <h2>Проверить в читалке</h2>
            <p>{unit.tasks[0].ask}</p>
            <p className="small">
              Сверьте оба ответа в заданиях {2 * i + 1} и {2 * i + 2}. Отметьте, что стоит повторить завтра.
            </p>
            <div className="line" />
          </>,
        );
      })}
      {frame(
        count - 1,
        exam.title,
        'Итоговая работа   /   Выполнение',
        url + '?chapter=' + w.units.length + '&exam=1',
        <>
          <p className="goal">{exam.setup}</p>
          <h2>{exam.task}</h2>
          <ol>
            {exam.steps.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ol>
          <Grid id={id} />
          <div className="ruled" />
          <h2>Перенос в другую ситуацию</h2>
          <p>{exam.transfer}</p>
          <div className="ruled" />
          <p className="small">
            Завершите пробу до того, как перевернёте страницу. Если есть запись, укажите её имя и время нужного
            фрагмента.
          </p>
        </>,
      )}
      {frame(
        count,
        'Проверка результата',
        'Итоговая работа   /   Обратная связь',
        url + '?chapter=' + w.units.length + '&exam=1',
        <>
          <h2>Два контрольных задания</h2>
          {exam.checkpoints.map((c) => (
            <p key={c.chapter}>
              <b>Лист {pad(c.chapter)}.</b> {c.pass}
            </p>
          ))}
          <h2>Проверьте исполнение</h2>
          {exam.criteria.map((s, i) => (
            <p key={i} className="criterion">
              {s}
            </p>
          ))}
          <h2>Если не получилось</h2>
          {exam.errors.map((e, i) => (
            <p key={i}>
              <strong>{e.symptom}</strong> {e.fix}
            </p>
          ))}
          <div className="verify">
            <b>
              Следующая задача · {exam.related.id.toUpperCase()} / {exam.related.chapter}
            </b>
            <p>{exam.related.why}</p>
          </div>
          <h2>К чему вернусь</h2>
          <div className="line" />
        </>,
      )}
    </>
  );
}
const { assets } = await sheetFonts();
const css = await readFile('scripts/pdfs/notebooks.css', 'utf8');
const dir = 'private/notebooks';
await mkdir(dir, { recursive: true, mode: 0o700 });
const tmp = await mkdtemp('private/.notebooks-');
const executablePath =
  process.env.PDF_BROWSER_PATH ||
  [
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    chromium.executablePath(),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find((p) => existsSync(p));
const browser = await chromium.launch({ executablePath });
const files: Record<string, Uint8Array> = {};
let total = 0;
try {
  const tab = await browser.newPage({ offline: true, locale: 'ru-RU' });
  await tab.emulateMedia({ media: 'print' });
  const only = process.argv.slice(2).map((x) => x.toLowerCase());
  for (const w of works) {
    const id = w.id.toLowerCase();
    if (only.length && !only.includes(id)) continue;
    const doc = renderToStaticMarkup(<Notebook w={w} />);
    await tab.setContent(
      '<!doctype html><html lang="ru"><meta charset="utf-8"><style>' +
        assets +
        css +
        '</style><body>' +
        doc +
        '</body></html>',
    );
    const report = await tab.evaluate(async () => {
      await document.fonts.ready;
      return [...document.querySelectorAll('article')].map((page, index) => {
        const main = page.querySelector('main')!,
          end = page.querySelector('footer')!.getBoundingClientRect().top;
        let size = 17;
        while (main.getBoundingClientRect().bottom > end - 12 && size > 14) {
          page.style.fontSize = (size -= 0.25) + 'px';
        }
        return {
          page: index + 1,
          over: Math.ceil(main.getBoundingClientRect().bottom - end + 8),
          wide: page.scrollWidth > page.clientWidth + 1,
          size,
        };
      });
    });
    assert.deepEqual(
      report.filter((r) => r.over > 0 || r.wide),
      [],
      w.id + ' выход за полосу набора',
    );
    const pdf = await PDFDocument.load(
      await tab.pdf({ format: 'A4', preferCSSPageSize: true, printBackground: true }),
    );
    assert.equal(pdf.getPageCount(), w.units.length + 2, id);
    pdf.setAuthor('Двойная метка');
    pdf.setTitle(bookForProduct(id)!.title + ' · Рабочая тетрадь');
    const bytes = await pdf.save();
    await writeFile(join(tmp, id + '.pdf'), bytes, { mode: 0o600 });
    files[w.id + '.pdf'] = bytes;
    total += pdf.getPageCount();
    console.log(w.id, pdf.getPageCount(), Math.min(...report.map((r) => r.size)));
  }
  assert(Object.keys(files).length > 0);
  for (const file of Object.keys(files)) {
    const name = file.toLowerCase();
    await rename(join(tmp, name), join(dir, name));
  }
  if (!only.length) {
    const name = 'DoubleMarker-Notebooks.zip';
    await writeFile(join(tmp, name), zipSync(files, { level: 1 }), { mode: 0o600 });
    await rename(join(tmp, name), join('private', name));
  }
  console.log(Object.keys(files).length, 'тетрадей ·', total, 'листов. QR', origin);
} finally {
  await browser.close();
  await rm(tmp, { force: true, recursive: true });
}
