import { test, expect, type Page, type Locator } from '@playwright/test';
import { ready, paceReading } from './pages';
import { workById } from '../../server/press';
import { editions, sku } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import { inStart } from '../../src/academy/model';

const P01 = '/read/odna-nota/',
  P02 = '/read/ritm-i-taby/',
  P04 = '/read/intervaly/',
  P12 = '/read/septakkordy/';
const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true });
async function hear(page: Page, control: Locator, expected: string) {
  const sound = page.waitForResponse((r) => r.url().includes('/audio/' + expected + '.wav'));
  await control.click();
  const audio = await sound;
  expect(audio.ok()).toBe(true);
  expect(audio.headers()['content-type']).toMatch(/^audio\/wav/);
  expect((await audio.body()).subarray(0, 4).toString()).toBe('RIFF');
  await expect(control).toHaveAttribute('aria-pressed', 'true');
  await expect(control.locator('.sound-mark')).toHaveText('■');
  return new URL(audio.url()).searchParams;
}

for (const [width, height] of [
  [390, 844],
  [768, 1024],
  [1440, 900],
]) {
  test.describe('Читалка на ' + width + ' px', () => {
    test.use({ viewport: { width, height }, isMobile: width === 390, hasTouch: width <= 768 });
    test('Старт. Унисон, две верные позиции A3 и нижняя октава. Возврат к упражнению', async ({ page }) => {
      const audio: string[] = [],
        external: string[] = [];
      page.on('request', (r) => {
        const url = new URL(r.url());
        if (url.pathname.endsWith('.wav')) audio.push(url.pathname);
        if (url.protocol.startsWith('http') && !['localhost', '127.0.0.1'].includes(url.hostname))
          external.push(url.hostname);
      });
      await page.goto('/start/');
      await page.locator('[data-start=P01] a.btn').click();
      await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '1');
      await page.locator('.ac-order button').click();
      await page.locator('#ac-sections button').nth(1).click();
      await expect(page.locator('.ac-intro')).toContainText('A2');
      await expect(page.locator('.ac-visual .ac-chart>figure svg:visible')).toHaveAttribute(
        'aria-label',
        /Струна 6 лад 5 A2, Струна 5 лад 0 A2/,
      );
      await page.locator('.ac-next button').last().click();
      await expect(page.locator('.ac-blind')).toContainText('Где ещё звучит A3');
      await expect(page.locator('.ac-watch a')).toHaveAttribute('target', '_blank');
      await expect(page.locator('iframe')).toHaveCount(0);
      await page.locator('.ac-watch button').click();
      const point = (s: number, f: number) => page.locator('[data-point="' + s + '-' + f + '"]');
      await expect(point(3, 2)).toHaveText('A3');
      await expect(point(4, 7)).toHaveText('');
      await expect(point(5, 12)).toHaveText('');
      expect(audio).toEqual([]);
      await point(6, 5).click();
      await expect(page.locator('.grid-reply')).toContainText('Это A2. Имя совпало, но нота на октаву ниже');
      await point(5, 0).click();
      await expect(page.locator('.grid-reply')).toContainText('октаву ниже');
      await point(4, 7).click();
      await expect(point(4, 7)).toHaveClass(/hit/);
      await point(4, 7).focus();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('End');
      await expect(point(5, 12)).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('.neck-actions')).toContainText('Найдено 2 из 2');
      await page.locator('.ac-lab-bottom .btn').click();
      await expect(page.locator('[data-quiz]')).toHaveAttribute('data-quiz', '1');
      await page.getByRole('radio', { name: 'Лад 7' }).check();
      await button(page, 'Проверить ответ').click();
      await expect(page.locator('.ac-eval.good')).toBeVisible();
      await page.reload();
      await expect(page.locator('.ac-resume')).toContainText('Продолжить с места остановки');
      await expect(page.locator('.ac-eval.good')).toBeVisible();
      await page.locator('.quiz-actions .btn').click();
      await expect(page.locator('.ac-eval')).toHaveCount(0);
      await hear(page, page.locator('.by-ear .ac-sound'), 'q2');
      await button(page.locator('[data-quiz]'), 'Показать ответ').click();
      await expect(page.locator('.ac-eval')).toContainText('Последний на октаву выше');
      expect(external).toEqual([]);
    });
    test('Такт 4/4. Ноты, табы, пауза и метроном, восстановление трёх дорожек и увеличение', async ({
      page,
    }) => {
      await page.goto(P02 + '?chapter=2');
      const diagram = page.locator('.ac-visual .ac-chart>figure .staff-bar');
      await expect(diagram).toHaveAttribute('aria-label', /4\/4/);
      await page.locator('.ac-visual .ac-scale').click();
      const modal = page.getByRole('dialog', { name: 'Увеличенная схема' });
      await button(modal, 'Увеличить').click();
      await expect(modal.locator('output')).toHaveText('125%');
      await page.keyboard.press('Escape');
      await page.locator('.ac-lab-open').click();
      const lab = page.locator('.bar-lab');
      const play = lab.locator('.ac-sound').first();
      const query = await hear(page, play, '1');
      expect(query.get('click')).toBe('1');
      expect(query.get('tempo')).toBe('72');
      await expect(lab.locator('svg>rect')).toBeVisible();
      await play.click();
      for (const [key, answers] of Object.entries({
        Табы: ['2 / 0', '2 / 1', '2 / 3', '1 / 0'],
        Ноты: ['B4', 'C5', 'D5', 'E5'],
        Счёт: ['1', '2', 'и', '3'],
      })) {
        await button(lab, key).click();
        for (const [i, a] of answers.entries()) await lab.getByLabel('Событие ' + (i + 1)).selectOption(a);
        await button(lab, 'Проверить строку').click();
        await expect(lab.locator('p[role=status]')).toContainText('Верно');
      }
      await page.locator('.ac-next button').last().click();
      await expect(diagram).toHaveAttribute('aria-label', /пауза на 4 восьмых/);
    });
    test('P12. Верхний голос F–E, пять форм, обе записи, исполнимый F7 и перенос на C', async ({ page }) => {
      await page.goto(P12);
      const root = page.locator('.ac-visual .ac-chart>figure');
      await expect(root.locator('.grips code')).toHaveText(['xx3211', 'xx3210']);
      await expect(root.locator('.grips em.change')).toHaveText(['F', 'E']);
      await page.locator('.ac-lab-open').click();
      const lab = page.locator('.ac-lab');
      const formula = lab.locator('.formula');
      const play = lab.locator('.ac-sound');
      await expect(lab.locator('.ac-pills button')).toHaveCount(5);
      await hear(page, play.first(), 'lab1');
      await expect(formula).toContainText('F–A–C–F');
      await hear(page, play.last(), 'lab2');
      await expect(formula).toContainText('F–A–C–E');
      await expect(formula.locator('mark')).toHaveText('0');
      await button(lab, 'F7').click();
      await expect(formula).toContainText('xx3241');
      await expect(formula).toContainText('E♭');
      await expect(formula).toContainText('♭7');
      await button(lab, 'Fsus2').click();
      await expect(formula).toContainText('xx3011');
      await button(lab, 'Fadd9').click();
      await expect(formula).toContainText('xx3213');
      await page.locator('.ac-strip button').nth(1).click();
      await expect(root.locator('.grips code')).toHaveText(['xx3241', '131211']);
      await page.locator('.ac-strip button').nth(3).click();
      await page.locator('.ac-lab-open').click();
      await button(lab, 'Cmaj7').click();
      await expect(formula).toContainText('x32000');
      await page.locator('.ac-tabs button').nth(2).click();
      await page.getByRole('radio', { name: 'x32000' }).check();
      await button(page, 'Проверить ответ').click();
      await expect(page.locator('.ac-eval.good')).toContainText('большая септима');
      await expect(page.locator('.ac-reader')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  });
}

test('Место чтения сохраняется при смене режима и скачивании книги без входа', async ({ page, context }) => {
  const book = '/books/intervaly/';
  await page.goto(book);
  await page.evaluate(() =>
    localStorage.setItem('dm.edition.v1.p04', JSON.stringify({ chapter: 3, panel: 'read' })),
  );
  await page.goto(P04 + '?view=print');
  expect((await page.request.head('/api/editions/p04/pages/8.webp')).status()).toBe(200);
  await expect(page.locator('.dm-paper').first()).toBeVisible();
  await page.locator('.ac-print nav a').click();
  await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '3');
  await page.locator('.ac-strip button').nth(1).click();
  await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '2');
  await page.goto(book);
  const read = page.locator('main [data-continue=p04]:visible').first();
  await expect(read).toContainText('Продолжить');
  const pdf = page.locator('main a[href="/api/editions/p04/file"]:visible').first();
  const [doc] = await Promise.all([page.waitForEvent('download'), pdf.click()]);
  expect(doc.suggestedFilename()).toMatch(/\.pdf$/i);
  const parts: Buffer[] = [];
  for await (const part of await doc.createReadStream()) parts.push(Buffer.from(part));
  expect(Buffer.concat(parts).length).toBe(editions.find((b) => sku(b) === 'p04')!.facts!.bytes);
  await doc.delete();
  await read.click();
  await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '2');
  const tab = await context.newPage();
  await tab.goto(P04);
  await expect(tab.locator('[data-chapter]')).toHaveAttribute('data-chapter', '2');
  await tab.close();
  expect(await context.cookies()).toEqual([]);
});

test('Уровень, тема, формат издания, выравнивание кнопок и место в каталоге при возвращении', async ({
  page,
}) => {
  await page.goto('/books/');
  const cards = page.locator('[data-entry-book]:visible');
  for (const w of [1440, 768, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await ready(page);
    const rows = await cards.evaluateAll((items) =>
      items.map((item) => [
        Math.round(item.getBoundingClientRect().top),
        Math.round(item.querySelector('.foot')!.getBoundingClientRect().top),
      ]),
    );
    for (const [y, edge] of rows)
      expect(rows.filter(([same]) => same === y).every(([, p]) => Math.abs(p - edge) <= 1)).toBe(true);
  }
  const level = page.locator('[data-filters] select[name=level]');
  await level.selectOption('4');
  await expect(page.locator('[data-edition=p18][data-entry-book]')).toBeVisible();
  await expect(page.locator('[data-edition=p07][data-entry-book]')).toBeHidden();
  await level.selectOption('2');
  await expect(page.locator('[data-edition=p07][data-entry-book]')).toBeVisible();
  await expect(page.locator('[data-edition=p15][data-entry-book]')).toBeVisible();
  await level.selectOption('0');
  await page.locator('[data-filters] select[name=topic]').selectOption('Гриф');
  const format = page.locator('[data-filters] select[name=format]');
  await format.selectOption('book');
  const ids = await cards.evaluateAll((items) => items.map((item) => item.getAttribute('data-edition')));
  expect(ids).toContain('p01');
  await page.reload();
  await expect(cards).toHaveCount(ids.length);
  await expect(level).toHaveValue('0');
  await expect(format).toHaveValue('book');
  await expect(page.locator('[data-filters] select[name=topic]')).toHaveValue('Гриф');
  await page.locator('[data-reset]').click();
  await expect(cards).toHaveCount(110);
  await format.selectOption('book');
  await expect(cards).toHaveCount(100);
  const target = cards.nth(16).locator('a.book');
  await target.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const y = await page.evaluate(() => scrollY);
  expect(y).toBeGreaterThan(1400);
  await target.click();
  await expect(page).not.toHaveURL(/\/books\/\?/);
  await page.goBack();
  await expect(page).toHaveURL(/format=book/);
  await expect(cards).toHaveCount(100);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y, -1);
});

test('Оба издания «Старта» можно полностью пройти без аккаунта. Сразу после них открывается P04', async ({
  page,
}) => {
  // Complete both expanded editions, including both questions in every chapter.
  test.setTimeout(160_000);
  for (const [id, path, next] of [
    ['p01', P01, P02],
    ['p02', P02, P04],
  ]) {
    await page.goto(path);
    const units = workById(id)!.units;
    for (const [i, unit] of units.entries()) {
      await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', String(i + 1));
      await page.locator('.ac-explanation').getByRole('button', { name: 'К заданиям', exact: true }).click();
      for (const [k, q] of unit.tasks.entries()) {
        await expect(page.locator('[data-quiz]')).toHaveAttribute('data-quiz', String(k + 1));
        await page.getByRole('radio', { name: q.correct, exact: true }).check();
        await button(page, 'Проверить ответ').click();
        await expect(page.locator('.ac-eval.good p')).toHaveText(q.why);
        await page.locator('.quiz-actions .btn').click();
      }
    }
    await expect(page.locator('.ac-end h2')).toContainText(`${units.length * 2} из ${units.length * 2}`);
    await expect(page.locator('.ac-end a:visible')).toHaveAttribute('href', next);
    await page.reload();
    await expect(page.locator('.ac-end h2')).toContainText(`${units.length * 2} из ${units.length * 2}`);
  }
  await page.locator('.ac-end a:visible').click();
  await expect(page).toHaveURL(/\/read\/intervaly\//);
  await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '1');
});

test('Триоли, Drop D, DADGAD, две независимые партии и послойная проверка диктанта', async ({ page }) => {
  await page.goto('/read/karta-oktav/?chapter=3&practice=1');
  const tune = page.locator('.tune');
  await tune.locator('select').selectOption('1');
  await expect(tune.locator('p')).toHaveText('6 / 2 = E2 · 6 / 5 = G2 · 6 / 7 = A2');
  await tune.locator('input').uncheck();
  await expect(tune.locator('p')).toHaveText('6 / 0 = D2 · 6 / 3 = F2 · 6 / 5 = G2');
  await page.goto('/read/karta-oktav/?chapter=4&practice=1');
  await tune.locator('select').selectOption('2');
  await expect(tune.locator('p')).toHaveText('3 / 0 = G3 · 2 / 2 = B3 · 1 / 2 = E4');
  await page.goto('/read/ritm-bez-podskazki/?chapter=4&practice=1');
  const ticks = page.locator('.ac-triplet .six button');
  for (const i of [0, 3, 6, 9, 12, 14, 16, 18, 20, 22]) await ticks.nth(i).click();
  await button(page, 'Проверить ритм').click();
  await expect(page.locator('.ac-triplet p[role=status]')).toContainText('Верно');
  await page.goto('/read/iz-motiva-v-aranzhirovku/');
  const [first, second] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('.wav?part=first')),
    page.waitForResponse((r) => r.url().includes('.wav?part=second')),
    page.locator('.ac-visual .ac-sound').first().click(),
  ]);
  expect((await first.body()).equals(await second.body())).toBe(false);
  const mix = page.locator('.ac-visual .ac-mixer button');
  await mix.first().click();
  await expect(mix.first()).toHaveAttribute('aria-pressed', 'false');
  await mix.last().click();
  await expect(mix.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(mix.last()).toHaveAttribute('aria-pressed', 'false');
  await page.goto('/read/smena-akkorda/');
  await expect(page.locator('.ac-visual figure')).toHaveCount(0);
  await hear(page, page.locator('.ac-blind .ac-sound'), '1');
  await page.locator('.ac-blind textarea').fill('↗ ↗ ↘ ↘');
  await button(page.locator('.ac-blind'), 'Показать ответ').click();
  await expect(page.locator('.ac-visual .ac-draft')).toContainText('↗ ↗ ↘ ↘');
  await page.goto('/read/smena-akkorda/?chapter=4&task=2');
  for (let i = 1; i <= 3; i++) {
    await button(page, 'Подсказка ' + i + ' из 3').click();
    await expect(page.locator('.ac-hints li')).toHaveCount(i);
  }
  await expect(page.locator('.ac-eval')).toHaveCount(0);
  await button(page.locator('[data-quiz]'), 'Показать ответ').click();
  await expect(page.locator('.ac-eval')).toContainText('C4 – D4');
});

// A fresh context per book bounds the history and rendering resources held
// by WebKit. Keep every chapter, sheet, revealed diagram and width in the sweep.
test.describe('Все разделы и встроенные упражнения', () => {
  for (const book of editions) {
    test(`${book.id} · ${book.title} · Геометрия на трёх ширинах`, async ({ page }) => {
      test.setTimeout(240_000);
      const issues: string[] = [];
      const requests: string[] = [];
      page.on('pageerror', (e) => issues.push(page.url() + ' ' + e.message));
      page.on('request', (r) => {
        if (r.url().includes('/audio/')) requests.push(r.url());
      });
      let checked = 0;
      expect(editions.map(sku).filter(inStart).sort()).toEqual(['p01', 'p02']);
      for (let chapter = 1; chapter <= book.contents.length; chapter++) {
        await paceReading(readPath(book), test.info().config.workers);
        await page.goto(readPath(book) + '?chapter=' + chapter + '&practice=1');
        await expect(page.locator('.ac-lab')).toBeVisible();
        await expect(page.locator('.ac-heading h2')).toHaveText(book.contents[chapter - 1]);
        if (await page.locator('.ac-compose').count())
          await button(page.locator('.ac-compose'), 'Показать ответ').click();
        if (await page.locator('.ac-blind').count()) await page.locator('.ac-blind .ac-text').last().click();
        for (const [width, height] of [
          [390, 844],
          [768, 1024],
          [1440, 900],
        ]) {
          await page.setViewportSize({ width, height });
          await ready(page);
          const failures = await page.evaluate(() => {
            const out: string[] = [];
            const screen = document.documentElement.clientWidth;
            const name = (el: Element) => (el.textContent || '').trim().slice(0, 29);
            if (document.documentElement.scrollWidth > screen + 1)
              out.push('ширина ' + document.documentElement.scrollWidth);
            for (const el of document.querySelectorAll<HTMLElement>(
              '.reading :is(h1,h2,h3,h4,.ac-intro,.press-plate,button,code,.formula,.ac-saved,textarea,select,a)',
            )) {
              const r = el.getBoundingClientRect();
              if (!r.width || el.closest('.neck-viewport,.chart-box,.chart-pan,dialog:not([open])')) continue;
              if (r.left < -1 || r.right > screen + 1) out.push(name(el) + ' вне экрана');
              if (el.clientWidth && el.scrollWidth > el.clientWidth + 3 && !el.matches('select'))
                out.push(name(el) + ' шире блока ' + el.scrollWidth + '/' + el.clientWidth);
            }
            for (const plate of document.querySelectorAll<HTMLElement>('.ac-chart > .press-plate')) {
              const column = plate.parentElement!.clientWidth;
              if (column > 200 && plate.getBoundingClientRect().width < column - 3)
                out.push('схема сжата внутри колонки ' + column);
            }
            for (const el of document.querySelectorAll<SVGTextElement>('.press-plate svg text')) {
              const r = el.getBoundingClientRect();
              const svg = el.ownerSVGElement!.getBoundingClientRect();
              if (!svg.width || !r.width) continue;
              if (
                r.left < svg.left - 2 ||
                r.right > svg.right + 2 ||
                r.top < svg.top - 3 ||
                r.bottom > svg.bottom + 3
              )
                out.push(name(el) + ' за границей SVG');
              if (el.closest('.staff-bar') && el.getAttribute('font-size') === '20' && r.height < 13)
                out.push('мелкие табы');
            }
            return [...new Set(out)];
          });
          if (failures.length)
            issues.push(book.id + ' / ' + chapter + ' / ' + width + ' ' + failures.join(' · '));
        }
        const list = workById(sku(book))!.units[chapter - 1].sheets.map((leaf) => leaf.title);
        if (!list.length) continue;
        for (const [width, height] of [
          [390, 844],
          [768, 1024],
          [1440, 900],
        ]) {
          await page.setViewportSize({ width, height });
          const detail = await page.evaluate(async (titles) => {
            const out: string[] = [];
            const select = document.querySelector<HTMLSelectElement>('.ac-sheet-nav select');
            if (!select || select.options.length !== titles.length)
              return { count: 0, out: ['Число листов не совпало'] };
            const frame = () => new Promise(requestAnimationFrame);
            const label = (el: Element) => (el.textContent ?? '').trim().slice(0, 40);
            const scan = (n: number) => {
              const article = document.querySelector<HTMLElement>('.ac-sheet-body')!;
              const w = document.documentElement.clientWidth;
              const prefix = 'Лист ' + n + ' · ';
              if (document.documentElement.scrollWidth > w + 1)
                out.push(prefix + 'Ширина ' + document.documentElement.scrollWidth);
              for (const el of article.querySelectorAll<HTMLElement>(
                'h3,p,textarea,button,input,figure,code,a,.ac-chart,.journal-map',
              )) {
                const r = el.getBoundingClientRect();
                if (
                  el.matches('.ac-chart > .press-plate') &&
                  el.parentElement!.clientWidth > 200 &&
                  r.width < el.parentElement!.clientWidth - 3
                )
                  out.push(prefix + 'схема сжата');
                if (!r.width || el.closest('.chart-pan,dialog:not([open])')) continue;
                if (r.left < -1 || r.right > w + 1) out.push(prefix + label(el) + ' вне экрана');
                if (el.clientWidth && el.scrollWidth > el.clientWidth + 3 && !el.matches('input,textarea'))
                  out.push(prefix + label(el) + ' не помещается ' + el.scrollWidth + '/' + el.clientWidth);
              }
              for (const el of article.querySelectorAll<SVGTextElement>('svg text')) {
                const r = el.getBoundingClientRect(),
                  area = el.ownerSVGElement!.getBoundingClientRect();
                if (
                  r.width &&
                  (r.left < area.left - 2 ||
                    r.right > area.right + 2 ||
                    r.top < area.top - 3 ||
                    r.bottom > area.bottom + 3)
                )
                  out.push(prefix + label(el) + ' за границей SVG');
              }
            };
            for (const [i, title] of titles.entries()) {
              const n = i + 1;
              if (select.value !== String(n)) {
                select.value = String(n);
                select.dispatchEvent(new Event('change', { bubbles: true }));
              }
              await frame();
              const heading = document.querySelector('.ac-sheet-body header h3')?.textContent;
              const num = Number(select.options[i].text.split(' · ')[0]);
              if (heading !== title) out.push(n + ' · Заголовок ' + heading + ' вместо ' + title);
              if (
                document.querySelector('.ac-sheet-nav a')?.getAttribute('href') !==
                '?view=print&paper=' + num
              )
                out.push(n + ' · Переход на страницу ' + num);
              scan(n);
              const reveal = Array.from(
                document.querySelectorAll<HTMLButtonElement>('.ac-sheet-media button'),
              ).find((el) => /^(Показать схему|Сверить со схемой)$/.test(label(el)));
              if (reveal) {
                reveal.click();
                await frame();
                scan(n);
              }
            }
            return { count: titles.length, out: Array.from(new Set(out)) };
          }, list);
          checked += detail.count;
          if (detail.out.length)
            issues.push(book.id + ' / ' + chapter + ' / ' + width + ' ' + detail.out.join(' · '));
        }
      }
      expect(checked).toBe(3 * book.facts!.sheets!);
      expect(requests).toEqual([]);
      expect(issues).toEqual([]);
    });
  }
});

test('Группировка на слух до подсказки и черновик диктанта после обновления', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/read/ritm-bez-podskazki/?chapter=3');
  const blind = page.locator('.ac-blind');
  await expect(blind).toBeVisible();
  await expect(page.locator('.ac-lesson')).not.toContainText(/Три пары|Две тройки|Опоры лежат/);
  const selected = new Set<string>();
  for (let n = 0; n < 2; n++) {
    if (n) await blind.locator('.ear-next').click();
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/chapters/3/audio/')),
      blind.locator('.ac-sound').click(),
    ]);
    expect(response.status()).toBe(200);
    const id = new URL(response.url()).pathname.split('/').pop();
    const compound = id === '1.wav';
    expect(response.url()).not.toContain('click=1');
    selected.add(String(id));
    await expect(blind.locator('figure')).toHaveCount(0);
    await expect(blind.locator('.six')).toHaveCount(0);
    await button(blind, compound ? '6/8' : '3/4').click();
    for (const i of compound ? [0, 3] : [0, 2, 4]) await blind.locator('.six button').nth(i).click();
    await button(blind, 'Проверить акценты').click();
    await expect(blind.locator('[role=status]')).toContainText('Верно');
    await expect(blind.locator('figure')).toHaveCount(1);
  }
  expect(selected.size).toBe(2);
  await button(blind, 'Показать ответ').click();
  await expect(page.locator('.ac-explanation .ac-note')).toBeVisible();
  await page.goto('/read/smena-akkorda/?chapter=2');
  const pitch = blind.getByLabel('Восьмая 1', { exact: true });
  const rest = blind.getByLabel('Восьмая 2', { exact: true });
  await pitch.selectOption('G3');
  await rest.selectOption('—');
  await blind.locator('textarea').fill('Пробую второй раз');
  await page.reload();
  await expect(pitch).toHaveValue('G3');
  await expect(rest).toHaveValue('—');
  await button(blind, 'Показать ответ').click();
  await expect(page.locator('.ac-visual .ac-draft')).toContainText('Пробую второй раз');
  await expect(page.locator('.ac-visual .ear-copy li')).toHaveCount(8);
  await button(page, 'Вернуться к черновику').click();
  await expect(pitch).toHaveValue('G3');
  await page.goto('/read/smena-akkorda/?chapter=4&task=2');
  const form = page.locator('[data-quiz="2"]');
  await form.locator('summary').click();
  await expect(form.locator('.ear-cells select').first()).toHaveValue('');
  await form.locator('.ear-cells select').first().selectOption('D4');
  await button(form, 'Подсказка 1 из 3').click();
  await expect(form.locator('.ear-cells select').first()).toHaveValue('D4');
  await expect(form.locator('.ear-copy')).toHaveCount(0);
});

test('Музыкальные варианты. Меняем один голос, слушаем собственный припев и играем кантри в двух позициях', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const exercise = page.locator('.ac-compose');
  const press = async (name: string) => button(exercise, name).click();
  const listen = exercise.locator('.ac-sound');
  const evaluation = exercise.locator('.ac-eval');
  await page.goto('/read/smena-akkorda/?chapter=3&practice=1');
  await expect(evaluation).toHaveCount(0);
  await hear(page, listen, 'lab1');
  await button(exercise, 'A3').focus();
  await page.keyboard.press('Enter');
  await expect(listen).toHaveAttribute('aria-pressed', 'false');
  await hear(page, listen, 'lab2');
  await press('Показать ответ');
  await expect(evaluation).toContainText('шестую ступень');
  await press('Am');
  await expect(evaluation).toHaveCount(0);
  await press('Показать ответ');
  await expect(evaluation).toContainText('основном тоне');
  await page.goto('/read/ot-riffa-k-pripevu/?chapter=4&practice=1');
  await expect(exercise.locator('.ac-mixer')).toHaveCount(0);
  for (const name of ['Восьмые', 'Квинта', 'Добавить']) await press(name);
  await hear(page, listen, 'lab8');
  await expect(exercise.locator('.ac-mixer')).toBeVisible();
  await press('Показать ответ');
  await expect(evaluation).toContainText('32 атаки');
  await expect(evaluation).toContainText('E3, C3, G3, D3');
  await press('Как в куплете');
  await expect(evaluation).toHaveCount(0);
  await page.goto('/read/kantri-mezhdu-akkordami/?chapter=1&practice=1');
  await press('Проверить выбор');
  await expect(evaluation).toContainText('перекрыло');
  await press('Три');
  await press('A4');
  await hear(page, listen, 'lab5');
  await press('Проверить выбор');
  await expect(evaluation).toContainText('A4 — терция F');
  await expect(evaluation).toHaveClass(/good/);
  for (const [chapter, bottom, note] of [
    [2, 'C4', 'Струна 3 лад 5 C4'],
    [3, 'G3', 'Струна 4 лад 5 G3'],
  ] as const) {
    await page.goto('/read/kantri-mezhdu-akkordami/?chapter=' + chapter + '&practice=1');
    await press('Проверить выбор');
    await expect(evaluation).toHaveClass(/retry/);
    await expect(exercise.locator('svg.board-map')).toHaveCount(0);
    await press(bottom);
    await hear(page, listen, 'lab3');
    await press('Проверить выбор');
    await expect(evaluation).toHaveClass(/good/);
    await expect(exercise.locator('svg.board-map').first()).toHaveAttribute('aria-label', new RegExp(note));
  }
});
test('Длительности в «Старте». Половинная пауза, деление первой доли, неизменный темп и возврат к черновику', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(P02 + '?chapter=3&practice=1');
  const lab = page.locator('.bar-lab');
  const fill = async (values: string[]) => {
    for (const [i, v] of values.entries()) await lab.getByLabel('Событие ' + (i + 1)).selectOption(v);
    await button(lab, 'Проверить строку').click();
  };
  await expect(lab.locator('.ac-duration li')).toHaveText(['B3', 'C4', 'D4', 'Тишина']);
  await fill(['1/4', '1/8', '1/8', '1/2']);
  await expect(lab.locator('p[role=status]')).toContainText('событие 4');
  await page.locator('.ac-watch button').click();
  await expect(lab.getByLabel('Событие 2')).toHaveValue('1/8');
  await lab.getByLabel('Событие 4').selectOption('пауза 1/2');
  await button(lab, 'Проверить строку').click();
  await expect(lab.locator('p[role=status]')).toContainText('Верно');
  await page.goto(P02 + '?chapter=4&practice=1');
  const sound = lab.locator('.ac-sound');
  await lab.getByLabel('Темп в четвертях в минуту').focus();
  await page.keyboard.press('ArrowRight');
  const base = await hear(page, sound, '1');
  expect(base.get('tempo')).toBe('73');
  await button(lab, 'Четыре шестнадцатые').click();
  const split = await hear(page, sound, 'lab1');
  expect(split.get('tempo')).toBe(base.get('tempo'));
  expect(split.get('click')).toBe('1');
  await expect(lab.locator('.staff-bar')).toHaveAttribute('aria-label', /шестнадцатую/);
  await expect(lab.locator('rect[data-beam="2"]')).toHaveCount(3);
  await button(lab, 'Счёт').click();
  await fill(['1', 'е', 'и', 'а', '2', '3']);
  await expect(lab.locator('p[role=status]')).toContainText('Верно');
  await button(lab, 'Две восьмые').click();
  await expect(lab.locator('rect[data-beam="2"]')).toHaveCount(0);
  await expect(lab.locator('output')).toHaveText('73 BPM');
});
