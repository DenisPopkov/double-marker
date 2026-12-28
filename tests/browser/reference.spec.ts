import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { referencePages } from '../../src/data/reference';

declare global {
  interface Window {
    referenceAudio: AudioBufferSourceNode[];
    referenceClock: number;
    referenceCopy?: string;
  }
}

test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (!['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) return route.abort();
    return route.continue();
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          window.referenceCopy = text;
        },
      },
    });
    window.referenceAudio = [];
    window.referenceClock = 0;
    class LocalAudio extends OfflineAudioContext {
      constructor() {
        super(1, 8 * 22050, 22050);
      }
      override get currentTime() {
        return window.referenceClock;
      }
      override async resume() {}
      async close() {}
      override createBufferSource() {
        const src = super.createBufferSource();
        window.referenceAudio.push(src);
        return src;
      }
    }
    Object.defineProperty(window, 'AudioContext', { value: LocalAudio });
  });
});
async function open(page: Page, href: string) {
  const response = await page.goto(href);
  expect(response?.ok(), href).toBe(true);
  await expect(page.locator('main astro-island[ssr]')).toHaveCount(0);
  await expect(page.locator('main h1')).toHaveCount(1);
}
async function copyPath(page: Page) {
  const box = page.locator('main .dm-copy').first();
  await box.locator('summary').click();
  const value = await box.locator('input').inputValue();
  await box.getByRole('button', { name: 'Копировать' }).click();
  expect(await page.evaluate(() => window.referenceCopy)).toBe(value);
  const u = new URL(value);
  expect(u.origin).toBe(new URL(page.url()).origin);
  expect(u.searchParams.has('token')).toBe(false);
  return u;
}

test('справочник доступен с телефона и клавиатуры, адреса и заголовки соответствуют содержимому', async ({
  page,
  browserName,
}) => {
  test.setTimeout(105000);
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error') failures.push(e.text().slice(0, 230));
  });
  for (const pageInfo of referencePages) {
    await page.setViewportSize({ width: 320, height: 812 });
    await open(page, pageInfo.href + '?token=fixture');
    const main = page.locator('main');
    await expect(page).toHaveTitle(new RegExp('^' + pageInfo.title));
    await expect(page.locator('head meta[name="description"]')).toHaveAttribute(
      'content',
      pageInfo.description,
    );
    const canonical = new URL((await page.locator('link[rel="canonical"]').getAttribute('href'))!);
    expect(canonical.pathname).toBe(pageInfo.href);
    expect(canonical.search).toBe('');
    if (pageInfo.href === '/theory/') {
      for (const item of referencePages.filter((item) => item !== pageInfo))
        await expect(main.locator('a[href="' + item.href + '"]').first()).toBeAttached();
    }
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 760, 1240]) {
      await page.setViewportSize({ width, height: 820 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        pageInfo.href + ' @' + width,
      ).toBeLessThanOrEqual(width);
    }
    if (browserName === 'chromium') {
      await page.setViewportSize({ width: 375, height: 820 });
      const axe = await new AxeBuilder({ page }).include('main').analyze();
      for (const issue of axe.violations)
        failures.push(
          [pageInfo.href, issue.id, issue.nodes[0].target.join(' '), issue.nodes[0].failureSummary].join(' '),
        );
    }
  }
  expect(failures).toEqual([]);
});

test('минор не превращается в мажор при наборе прописными, звук по нажатию и восстановление формы', async ({
  page,
}) => {
  await open(page, '/chords/am/?token=fixture');
  await expect(page.locator('h1 .rf-symbol')).toHaveText('Am');
  await expect(page.locator('h1 .rf-symbol')).toHaveCSS('text-transform', 'none');
  expect(await page.evaluate(() => window.referenceAudio.length)).toBe(0);
  await page.getByRole('button', { name: 'Баррэ V' }).click();
  await page.locator('.dm-hits button').nth(2).click();
  await expect(page.locator('.ch-playing')).toContainText('A3');
  await page.getByRole('button', { name: 'Одна струна' }).click();
  await expect.poll(() => page.evaluate(() => window.referenceAudio.length)).toBe(1);
  await page.getByRole('button', { name: 'Слушать Am', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.referenceAudio.length)).toBe(2);
  const link = await copyPath(page);
  expect(link.searchParams.get('form')).toBe('3');
  await open(page, link.href);
  await expect(page.locator('.ch-playing')).toContainText('4-я струна');
  await expect(page.locator('.ch-playing')).toContainText('A3');
  await expect(page.locator('.ch-frets')).toHaveText('5 7 7 5 5 5');
  expect(await page.evaluate(() => window.referenceAudio.length)).toBe(0);
});

test('переходы по ступеням и классический мелодический минор вниз', async ({ page }) => {
  await open(page, '/scales/a-minor/?kind=melodic&closed=1');
  const tones = page.locator('.dm-tab button>b');
  await expect(tones).toHaveText(['A', 'B', 'C', 'D', 'E', 'F♯', 'G♯', 'A']);
  await page.locator('.dm-tab button').nth(5).click();
  await expect(page.locator('.mt-big')).toHaveText('F♯3');
  await page.getByRole('button', { name: 'Вниз ↓' }).click();
  await expect(tones).toHaveText(['A', 'G', 'F', 'E', 'D', 'C', 'B', 'A']);
  await page.locator('.dt-options button').nth(4).click();
  await expect(page.locator('.dt-picked strong')).toHaveText('Em');
  await open(page, (await copyPath(page)).href);
  await expect(page.locator('.dt-picked strong')).toHaveText('Em');
  await expect(page.locator('.mt-big')).toHaveText('C3');
  await page.getByRole('link', { name: 'Весь гриф →' }).click();
  await expect(page.locator('.mt-note')).toContainText('C3');
});

test('карта нот различает унисоны и октавы и запоминает крайний лад', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page, '/notes/guitar-fretboard/?string=3&fret=2&match=exact');
  await expect(page.locator('.nm-points button')).toHaveCount(4);
  await expect(page.locator('.mt-result')).toContainText('220,00 Гц');
  await page.locator('.nm-points button').last().click();
  await expect(page.locator('.mt-result')).toContainText('6-я струна, 17-й лад');
  await page.locator('.mt-grid [tabindex="0"]').focus();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.getByRole('combobox', { name: 'Подписи' }).selectOption('ru');
  const link = await copyPath(page);
  await open(page, link.href);
  await expect(page.locator('.mt-result h2')).toHaveText('D6');
  await expect(page.locator('[data-string="1"][data-fret="22"]')).toHaveText('Ре');
});

test('собственная гамма, форма на грифе и такт передаются локальными ссылками без автозапуска', async ({
  page,
}) => {
  await open(page, '/tools/scales/?token=fixture');
  await page.getByRole('button', { name: /Собрать свою гамму/ }).click();
  await page.locator('.mt-custom button').nth(6).click();
  await page.locator('.mt-custom button').nth(2).click();
  await page.locator('button[data-string="4"][data-fret="7"]').click();
  const before = await page.locator('.mt-tones strong').allTextContents();
  const scale = await copyPath(page);
  expect(scale.searchParams.get('steps')).toBe('0.3.5.6.7.8.10');
  await open(page, scale.href);
  await expect(page.locator('.mt-tones strong')).toHaveText(before);
  await expect(page.locator('.mt-note')).toContainText('A3');
  await open(page, '/tools/chord-finder/?shape=x,12,14,12,13,12&position=11');
  const selected = await page.locator('.mt-result h2').textContent();
  const form = await copyPath(page);
  await open(page, form.href);
  await expect(page.locator('.mt-result h2')).toHaveText(selected!);
  await expect(page.getByRole('combobox', { name: 'Диапазон ладов' })).toHaveValue('11');
  await open(
    page,
    '/tools/rhythm/?meter=4/4&bar=quarter.rest-quarter.triplet.eighth.eighth&pick=2&loop=1&bpm=91&clicks=0',
  );
  const rhythm = await copyPath(page);
  await open(page, rhythm.href);
  await expect(page.locator('.mt-event')).toHaveCount(7);
  await expect(page.locator('.mt-result h2')).toHaveText('Нота триоли 1');
  await expect(page.getByRole('checkbox', { name: 'Повтор' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Метроном' })).not.toBeChecked();
  expect(await page.evaluate(() => window.referenceAudio.length)).toBe(0);
});

test('интервальная таблица отличает увеличенную кварту от уменьшённой квинты', async ({ page }) => {
  await open(page, '/theory/intervals/?row=7');
  await expect(page.locator('.mt-big')).toHaveText('C3 – F♯3');
  await page.locator('.chart-table button').nth(7).click();
  await expect(page.locator('.mt-big')).toHaveText('C3 – G♭3');
  await page.getByRole('link', { name: 'Посмотреть на грифе →' }).click();
  await expect(page.locator('.mt-interval-title')).toContainText('уменьшённая квинта');
  const link = await copyPath(page);
  await open(page, link.href);
  await expect(page.locator('.mt-pitches b')).toHaveText(['C3', 'G♭3']);
});

test('таблица длительностей связывает четверть с точкой, размер 6/8 и ритмический тренажёр', async ({
  page,
}) => {
  await open(page, '/theory/note-duration/?meter=6/8&bpm=60&value=dotted-quarter');
  await expect(page.locator('.mt-big')).toHaveText('1 с');
  await page.getByRole('combobox', { name: 'Длительность' }).selectOption('triplet');
  await expect(page.locator('.mt-big')).toHaveText('0,667 с');
  await expect(page.locator('.mt-result')).toContainText('Одна нота триоли · 0,222 с');
  await page.getByRole('link', { name: 'Разобрать такт →' }).click();
  await expect(page.locator('.mt-triplet')).toHaveCount(3);
  await expect(page.locator('.mt-event')).toHaveCount(9);
});

test('квинтовый круг — диезы, параллельный минор, энгармонические тональности', async ({ page }) => {
  await page.setViewportSize({ width: 352, height: 860 });
  await open(page, '/tools/circle-of-fifths/');
  await expect(page.locator('.dm-wheel button')).toHaveCount(24);
  await page.locator('.dm-wheel').getByRole('button', { name: /^D ·/ }).click();
  await expect(page.locator('.kw-signs')).toHaveText('F♯ C♯');
  await page.locator('.kw-info button.mt-link').click();
  await expect(page.locator('.kw-info h2')).toHaveText('Си минор');
  await expect(page.locator('.dt-picked strong')).toHaveText('Bm');
  await page.getByRole('combobox', { name: 'Пара тональностей' }).selectOption('F♯');
  await page.locator('.kw-switch button').click();
  await expect(page.locator('.kw-signs')).toHaveText('B♭ E♭ A♭ D♭ G♭ C♭');
  await expect(page.locator('.kw-info h2')).toHaveText('Ми♭ минор');
  await page.locator('.dt-options button').nth(5).click();
  await expect(page.locator('.dt-picked strong')).toHaveText('C♭');
  await expect(page.locator('.dt-picked a')).toContainText('Аппликатуры B');
  await open(page, (await copyPath(page)).href);
  await expect(page.locator('.dt-picked strong')).toHaveText('C♭');
});

test('калькулятор каподастра находит лад и форму и показывает меняющиеся ноты', async ({ page }) => {
  await open(page, '/tools/capo-calculator/?mode=fret&root=A&target=B&type=minor');
  await expect(page.locator('.cp-answer strong')).toHaveText(['Am', '2', 'Bm']);
  await expect(page.locator('.cp-row').last()).toContainText('B2');
  await page.getByRole('button', { name: 'Какую форму взять?' }).click();
  await page.getByRole('combobox', { name: 'Лад зажима' }).selectOption('4');
  await expect(page.locator('.cp-answer strong')).toHaveText(['Gm', '4', 'Bm']);
  await page.locator('.cp-work tbody button').nth(12).click();
  await expect(page.locator('.cp-answer strong')).toHaveText(['Bm', '12', 'Bm']);
  await open(page, (await copyPath(page)).href);
  await expect(page.locator('.cp-answer strong')).toHaveText(['Bm', '12', 'Bm']);
});

test('метроном не стартует сам, меняет пульс при проигрывании и останавливается при уходе', async ({
  page,
}) => {
  await open(page, '/tools/metronome/?bpm=60&meter=6/8&accents=10');
  await expect(page.locator('.mn-beats button')).toHaveCount(2);
  await expect(page.locator('.mn-beats i')).toHaveCount(6);
  expect(await page.evaluate(() => window.referenceAudio.length)).toBe(0);
  await page.locator('.mn-start').click();
  await expect.poll(() => page.evaluate(() => window.referenceAudio[0]?.buffer?.duration)).toBe(2);
  await page.evaluate(() => {
    window.referenceClock = 1.36;
  });
  await expect(page.locator('.mn-beats button[data-current]')).toHaveAttribute(
    'aria-label',
    'Акцент на доле 2',
  );
  await page.getByRole('button', { name: 'На один удар быстрее' }).click();
  await expect.poll(() => page.evaluate(() => window.referenceAudio.length)).toBe(2);
  await page.getByRole('button', { name: 'Оставить только пульс' }).click();
  await page.locator('.mn-beats button').nth(1).click();
  const path = await copyPath(page);
  expect(path.searchParams.get('volume')).toBe('0');
  expect(path.searchParams.get('accents')).toBe('11');
  expect(path.searchParams.get('bpm')).toBe('61');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect(page.locator('.mn-start')).toHaveAttribute('aria-pressed', 'false');
  await open(page, path.href);
  await expect(page.locator('.mn-start')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.mn-tempo strong')).toHaveText('61');
});

test.describe('Статическая версия для чтения', () => {
  test.use({ javaScriptEnabled: false });
  test('без JavaScript видны сами ответы и переходы к соседним материалам', async ({ page }) => {
    for (const [path, selector, count] of [
      ['/chords/am/', '.ch-summary tbody tr', 3],
      ['/chords/am7/', '.ch-summary tbody tr', 3],
      ['/chords/fmaj7/', '.ch-summary tbody tr', 3],
      ['/chords/cadd9/', '.ch-summary tbody tr', 3],
      ['/scales/a-minor/', '.dm-tab button>b', 8],
      ['/scales/c-major/', '.dt-options button strong', 7],
      ['/notes/guitar-fretboard/', '.nm-table tbody tr', 12],
      ['/theory/intervals/', '.chart-table tbody tr', 14],
      ['/theory/note-duration/', '.chart-table tbody tr', 14],
      ['/tools/circle-of-fifths/', '.dm-wheel button', 24],
      ['/tools/capo-calculator/', '.cp-work tbody tr', 13],
    ] as const) {
      expect((await page.goto(path))?.ok(), path).toBe(true);
      await expect(page.locator('main .rf-noscript')).toBeVisible();
      if (path.startsWith('/chords/')) await page.locator('.ch-summary summary').click();
      const rows = page.locator(selector);
      await expect(rows).toHaveCount(count);
      await expect(rows.first()).toBeVisible();
      await expect(page.locator('.rf-next nav a')).toHaveCount(3);
    }
  });
});
