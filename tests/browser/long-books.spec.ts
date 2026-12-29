import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { editions, sku } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import { checkFileLink, paceReading } from './pages';
import { bookshelf } from '../../src/data/shelf';
import { workById } from '../../server/press';
import { note } from '../../src/academy/model';
const atlas = '/read/atlas-akkordov/',
  journal = '/read/90-dney/',
  sheet = '.ac-sheet-body';
async function fit(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
  const over = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        '.ac-atlas,.ac-sheet-nav,.ac-journal,.ac-sheet-copy,.ear-dictation,.day-data,.journal-map,.ac-reader button,.dm-reader-toolbar',
      ),
    ]
      .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 3)
      .map((el) => el.className),
  );
  expect(over).toEqual([]);
}

test('В каталоге виден объём каждого издания', async ({ page }) => {
  await page.goto('/books/');
  const pages = page.locator('[data-entry-book] .pages');
  await expect(pages).toHaveText(bookshelf.map((item) => item.pages + ' стр.'));
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const problems = await pages.evaluateAll((items) =>
      items.flatMap((el) => {
        const box = el.getBoundingClientRect();
        const label = el.parentElement!;
        const left = el.previousElementSibling?.getBoundingClientRect();
        return box.width === 0 ||
          (left && box.top < left.bottom && box.bottom > left.top && box.left < left.right) ||
          box.right > label.getBoundingClientRect().right + 1 ||
          label.scrollWidth > label.clientWidth + 1
          ? [el.closest('article')!.dataset.edition]
          : [];
      }),
    );
    expect(problems, width + 'px').toEqual([]);
  }
});
test('54 книги второй редакции · файлы и последние главы без входа', async ({ page }) => {
  // The revision number is shared across three series. Check the
  // entire set and preserve the nine original IDs as a separate assertion.
  test.setTimeout(210_000);
  const ids = editions.filter((e) => e.facts!.revision === 2).map(sku);
  const firstNine = ['p08', 'p09', 'p10', 'p13', 'p14', 'p16', 'p17', 'p20', 'p21'];
  const second = Array.from({ length: 25 }, (_, i) => 'p' + (24 + i));
  const third = Array.from({ length: 20 }, (_, i) => 'p' + (49 + i));
  expect([...ids].sort()).toEqual([...firstNine, ...second, ...third]);
  for (const path of [
    'p20/lookup?query=Am',
    'p20/audio.zip',
    'p21/chapters/5',
    'p17/pages/96.webp',
    'p09/file',
    'p24/file',
    'p46/tracks.zip',
    'p48/notebook.pdf',
  ]) {
    const res = await page.request.head('/api/editions/' + path);
    expect(res.status(), path).toBe(200);
    await res.dispose();
  }
  for (const b of editions.filter((e) => e.facts!.revision === 2)) {
    const id = sku(b);
    // Open the last chapter of each of the 54 books. The link and viewport checks may
    // still be visiting other chapters from the same loopback address.
    await paceReading(readPath(b), test.info().config.workers);
    await page.goto(readPath(b) + '?chapter=' + b.contents.length);
    await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', String(b.contents.length));
    await expect(page.locator('.ac-heading h2')).toHaveText(b.contents.at(-1)!);
    await expect(page.locator('.ac-files a[download][href$="audio.zip"]')).toBeVisible();
    await expect(page.locator('.ac-files a[download][href$="print.pdf"]')).toBeVisible();
    const doc = await checkFileLink(page.request, '/api/editions/' + id + '/file');
    expect(doc.status()).toBe(200);
    expect(Number(doc.headers()['content-length'])).toBe(b.facts!.bytes);
  }
});

test('Скачанные наборы WAV из P01 и P04 совпадают с оригиналами', async ({ page }) => {
  for (const id of ['p01', 'p04']) {
    await page.goto(readPath(editions.find((b) => sku(b) === id)!));
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('.ac-files a[download][href$="audio.zip"]').click(),
    ]);
    const contents = await readFile(await download.path());
    expect(contents.equals(await readFile('private/audio/' + id + '.zip'))).toBe(true);
    const files = unzipSync(contents);
    expect(Object.keys(files).filter((s) => s.endsWith('.wav'))).toHaveLength(
      editions.find((b) => sku(b) === id)!.facts!.tracks!,
    );
    expect(Buffer.from(files['index.txt']).toString()).toContain('01-A01.wav');
    await download.delete();
  }
});

for (const [width, height] of [
  [390, 844],
  [768, 1024],
  [1440, 900],
]) {
  test.describe('Длинные книги на ' + width + ' px', () => {
    test.use({ viewport: { width, height }, isMobile: width === 390, hasTouch: width < 1000 });
    test('Поиск по странице, названию, заданию и коду WAV. Переход без автозапуска и без готового ответа', async ({
      page,
    }) => {
      const toc = page.locator('.ac-order button'),
        query = page.getByRole('searchbox', { name: 'Найти в книге' });
      const requested: string[] = [];
      page.on('request', (r) => {
        if (r.url().includes('/audio/')) requested.push(r.url());
      });
      await page.goto(atlas + '?chapter=1');
      await toc.click();
      await query.fill('стр. 237');
      const button = page.locator('.ac-found button');
      await expect(button).toHaveText(/Am · Минорное трезвучие/);
      await expect(page.locator('.ac-found a')).toHaveAttribute('href', '?view=print&paper=237');
      await fit(page);
      await query.fill('Минорное трезвучие');
      await expect(button.first()).toBeVisible();
      await query.fill('9999');
      await expect(page.locator('.ac-find')).toContainText('Совпадений нет');
      await query.fill('14–В06.WAV');
      await query.press('Enter');
      await expect(page.locator('.ac-sheet-nav a')).toContainText('Стр. 237 в PDF');
      await expect(page.locator('[data-recording="b6"]')).toBeFocused();
      await expect(page.locator(sheet + ' .ac-chart>figure .live code')).toHaveCount(1);
      await toc.click();
      await query.fill('14-B04');
      await button.click();
      await expect(page.locator('[data-recording="b4"]')).toBeFocused();
      await page.goto('/read/smena-akkorda/?chapter=1');
      await toc.click();
      await query.fill('02-А02');
      await button.click();
      await expect(page.locator('.ac-blind [data-recording="2"]')).toBeFocused();
      await expect(page.locator('.ac-visual figure')).toHaveCount(0);
      await toc.click();
      await query.fill('02-Q03');
      await query.press('Enter');
      await expect(page.locator('.by-ear [data-recording="q1"]')).toBeFocused();
      await expect(page.locator('.ac-eval')).toHaveCount(0);
      await toc.click();
      await query.fill('задание 4');
      await button.click();
      await expect(page.locator('[data-quiz]')).toHaveAttribute('data-quiz', '2');
      await page.goto('/read/ritm-bez-podskazki/?chapter=2');
      for (const n of [2, 1]) {
        await toc.click();
        await query.fill('03-A0' + n);
        await query.press('Enter');
        await expect(page.locator('.ear-pulse [data-recording="' + n + '"]')).toBeFocused();
        await expect(page.locator('.ac-visual figure')).toHaveCount(0);
      }
      await fit(page);
      expect(requested).toEqual([]);
    });
    test('Указатель, выбор третьей формы, переход на стр. 237 и обратно, последняя страница атласа', async ({
      page,
    }) => {
      await page.goto(atlas + '?chapter=1');
      await page.locator('.ac-atlas>button').click();
      const input = page.locator('.atlas-search input'),
        hits = page.locator('.atlas-hits button');
      await expect(hits).toHaveCount(15);
      await page.getByRole('button', { name: 'Ещё →', exact: true }).click();
      await expect(page.locator('.atlas-tools').last()).toContainText('16–30');
      await input.fill('До/ми');
      await expect(hits.first()).toContainText('Стр. 11');
      await page.locator('.atlas-search select').first().selectOption('0');
      await expect(page.locator('.atlas-tools').first()).toContainText('Такой формы нет');
      await page.getByRole('button', { name: 'Сбросить', exact: true }).click();
      await input.fill('Ля минор');
      await expect(hits).toHaveCount(3);
      await expect(hits.last()).toContainText('Стр. 237');
      const shape = await hits.last().locator('code').innerText();
      await fit(page);
      await hits.last().click();
      await expect(page.locator(sheet + ' h3').first()).toContainText('Am ·');
      await expect(page.locator(sheet + ' .ac-chart>figure .live code')).toHaveText(shape);
      await fit(page);
      await page.locator('.ac-sheet-nav a').click();
      const jump = page.getByLabel('Перейти к странице');
      await expect(jump.locator('option')).toHaveCount(350);
      await expect(jump).toHaveValue('236');
      await jump.selectOption('349');
      await expect(page.locator('.dm-reader-lesson')).toHaveAttribute('href', '?chapter=18&sheet=12');
      await fit(page);
      await page.locator('.dm-reader-lesson').click();
      await expect(page.locator(sheet + ' h3').first()).toHaveText('Младший лад 11');
      await fit(page);
      const reference = page.locator(sheet + ' .ac-chart>figure .atlas-ref').first();
      const back = await reference.innerText();
      await reference.click();
      await expect(page.locator('.ac-sheet-nav a')).toContainText('Стр. ' + back + ' в PDF');
      await expect(page.locator(sheet + ' .ac-chart>figure .live')).toHaveCount(1);
      await page.goto(atlas + '?view=print&paper=237');
      await page.locator('.dm-reader-lesson').click();
      await expect(page.locator(sheet + ' h3').first()).toContainText('Am ·');
    });

    test('Три цели, раздельные записи по дням, календарь, перезагрузка, скачивание текста', async ({
      page,
    }) => {
      await page.goto(journal + '?day=1');
      const jump = page.getByLabel('Перейти к дню'),
        entry = page.locator('.ac-journal');
      await expect(jump.locator('option')).toHaveCount(91);
      await expect(entry.locator('h4')).toContainText('День 1 ·');
      await entry.getByLabel('Цель цикла').fill('Ровный ритм');
      await entry.getByLabel('Дата').fill('2026-12-27');
      await entry.getByLabel('Темп').fill('84');
      await entry.getByLabel('Чистых повторов').fill('4');
      await entry.getByLabel('Всего попыток').fill('2');
      await expect(entry.getByRole('alert')).toBeVisible();
      await entry.getByLabel('Всего попыток').fill('5');
      await expect(entry.getByRole('alert')).toHaveCount(0);
      await entry.getByLabel('Оценка').selectOption('Самостоятельно');
      await entry.getByLabel('Что повторить').fill('Плавнее на второй доле');
      await page.locator('.journal-map summary').click();
      await expect(page.locator('.journal-map summary')).toContainText('1 из 90');
      await fit(page);
      for (const [day, goal] of [
        [30, 'Ровный ритм'],
        [60, 'Перенос'],
        [90, 'Слух'],
      ] as const) {
        await jump.selectOption(String(day));
        await expect(entry.locator('h4')).toContainText('День ' + day + ' ·');
        await expect(entry.getByLabel('Темп')).toHaveValue('');
        if (day === 30) await expect(entry.getByLabel('Цель цикла')).toHaveValue(goal);
        else await entry.getByLabel('Цель цикла').fill(goal);
        await entry.getByLabel('Оценка').selectOption('С подсказкой');
        await fit(page);
      }
      await expect(page.locator('.journal-map summary')).toContainText('4 из 90');
      await page.reload();
      await expect(jump).toHaveValue('90');
      await expect(entry.getByLabel('Цель цикла')).toHaveValue('Слух');
      await jump.selectOption('1');
      await expect(entry.getByLabel('Что повторить')).toHaveValue('Плавнее на второй доле');
      await expect(entry.getByLabel('Темп')).toHaveValue('84');
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        entry.getByRole('button', { name: 'Скачать мои записи' }).click(),
      ]);
      const contents = await readFile(await download.path(), 'utf8');
      for (const term of [
        'Цикл 1',
        'Ровный ритм',
        '84 уд/мин',
        '2026-12-27',
        '4 из 5 чисто',
        'Плавнее на второй доле',
        'День 30',
        'Перенос',
        'День 60',
        'Слух',
        'День 90',
      ])
        expect(contents).toContain(term);
      expect(contents).not.toContain('День 2 ·');
      await download.delete();
    });

    test('Двухтактовый диктант без подсматривания. Ритм, высота и наводящие подсказки', async ({ page }) => {
      const u = workById('p15')!.units;
      const i = u.findIndex((t) => t.sheets.some((s) => s.dictation === 16));
      const j = u[i].sheets.findIndex((s) => s.dictation === 16),
        s = u[i].sheets[j];
      const score = s.audio[0].events.flatMap(([ns, n]) =>
        Array.from({ length: n }, (_, k) => (ns.length ? (k ? '—' : note(ns[0])) : '○')),
      );
      await page.goto('/read/smena-akkorda/?chapter=' + (i + 1) + '&sheet=' + (j + 1));
      const body = page.locator(sheet),
        cells = body.locator('.ear-dictation select'),
        check = body.locator('[data-check-listening]'),
        result = body.locator('[data-listening-result]');
      await expect(cells).toHaveCount(16);
      await expect(check).toBeDisabled();
      await expect(body.locator('.ac-chart')).toHaveCount(0);
      await expect(body).not.toContainText(s.answer);
      await expect(body).not.toContainText(s.walkthrough);
      for (const [i, v] of score.entries()) await cells.nth(i).selectOption(i === 0 ? 'C3' : i === 1 ? '○' : v);
      await check.click();
      await expect(result).toContainText('ритм в клетках 2.');
      await expect(result).toContainText('высоту в клетках 1.');
      await expect(cells.nth(0)).toHaveAttribute('aria-invalid', 'true');
      await cells.nth(0).selectOption('●');
      await cells.nth(1).selectOption(score[1]);
      await check.click();
      await expect(result).toContainText('Назовите ноты в клетках 1.');
      await cells.nth(0).selectOption(score[0]);
      await check.click();
      await expect(result).toContainText('Все высоты совпали');
      await body.locator('[data-sheet-hint]').click();
      await expect(body).toContainText(s.hints![0].text);
      await expect(body).not.toContainText(s.hints![1].text);
      await fit(page);
      await body.locator('[data-sheet-check]').click();
      await expect(body.locator('[data-sheet-answer]')).toHaveText(s.answer);
      await expect(body.locator('.ac-chart')).toBeVisible();
      await expect(body).toContainText(s.walkthrough);
      await page.reload();
      await expect(cells.first()).toHaveValue(score[0]);
      await expect(body.locator('[data-sheet-answer]')).toHaveCount(0);
    });
  });
}
