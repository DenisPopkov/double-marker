import { chromium, expect, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { reveal, ready } from '../../tests/browser/pages';
import { studyFor } from '../../server/workshops';
import { counted, shelfLine } from './titles';

import { bookForProduct } from '../../src/data/catalog';
import { bookPath, readPath } from '../../src/data/presentation';
export const learning = {
  intro15: 'Первые 15 минут с гитарой',
  hands: 'Хват медиатора и постановка рук',
  month: 'План и упражнение первого дня',
  plan: 'Кабинет · что сыграть сегодня',
  results: 'Карта по шести направлениям',
  doctor: 'Диагностика · струна дребезжит',
  book24: 'Вторая серия · карточка P24',
  book47: 'Мастерская · разбор P47',
  book48: 'Путь сигнала · разбор P48',
  rehearse: 'Репетиция · движение по табулатуре',
  harmony: 'Гармония · последовательность аккордов',
  drills: 'Тренажёры ритма и слуха',
  tuner: 'Тюнер · подготовка к настройке',
  strings: 'Струна · модель колебаний',
  pedals: 'Эффекты · порядок включения',
  sound: 'Путь сигнала и курс по звуку',
  equipment: 'Комплект для репетиции',
  band: 'Авторский репертуар · размер 7/8',
  composer: 'Студия · авторская партия',
  mix: 'Студия · каналы и панорама',
  coach: 'Помощник · ответ с источником',
  offline: 'Личная полка на устройстве',
  programs: 'Программы занятий',
  course: 'Моя первая гитара · план и файлы',
  programMap: 'Годовой план «Полной академии»',
  programMaterials: 'Поиск материалов программы',
  downloads: 'Библиотека для скачивания',
  saved: 'Моя полка · сохранённые издания',
  started: 'Моя полка · начатые книги',
  resume: 'Перенос прогресса между устройствами',
};
export const sizes = [
  [1440, 900],
  [768, 1024],
  [390, 844],
] as const;
export const labels: Record<string, string> = {
  ...learning,
  home: 'Главная целиком',
  first: 'Главная на первом экране',
  begin: 'Две книги для первых занятий',
  feature: 'Разворот Fmaj7',
  selection: 'Подборка главной',
  gear: 'Оборудование',
  catalog: 'Каталог · начало',
  catalogEnd: 'Каталог · продолжение',
  filters: 'Начало каталога и фильтры',
  start: 'С чего начать',
  p01: 'P01 · Найти высоту',
  p02: 'P02 · Прочитать такт',
  reader: 'Читалка P01 · унисон',
  bar: 'Синхронная запись P02',
  duration: 'Такт с половинной паузой',
  subdivision: 'Деление первой доли на четыре',
  video: 'Видео и возврат к такту',
  practice: 'Практика на грифе',
  lower: 'Та же буква, другая октава',
  correct: 'Ещё одна A3',
  quiz: 'Задание с проверкой',
  book: 'Интервалы на грифе · вся книга',
  bookHead: 'Книга и действия читателя',
  sample: 'Просмотр разворота',
  interval: 'Чтение P04',
  chord: 'Сравнение F и Fmaj7',
  lab: 'Пять вариантов от фа',
  feedback: 'Разбор ответа',
  locator: 'Поиск по коду записи из книги',
  circle: 'P03 · Контурный квинтовый круг',
  route: 'P05 · Карта для самопроверки',
  triad: 'P06 · Три голоса Cm',
  major: 'P08 · Последняя тоника',
  progression: 'P10 · Граница фразы',
  capo: 'P11 · Выбор позиции каподастра',
  edit: 'P18 · Сокращение фразы',
  slide: 'P22 · Движение от ноты к ноте',
  atlas: 'P20 · Три формы ля минора',
  atlasCard: 'P20 · Карточка с аппликатурами',
  journal: 'P21 · Тренировка и дневник',
  calendar: 'P21 · Три цикла по 30 дней',
  melody: 'P15 · Проверка слуховой записи',
  piano: 'P16 · Две гармонизации',
  solo: 'P17 · Ансамбль и партия солиста',
  daily: 'P14 · Соло и аккомпанемент',
  mode: 'P13 · Опора и лад',
  moves: 'P09 · Стык двух позиций',
  dictation: 'Сетка диктанта до подсказки',
  pulse: 'Группировка на слух',
  arrange: 'Восемь тактов · меняем припев',
  duet: 'Два голоса в разных позициях',
  search: 'Поиск по названию',
  tools: 'Инструменты для занятий',
  wbCard: 'Т01 · Тетрадь и материалы',
  wbPreview: 'Т01 · Отдельный образец задания',
  wbIntro: 'Т03 · Как держать медиатор',
  wbCase: 'Т01 · Частота и число колебаний',
  wbTask: 'Т01 · Повторная попытка без решения',
  wbAnswer: 'Т01 · Проверка и объяснение ответа',
  wbGear: 'Т10 · Выбор точки съёма микрофоном',
  wbLevel: 'У01 · Те же уроки по уровню',
};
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
      // Split the 58-title shelf at every width. WebP is limited to 16,383 px.
      const half = Math.ceil(size.height / 2);
      const h = half + 90;
      await add(id, sharp(buffer).extract({ left: 0, top: 0, width, height: h }));
      await add('catalogEnd', sharp(buffer).extract({ left: 0, top: size.height - h, width, height: h }));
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
  await open('/', '[data-poster]');
  await shot('home', {
    first: 'viewport',
    begin: '#begin',
    feature: '.feature',
    selection: '#library',
    gear: '#gear',
  });
  await open('/books/', '[data-filters]');
  await expect(page.locator('[data-entry-book]:visible')).toHaveCount(shelfLine().count);
  await shot('catalog', { filters: 'viewport' });
  await open('/start/', '[data-start=P01]');
  await shot('start', { p01: '[data-start=P01]', p02: '[data-start=P02]' });
  await open('/read/odna-nota/?chapter=2', '.ac-lesson');
  await shot('reader');
  await open('/read/ritm-i-taby/?chapter=2', '.staff-bar');
  await shot('-', { bar: '.ac-lesson' });
  await open('/read/ritm-i-taby/?chapter=3&practice=1', '.ac-duration');
  for (const [i, x] of ['1/4', '1/8', '1/8', 'пауза 1/2'].entries())
    await page
      .locator('.bar-lab')
      .getByLabel('Событие ' + (i + 1))
      .selectOption(x);
  await page.getByRole('button', { name: 'Проверить строку' }).click();
  await expect(page.locator('.bar-lab p[role=status]')).toContainText('Верно');
  await shot('-', { duration: '.ac-practice', video: '.ac-watch' });
  await open('/read/ritm-i-taby/?chapter=4&practice=1', '.ac-division');
  await page.getByRole('button', { name: 'Четыре шестнадцатые' }).click();
  await expect(page.locator('.bar-lab [data-beam="2"]')).toHaveCount(3);
  await shot('-', { subdivision: '.ac-practice' });
  await open('/read/odna-nota/?chapter=3&practice=1', '.ac-lab');
  await shot('practice');
  await page.locator('[data-point="6-5"]').click();
  await expect(page.locator('.grid-reply')).toContainText('октаву ниже');
  await shot('-', { lower: '.ac-practice' });
  await page.locator('[data-point="4-7"]').click();
  await expect(page.locator('[data-point="4-7"]')).toHaveClass(/hit/);
  await shot('-', { correct: '.ac-practice' });
  await open('/read/ritm-i-taby/?chapter=2&task=1', '.ac-quiz');
  await shot('-', { quiz: '.ac-practice' });
  await open('/search/', '#topic');
  await page.locator('#topic').fill('интервалы');
  await expect(page.locator('main a[href="/books/intervaly/"]').first()).toBeVisible();
  await shot('search');
  await open('/tools/', 'main h1');
  await shot('tools');
  await open('/books/intervaly/', '[data-edition=p04] [data-pdf]');
  await shot('book', { bookHead: '.detail .hero' });
  await page.locator('[data-browse]:visible').first().click();
  await expect(page.locator('[data-side-sample]')).toBeVisible();
  await shot('-', { sample: '.detail .hero' });
  await page.locator('[data-save-title=p04]').first().click();
  await open('/read/intervaly/', '.ac-lesson');
  await shot('interval');
  await open('/programs/', '[data-plan-id]');
  await shot('programs');
  await open('/programs/first-set/', '[data-toggle-stage]');
  await page.locator('[data-toggle-stage]').first().click();
  await expect(page.locator('[data-done]')).toHaveText('1');
  await shot('course');
  await open('/programs/all-set/', '[data-find] input');
  await page.locator('[data-find] input').fill('Энциклопедия');
  await expect(page.locator('[data-title-ref]:visible')).toHaveCount(1);
  await expect(page.locator('[data-title-ref=p48]')).toBeVisible();
  await shot('-', { programMap: '#program', programMaterials: '#materials' });
  await open('/downloads/', '#archive-title');
  await shot('downloads');
  await open('/books/', '[data-save-title=p24]');
  await page.locator('[data-save-title=p24]').first().click();
  await page.locator('[data-save-title=hands]').first().click();
  await open('/library/#saved', '[data-personal-list]');
  await expect(page.locator('[data-local-id]:visible')).toHaveCount(3);
  await shot('saved');
  await page.locator('[data-shelf-view=reading]').click();
  await expect(page.locator('[data-local-id=p04]')).toBeVisible();
  await shot('started');
  await open('/read/septakkordy/?chapter=1&practice=1', '.compare');
  await page.locator('.compare .ac-pills button').nth(1).click();
  await shot('chord', { lab: '.ac-practice' });
  await open('/read/septakkordy/?chapter=1&task=1', '.ac-quiz');
  await page.locator('.ac-quiz .ac-text').filter({ hasText: 'Показать ответ' }).click();
  await expect(page.locator('.ac-eval')).toBeVisible();
  await shot('-', { feedback: '.ac-practice' });
  await open('/read/smena-akkorda/?chapter=1', '.ear-sheet');
  await shot('-', { dictation: '.ac-lesson' });
  await open('/read/ritm-bez-podskazki/?chapter=3', '.ear-pulse');
  await shot('-', { pulse: '.ac-lesson' });
  await open('/read/ot-riffa-k-pripevu/?chapter=4&practice=1', '.ac-compose');
  for (const name of ['Восьмые', 'Квинта', 'Добавить', 'Показать ответ'])
    await page.locator('.ac-compose').getByRole('button', { name, exact: true }).click();
  await expect(page.locator('.ac-compose .ac-eval')).toContainText('32 атаки');
  await shot('-', { arrange: '.ac-practice' });
  await open('/read/kantri-mezhdu-akkordami/?chapter=2&practice=1', '.ac-compose');
  for (const name of ['C4', 'Проверить выбор'])
    await page.locator('.ac-compose').getByRole('button', { name, exact: true }).click();
  await expect(page.locator('.ac-compose .ac-eval.good')).toContainText('Верно!');
  await shot('-', { duet: '.ac-practice' });
  await open('/read/atlas-akkordov/?chapter=1', '.ac-atlas');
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
  await open('/read/90-dney/?day=1', '.ac-journal');
  const journal = page.locator('.ac-journal');
  await journal.getByLabel('Цель цикла').fill('Ровно сыграть четыре повтора');
  await journal.getByLabel('Темп').fill('66');
  await journal.getByLabel('Чистых повторов').fill('3');
  await journal.getByLabel('Всего попыток').fill('4');
  await journal.getByLabel('Оценка').selectOption('Самостоятельно');
  await journal.getByLabel('Что повторить').fill('На третьей доле не ускоряться');
  await page.locator('.journal-map summary').click();
  await shot('-', { journal: '[data-sheets]', calendar: '.journal-map' });
  await open('/read/smena-akkorda/?chapter=1&sheet=2', '.ear-dictation');
  for (const [i, x] of ['C4', 'D4', 'E4', '—', '●', 'D4', 'C4', '—'].entries())
    await page.locator('.ear-dictation select').nth(i).selectOption(x);
  await page.locator('[data-check-listening]').click();
  await expect(page.locator('[data-listening-result]')).toBeVisible();
  await shot('-', { melody: '.ac-sheet-body' });
  for (const [key, slug, number, leaf] of [
    ['circle', 'kvintovyy-krug', 1, 1],
    ['route', 'karta-oktav', 10, 2],
    ['triad', 'trezvuchiya', 2, 2],
    ['major', 'mazhor-minor-i-stupeni', 3, 2],
    ['progression', 'ot-stupeni-k-progressii', 6, 1],
    ['capo', 'pod-golos-i-kapodastr', 3, 1],
    ['edit', 'iz-motiva-v-aranzhirovku', 10, 2],
    ['slide', 'znaki-v-tabah', 8, 1],
    ['piano', 'palitra-garmonii', 1, 1],
    ['solo', 'dzhazovaya-gitara', 3, 2],
    ['daily', 'pentatonika', 5, 2],
    ['mode', 'lady-i-tsentr', 1, 1],
    ['moves', 'pyat-form-caged', 2, 1],
  ] as const) {
    await open('/read/' + slug + '/?chapter=' + number + '&sheet=' + leaf, '[data-sheets]');
    await shot('-', { [key]: '[data-sheets]' });
  }
  await open('/packs/sound/', 'article[data-edition=sound]');
  await expect(page.locator('.heading [data-workbook-pages]')).toHaveText('32');
  await shot('-', { wbCard: 'article .intro', wbPreview: '#preview' });
  await open('/packs/level-0/', '.heading h1');
  await expect(page.locator('.heading [data-workbook-pages]')).toHaveText('129');
  await shot('-', { wbLevel: 'article .intro' });
  await open('/lessons/hands-05/', '.reading .practice');
  await shot('-', { wbIntro: '.reading .practice' });
  await open('/lessons/sound-03/#workshop', '[data-fieldwork] .premise');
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
  await open('/lessons/processors-09/#workshop', '[data-fieldwork] .premise');
  await shot('-', { wbGear: '[data-fieldwork] .project' });
  await open('/read/odna-nota/?chapter=1&intro=1', '.i15');
  await shot('-', { intro15: '.i15' });
  await open('/read/ritm-i-taby/?chapter=1', '.dm-hands');
  await page.locator('.dm-hands summary').first().click();
  await page
    .locator('.dm-hands img')
    .first()
    .evaluate((img: HTMLImageElement) => img.decode());
  await shot('-', { hands: '.dm-hands' });
  await open('/school/month/?day=1', '.dm-day');
  await shot('-', { month: '.dm-day' });
  await open('/school/', '.dm-focus');
  await shot('-', { plan: '.dm-desk-body' });
  await page.locator('#desk-jump a[href="#results"]').click();
  await expect(page.locator('.dm-map')).toBeVisible();
  await shot('-', { results: '.dm-map' });
  await open('/school/doctor/?issue=buzz', '.dr-case');
  await shot('-', { doctor: '.dr-case' });
  await open(bookPath(bookForProduct('p24')!), '[data-edition=p24] [data-pdf]');
  await shot('-', { book24: '.detail .hero' });
  for (const n of ['47', '48']) {
    await open(readPath(bookForProduct('p' + n)!) + '?chapter=1', '.ac-lesson');
    await shot('-', { ['book' + n]: '.ac-lesson' });
  }
  await open('/school/practice/?book=p24', '.rp-cell');
  await shot('-', { rehearse: '.rp-panel' });
  await open('/school/harmony/', '.hy-timeline');
  await shot('-', { harmony: '.hy-timeline' });
  await open('/school/drills/', '.dr-work');
  await shot('-', { drills: '.dr-work' });
  await open('/school/tuner/', '.tn-desk');
  await shot('-', { tuner: '.tn-desk' });
  await open('/school/strings/', '.sl-body');
  await shot('-', { strings: '.sl-body' });
  await open('/school/rig/', '.rig-board');
  await shot('-', { pedals: '.rig-board' });
  await open('/school/sound/', '.sonic-study');
  await shot('-', { sound: '.sonic-study', equipment: '#kit' });
  await open('/school/band/?piece=seven-windows', '.bn-bars');
  await shot('-', { band: '.rp-panel' });
  await open('/school/studio/', '.st-line');
  await shot('-', { composer: '.st-composer', mix: '#st-mixer' });
  await open('/school/coach/', '.co-main');
  await page.getByRole('button', { name: 'Как держать медиатор?', exact: true }).click();
  await expect(page.locator('.co-result h2')).toHaveText('Медиатор');
  await shot('-', { coach: '.co-result' });
  await open('/school/offline/', '.of-choice select');
  await shot('-', { offline: '.of-content' });
  await open('/school/#sync', '.dm-sync');
  await shot('-', { resume: '.dm-sync' });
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
