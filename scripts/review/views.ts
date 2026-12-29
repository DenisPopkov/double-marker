import { chromium, expect, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { reveal, ready } from '../../tests/browser/pages';
import { studyFor } from '../../server/workshops';
import { counted, shelfLine } from './titles';

import { views, worksheetShots } from './targets';
import { labels, highlights, sizes } from './labels';

export type Write = (path: string, bytes: Uint8Array) => void;
async function capture(page: Page, width: number, base: string, write: Write) {
  const issues: string[] = [];
  page.on('pageerror', (err) => issues.push(err.message.slice(0, 175)));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === base || url.protocol === 'data:' || url.protocol === 'blob:') return route.continue();
    issues.push('Внешний запрос ' + url.hostname);
    return route.abort();
  });
  page.setDefaultTimeout(18000);
  const prefix = 'after/' + width + '/';
  async function open(url: string, selector: string) {
    const response = await page.goto(url, { waitUntil: 'load' });
    if (!response?.ok()) throw Error(url + ' · ' + response?.status());
    await page.locator(selector).first().waitFor({ state: 'visible' });
    await reveal(page);
    await page.waitForFunction(() => [...document.querySelectorAll('img')].every((i) => i.complete));
  }
  async function shot(id: string, parts: Record<string, string> = {}) {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await ready(page);
    const dims = await page.evaluate(() => ({
      w: document.documentElement.scrollWidth,
      html: document.body.innerText,
    }));
    if (/₽|оплатить|добавить в корзину|сумма заказа|восстановить покупк/i.test(dims.html))
      throw Error('Устаревший текст · ' + id);
    if (dims.w > width + 1) throw Error('Вышли за ширину ' + width + ' · ' + id);
    if (
      /@example\.(test|invalid)|\b[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\b|[?&](?:token|code)=/i.test(
        dims.html,
      )
    )
      throw Error('Проверьте данные на снимке ' + id);
    // A complete catalog needs a full-page capture. A lesson needs only its
    // bounding rectangle, even when the document is tens of screens tall.
    if (id === '-' && Object.values(parts).every((selector) => selector !== 'viewport')) {
      for (const [key, selector] of Object.entries(parts)) {
        const item = page.locator(selector).first();
        await item.waitFor({ state: 'visible' });
        await ready(page);
        const clip = await item.evaluate((node) => {
          const { top, bottom, width, height } = node.getBoundingClientRect();
          const y = Math.max(0, Math.floor(top + scrollY) - 12);
          return width < 70 || height < 60
            ? null
            : {
                x: 0,
                y,
                height: Math.min(document.documentElement.scrollHeight, Math.ceil(bottom + scrollY) + 12) - y,
              };
        });
        if (!clip || clip.height < 60 || clip.height > 16383) throw Error('Границы кадра ' + key);
        const frame = await page.screenshot({
          fullPage: true,
          clip: { ...clip, width },
          animations: 'disabled',
          caret: 'hide',
          scale: 'css',
        });
        await add(key, sharp(frame));
      }
      return;
    }
    const buffer = await page.screenshot({
      fullPage: true,
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
    });
    const size = await sharp(buffer).metadata();
    if (size.width !== width || !size.height || (size.height > 16383 && id !== 'catalog' && id !== '-'))
      throw Error('Неверная геометрия ' + id);
    async function add(key: string, img: ReturnType<typeof sharp>) {
      if (!labels[key]) throw Error('Неизвестный экран ' + key);
      write(
        prefix + key + '.webp',
        await img.webp({ quality: 89, smartSubsample: true, effort: 3 }).toBuffer(),
      );
    }
    if (id === 'catalog') {
      // Keep entire rows together. WebP limits either dimension to 16,383 px.
      const rows = await page
        .locator('[data-entry-book]:visible')
        .evaluateAll((cards) =>
          Array.from(new Set(cards.map((c) => Math.floor(c.getBoundingClientRect().top)))).sort(
            (a, b) => a - b,
          ),
        );
      const cuts = [
        0,
        ...[1, 2].map((n) => {
          const target = (size.height! * n) / 3;
          return rows.reduce((best, y) => (Math.abs(target - y) < Math.abs(target - best) ? y : best));
        }),
        size.height,
      ];
      for (const [i, key] of [id, 'catalogMiddle', 'catalogEnd'].entries()) {
        const top = Math.max(0, cuts[i] - 8);
        const height = cuts[i + 1] - top;
        if (height <= 8 || height > 16383) throw Error('Проверьте границы каталога ' + key);
        await add(key, sharp(buffer).extract({ left: 0, top, width, height }));
      }
    } else if (id !== '-') await add(id, sharp(buffer));
    for (const [key, selector] of Object.entries(parts)) {
      if (selector === 'viewport') {
        await add(
          key,
          sharp(buffer).extract({
            left: 0,
            top: 0,
            width,
            height: Math.min(size.height, page.viewportSize()!.height),
          }),
        );
        continue;
      }
      const item = page.locator(selector).first();
      const box = await item.boundingBox();
      if (!box || box.width < 70 || box.height < 60) throw Error('Пустая секция ' + key + ' · ' + selector);
      const top = Math.max(0, Math.floor(box.y) - 12),
        height = Math.min(size.height, Math.ceil(box.y + box.height) + 12) - top;
      await add(key, sharp(buffer).extract({ left: 0, top, width, height }));
    }
  }
  await open(views.home, '[data-poster]');
  await shot('home', {
    first: 'viewport',
    choose: '#play-here',
    begin: '#begin',
    feature: '.feature',
    selection: '#library',
    gear: '#gear',
  });
  await open(views.catalog, '[data-filters]');
  await expect(page.locator('[data-entry-book]:visible')).toHaveCount(shelfLine().count);
  await shot('catalog', { filters: 'viewport' });
  await open(views.start, '[data-start=P01]');
  await shot('start', { p01: '[data-start=P01]', p02: '[data-start=P02]' });
  await open(views.reader, '.ac-lesson');
  await shot('reader');
  await open(views.bar, '.staff-bar');
  await shot('-', { bar: '.ac-lesson' });
  await open(views.duration, '.ac-duration');
  for (const [i, x] of ['1/4', '1/8', '1/8', 'пауза 1/2'].entries())
    await page
      .locator('.bar-lab')
      .getByLabel('Событие ' + (i + 1))
      .selectOption(x);
  await page.getByRole('button', { name: 'Проверить строку' }).click();
  await expect(page.locator('.bar-lab p[role=status]')).toContainText('Верно');
  await shot('-', { duration: '.ac-practice', video: '.ac-watch' });
  await open(views.subdivision, '.ac-division');
  await page.getByRole('button', { name: 'Четыре шестнадцатые' }).click();
  await expect(page.locator('.bar-lab [data-beam="2"]')).toHaveCount(3);
  await shot('-', { subdivision: '.ac-practice' });
  await open(views.practice, '.ac-lab');
  await shot('practice');
  await page.locator('[data-point="6-5"]').click();
  await expect(page.locator('.grid-reply')).toContainText('октаву ниже');
  await shot('-', { lower: '.ac-practice' });
  await page.locator('[data-point="4-7"]').click();
  await expect(page.locator('[data-point="4-7"]')).toHaveClass(/hit/);
  await shot('-', { correct: '.ac-practice' });
  await open(views.quiz, '.ac-quiz');
  await shot('-', { quiz: '.ac-practice' });
  await open('/search/', '#topic');
  await page.locator('#topic').fill('интервалы');
  await expect(page.locator('main a[href="/books/intervaly/"]').first()).toBeVisible();
  await shot('search');
  await open(views.tools, 'main h1');
  await shot('tools');
  await open(views.book, '[data-edition=p04] [data-pdf]');
  await shot('book', { bookHead: '.detail .hero' });
  await page.locator('[data-browse]:visible').first().click();
  await expect(page.locator('[data-side-sample]')).toBeVisible();
  await shot('-', { sample: '.detail .hero' });
  await page.locator('[data-save-title=p04]').first().click();
  await open(views.interval, '.ac-lesson');
  await shot('interval');
  await open(views.programs, '[data-plan-id]');
  await shot('programs');
  await open(views.course, '[data-toggle-stage]');
  await page.locator('[data-toggle-stage]').first().click();
  await expect(page.locator('[data-done]')).toHaveText('1');
  await shot('course');
  await open('/programs/all-set/', '[data-find] input');
  await page.locator('[data-find] input').fill('Энциклопедия оборудования');
  await expect(page.locator('[data-title-ref]:visible')).toHaveCount(1);
  await expect(page.locator('[data-title-ref=p48]')).toBeVisible();
  await shot('-', { programMap: '#program', programMaterials: '#materials' });
  await open(views.downloads, '#archive-title');
  await shot('downloads');
  await open(views.catalog, '[data-save-title=p24]');
  await page.locator('[data-save-title=p24]').first().click();
  await page.locator('[data-save-title=hands]').first().click();
  await open(views.saved, '[data-personal-list]');
  await expect(page.locator('[data-local-id]:visible')).toHaveCount(3);
  await shot('saved');
  await page.locator('[data-shelf-view=reading]').click();
  await expect(page.locator('[data-local-id=p04]')).toBeVisible();
  await shot('started');
  await open(views.chord, '.compare');
  await page.locator('.compare .ac-pills button').nth(1).click();
  await shot('chord', { lab: '.ac-practice' });
  await open(views.feedback, '.ac-quiz');
  await page.locator('.ac-quiz .ac-text').filter({ hasText: 'Показать ответ' }).click();
  await expect(page.locator('.ac-eval')).toBeVisible();
  await shot('-', { feedback: '.ac-practice' });
  await open(views.dictation, '.ear-sheet');
  await shot('-', { dictation: '.ac-lesson' });
  await open(views.pulse, '.ear-pulse');
  await shot('-', { pulse: '.ac-lesson' });
  await open(views.arrange, '.ac-compose');
  for (const name of ['Восьмые', 'Квинта', 'Добавить', 'Показать ответ'])
    await page.locator('.ac-compose').getByRole('button', { name, exact: true }).click();
  await expect(page.locator('.ac-compose .ac-eval')).toContainText('32 атаки');
  await shot('-', { arrange: '.ac-practice' });
  await open(views.duet, '.ac-compose');
  for (const name of ['C4', 'Проверить выбор'])
    await page.locator('.ac-compose').getByRole('button', { name, exact: true }).click();
  await expect(page.locator('.ac-compose .ac-eval.good')).toContainText('Верно!');
  await shot('-', { duet: '.ac-practice' });
  await open(views.atlas, '.ac-atlas');
  await page.locator('.ac-atlas>button').click();
  await page.locator('.ac-atlas input').fill('Ля минор');
  await expect(page.locator('.atlas-hits button')).toHaveCount(3);
  await shot('-', { atlas: '.ac-atlas' });
  await page.locator('.atlas-hits button').first().click();
  await expect(page.locator('.ac-sheet-body h3').first()).toContainText('Am');
  await shot('-', { atlasCard: '[data-sheets]' });
  await page.locator('.ac-order button').click();
  await page.getByRole('searchbox', { name: 'Найти в книге' }).fill('14-B06');
  await expect(page.locator('.ac-found button')).toContainText('Am');
  await shot('-', { locator: '.ac-contents' });
  await open(views.journal, '.ac-journal');
  const journal = page.locator('.ac-journal');
  await journal.getByLabel('Цель цикла').fill('Ровно сыграть четыре повтора');
  await journal.getByLabel('Темп').fill('66');
  await journal.getByLabel('Чистых повторов').fill('3');
  await journal.getByLabel('Всего попыток').fill('4');
  await journal.getByLabel('Оценка').selectOption('Самостоятельно');
  await journal.getByLabel('Что повторить').fill('На третьей доле не ускоряться');
  await page.locator('.journal-map summary').click();
  await shot('-', { journal: '[data-sheets]', calendar: '.journal-map' });
  await open(views.melody, '.ear-dictation');
  for (const [i, x] of ['C4', 'D4', 'E4', '—', '●', 'D4', 'C4', '—'].entries())
    await page.locator('.ear-dictation select').nth(i).selectOption(x);
  await page.locator('[data-check-listening]').click();
  await expect(page.locator('[data-listening-result]')).toBeVisible();
  await shot('-', { melody: '.ac-sheet-body' });
  for (const [key, url] of Object.entries(worksheetShots)) {
    await open(url, '[data-sheets]');
    await shot('-', { [key]: '[data-sheets]' });
  }
  await open(views.wbCard, 'article[data-edition=sound]');
  await expect(page.locator('.heading [data-workbook-pages]')).toHaveText('32');
  await shot('-', { wbCard: 'article .intro', wbPreview: '#preview' });
  await open(views.wbLevel, '.heading h1');
  await expect(page.locator('.heading [data-workbook-pages]')).toHaveText('129');
  await shot('-', { wbLevel: 'article .intro' });
  await open(views.wbIntro, '.reading .practice');
  await shot('-', { wbIntro: '.reading .practice' });
  await open(views.wbCase, '[data-fieldwork] .premise');
  const section = page.locator('[data-fieldwork]');
  const question = studyFor('sound-03');
  const answers = section.locator('fieldset label');
  await answers.nth((question.key + 1) % 3).click();
  await section.locator('[data-grade]').click();
  await expect(section.locator('.outcome')).toContainText('Пока не совпало');
  await shot('-', { wbCase: '[data-fieldwork] .material table', wbTask: '[data-trial]' });
  await answers.nth(question.key).click();
  await section.locator('[data-grade]').click();
  await expect(section.locator('.why')).toHaveText(question.why);
  await shot('-', { wbAnswer: '[data-trial]' });
  await open(views.wbGear, '[data-fieldwork] .premise');
  await shot('-', { wbGear: '[data-fieldwork] .project' });
  await open(views.intro15, '.i15');
  await shot('-', { intro15: '.i15' });
  await open(views.hands, '.dm-hands');
  await page.locator('.dm-hands summary').first().click();
  await page
    .locator('.dm-hands img')
    .first()
    .evaluate((img: HTMLImageElement) => img.decode());
  await shot('-', { hands: '.dm-hands' });
  await open(views.month, '.dm-day');
  await shot('-', { month: '.dm-day' });
  await open(views.plan, '.dm-focus');
  await shot('-', { plan: '.dm-desk-body' });
  await page.locator('#desk-jump a[href="#results"]').click();
  await expect(page.locator('.dm-map')).toBeVisible();
  await shot('-', { results: '.dm-map' });
  await open(views.doctor, '.dr-case');
  await shot('-', { doctor: '.dr-case' });
  await open(views.book24, '[data-edition=p24] [data-pdf]');
  await shot('-', { book24: '.detail .hero' });
  for (const n of ['47', '48'] as const) {
    await open(views[`book${n}`], '.ac-lesson');
    await shot('-', { ['book' + n]: '.ac-lesson' });
  }
  await open(views.rehearse, '.rp-cell');
  await shot('-', { rehearse: '.rp-panel' });
  await open(views.harmony, '.hy-timeline');
  await shot('-', { harmony: '.hy-timeline' });
  await open(views.drills, '.dr-work');
  await shot('-', { drills: '.dr-work' });
  await open(views.tuner, '.tn-desk');
  await shot('-', { tuner: '.tn-desk' });
  await open(views.strings, '.sl-body');
  await shot('-', { strings: '.sl-body' });
  await open(views.pedals, '.rig-board');
  await shot('-', { pedals: '.rig-board' });
  await open(views.sound, '.sonic-study');
  await shot('-', { sound: '.sonic-study', equipment: '#kit' });
  await open(views.band, '.bn-bars');
  await shot('-', { band: '.rp-panel' });
  await open(views.composer, '.st-line');
  await shot('-', { composer: '.st-composer', mix: '#st-mixer' });
  await open(views.coach, '.co-main');
  await page.getByRole('button', { name: 'Как держать медиатор?', exact: true }).click();
  await expect(page.locator('.co-result h2')).toHaveText('Медиатор');
  await shot('-', { coach: '.co-result' });
  await open(views.offline, '.of-choice select');
  await shot('-', { offline: '.of-content' });
  await open(views.resume, '.dm-sync');
  await shot('-', { resume: '.dm-sync' });
  for (const [key, , url, wait, section] of highlights) {
    await open(url, wait);
    if (key === 'kits') {
      await page.locator('.ck-choice input[name=topic]').fill('Моя первая гитара');
      await expect(page.locator('.ck-cell:visible')).toHaveCount(1);
    }
    await shot('-', { [key]: section });
  }
  if (issues.length) throw Error('Браузер · ' + issues.join(' | '));
}
export async function screenshots(base: string, write: Write) {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH ||
      [
        '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      ].find(existsSync),
  });
  try {
    for (const [width, height] of sizes) {
      const page = await browser.newPage({
        baseURL: base,
        locale: 'ru-RU',
        reducedMotion: 'reduce',
        viewport: { width, height },
        deviceScaleFactor: 1,
        isMobile: width === 390,
        hasTouch: width <= 768,
        serviceWorkers: 'block',
      });
      try {
        await capture(page, width, base, write);
        console.log(width + ' px · ' + counted(Object.keys(labels).length, 'экран', 'экрана', 'экранов'));
      } finally {
        await page.context().close();
      }
    }
  } finally {
    await browser.close();
  }
}
