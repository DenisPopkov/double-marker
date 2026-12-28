import { allLessons } from '../../src/data/studies';
import { test, expect, type Page } from '@playwright/test';
import { ready, reveal } from './pages';
import { paths } from '../../src/data/paths';
import { exercises } from '../../src/data/path-practice';
import { lessons, firstSteps } from '../../src/data/lessons';
import { topics } from '../../src/data/topics';
import { gearTopics, routes as setups } from '../../src/data/gear';
import { progressKey } from '../../src/lib/progress';

const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const hydrated = async (page: Page) => {
  await page.waitForSelector('astro-island:not([ssr]) .dm-reader[data-single]', { state: 'attached' });
};

test('Фильтр формата сохраняется при перезагрузке, из карточки можно перейти к полной книге', async ({
  page,
}) => {
  await page.goto('/books/');
  const card = page.locator('#shelf [data-entry-book]:visible');
  const format = page.locator('[data-filters] [name=format]');
  await expect(card).toHaveCount(110);
  await format.selectOption('workbook');
  await expect(page).toHaveURL(/format=workbook/);
  await expect(card).toHaveCount(10);
  await page.reload();
  await expect(card).toHaveCount(10);
  await format.selectOption('book');
  await expect(card).toHaveCount(100);
  await page.locator('#shelf [data-edition=p04] a.book').click();
  await expect(page.locator('h1')).toContainText('Интервалы на грифе');
  await page.locator('[data-browse]').first().click();
  await expect(page.locator('[data-proof=p04]')).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.locator('[data-sample-download]').click();
  expect((await downloading).suggestedFilename()).toMatch(/\.pdf$/i);
  await page.locator('main [data-continue=p04]:visible').first().click();
  await expect(page).toHaveURL(/\/read\/intervaly\//);
  await expect(page.locator('.ac-lesson')).toBeVisible();
  await page.goto('/books/karta-oktav/');
  await expect(
    page.locator('main a[download]:visible[href^="/api/editions"][href$="/file"]').first(),
  ).toBeVisible();
});

test('разворот, увеличение, полноэкранный просмотр, закладка и связанный урок', async ({ page }) => {
  await page.goto('/read/odna-nota/');
  await page.getByRole('link', { name: 'Листать PDF' }).click();
  await hydrated(page);
  await expect(page.locator('.dm-paper')).toHaveCount(2);
  await action(page, 'Вперёд по изданию').click();
  await expect(page.locator('.dm-reader-index')).toContainText('03–04');
  await action(page, 'Увеличить').click();
  await expect(page.locator('.dm-reader-zoom')).toHaveText(/125%/);
  const view = page.locator('.dm-reader-view');
  await view.focus();
  const start = await view.evaluate((el) => [el.scrollLeft, el.scrollTop]);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => view.evaluate((el) => el.scrollLeft)).toBeGreaterThan(start[0]);
  await expect.poll(() => view.evaluate((el) => el.scrollTop)).toBeGreaterThan(start[1]);
  await expect(page.locator('.dm-reader-index')).toContainText('03–04');
  await action(page, 'На весь экран').click();
  await expect(page.locator('.dm-reader')).toHaveAttribute('data-full', 'true');
  await expect(page.locator('.dm-reader-zoom')).toHaveText(/125%/);
  await action(page, 'Выйти из полноэкранного режима').click();
  await expect(page.locator('.dm-reader')).toHaveAttribute('data-full', 'false');
  await page.locator('.dm-reader-view').focus();
  await page.keyboard.press('0');
  await expect(page.locator('.dm-reader-zoom')).toContainText('100%');
  await page.locator('.dm-reader-lesson').click();
  await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '1');
  await page.goBack();
  await expect(page.locator('.dm-reader-index')).toContainText('03–04');
  await page.getByLabel('Перейти к странице').selectOption('3');
  await expect(page.locator('.dm-reader-lesson')).toHaveAttribute('href', '?chapter=1&sheet=1');
  await page.getByLabel('Перейти к странице').selectOption('21');
  await expect(page.locator('.dm-paper').last()).toHaveAttribute('alt', /Ответы 01–06/);
  await action(page, 'Вперёд по изданию').click();
  await expect(page.locator('.dm-reader-index')).toContainText('23–24 / 24');
  await expect(action(page, 'Вперёд по изданию')).toBeDisabled();
  await expect(page.locator('.dm-paper').last()).toHaveAttribute('alt', /Ответы 12–16/);
  await expect
    .poll(() =>
      page
        .locator('.dm-paper')
        .last()
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(1000);
  await page.locator('.dm-reader-lesson').click();
  await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '4');
  await expect(page.locator('[data-quiz]')).toHaveAttribute('data-quiz', '1');
});

test('бегущая строка, подборка книг, загрузка по видимости и режим без движения', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.ticker')).toHaveClass(/paused/);
  await action(page, 'Запустить бегущую строку').click();
  await expect(page.locator('.ticker')).not.toHaveClass(/paused/);
  await action(page, 'Остановить бегущую строку').click();
  await expect(page.locator('#shelf [data-entry-book]')).toHaveCount(4);
  const proof = page.locator('[data-proof=p12]');
  await expect(proof.locator('[data-sheet] img')).toHaveCount(2);
  await expect(proof.locator('[data-sheet] img').first()).toHaveAttribute('loading', 'lazy');
  await proof.locator('[data-enlarge]').click();
  await expect(proof.locator('dialog output')).toHaveText('2 / 2');
  await page.keyboard.press('ArrowLeft');
  await expect(proof.locator('dialog output')).toHaveText('1 / 2');
  await action(page, 'Увеличить страницу').click();
  await expect(proof.locator('.scroll')).toHaveClass(/large/);
  await page.keyboard.press('Escape');
  await expect(proof.locator('dialog')).toBeHidden();
  await reveal(page);
  await expect
    .poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length))
    .toBe(0);
});

test('анимация не блокирует управление, перелистывание завершается', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.locator('.ticker')).not.toHaveClass(/paused/);
  await action(page, 'Остановить бегущую строку').click();
  await expect(page.locator('.ticker-loop')).toHaveCSS('animation-play-state', 'paused');
  await page.goto('/read/odna-nota/');
  await page.getByRole('link', { name: 'Листать PDF' }).click();
  await hydrated(page);
  await action(page, 'Вперёд по изданию').click();
  await expect(page.locator('.dm-turn')).toHaveCount(1);
  await expect(page.locator('.dm-turn')).toHaveCount(0);
  await expect(page.locator('.dm-reader-index')).toContainText('03–04');
});

test.describe('Все уроки без регистрации', () => {
  test('библиотека — десять тем и сто разных полноценных страниц занятий', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/lessons/');
    await expect(page.locator('[data-count]')).toHaveText(allLessons.length + ' уроков');
    await expect(page.locator('[data-group][data-family=core]')).toHaveCount(10);
    await expect(page.locator('[data-entry]:visible')).toHaveCount(allLessons.length);
    const links = await page.locator('[data-group][data-family=core]').evaluateAll((groups) =>
      groups.map((group) => ({
        id: group.getAttribute('data-group'),
        topic: group.querySelector('h2 a')?.getAttribute('href'),
        items: [...group.querySelectorAll('[data-entry] a')].map((el) => el.getAttribute('href')),
      })),
    );
    expect(links.map((g) => g.id)).toEqual(topics.map((t) => t.id));
    const urls = links.flatMap((group) => group.items);
    expect(new Set(urls).size).toBe(100);
    for (const group of links) {
      expect(group.topic).toBe('/topics/' + group.id + '/');
      expect(group.items).toHaveLength(10);
      expect(group.items).toEqual(
        lessons.filter((l) => l.topic.id === group.id).map((l) => l.href + '?via=' + group.id),
      );
    }
    // Follow the actual catalogue links, in small batches to keep the local Astro server responsive.
    // Detached documents let us verify every manuscript without executing a hundred sets of scripts.
    for (let offset = 0; offset < urls.length; offset += 5) {
      const rows = await page.evaluate(
        async (batch) =>
          Promise.all(
            batch.map(async (href) => {
              const response = await fetch(href!);
              if (!response.ok) throw new Error(href + ' → ' + response.status);
              const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
              const text = (selector: string) => doc.querySelector(selector)?.textContent?.trim();
              const list = (selector: string) =>
                [...doc.querySelectorAll(selector)].map((node) => node.textContent?.trim());
              return {
                id: doc.querySelector('[data-study]')?.getAttribute('data-study'),
                title: text('main h1'),
                lead: text('.heading .lead'),
                body: list('.reading .text p'),
                steps: list('#practice li span'),
                mistake: text('.hint p'),
                question: text('.quiz h2'),
                answer: text('.quiz details p'),
                current: doc.querySelector('[data-toc][aria-current="page"]')?.getAttribute('data-toc'),
                chapters: doc.querySelectorAll('[data-toc]').length,
              };
            }),
          ),
        urls.slice(offset, offset + 5),
      );
      expect(rows).toEqual(
        lessons
          .slice(offset, offset + 5)
          .map(({ id, title, lead, body, steps, mistake, question, answer }) => ({
            id,
            title,
            lead,
            body,
            steps,
            mistake,
            question,
            answer,
            current: id,
            chapters: 10,
          })),
      );
    }
  });

  test('все темы — последовательность занятий, переходы к следующей теме и её тетради', async ({ page }) => {
    for (const [i, t] of topics.entries()) {
      await page.goto('/topics/' + t.id + '/');
      await expect(page.locator('main h1')).toHaveText(t.title);
      const expected = lessons.filter((l) => l.topic.id === t.id);
      await expect(page.locator('[data-entry] strong')).toHaveText(expected.map((l) => l.title));
      await expect(page.locator('[data-go]')).toHaveJSProperty(
        'href',
        new URL(expected[0].href + '?via=' + t.id, page.url()).href,
      );
      await expect(page.locator('.actions a[href^="/packs/"]')).toHaveAttribute('href', '/packs/' + t.id + '/');
      const next = topics[i + 1];
      await expect(page.locator('.tail .btn')).toHaveAttribute(
        'href',
        next ? '/topics/' + next.id + '/' : '/learn/',
      );
    }
  });

  test('тема, уровень, поиск по терминам и пустая выдача сохраняются в адресе', async ({ page }) => {
    await page.goto('/lessons/');
    const level = page.locator('[data-level-select]');
    const visible = page.locator('[data-entry]:visible');
    for (const n of [0, 1, 2, 3]) {
      await level.selectOption(String(n));
      await expect(visible.locator('strong')).toHaveText(
        allLessons.filter((l) => l.level === n).map((l) => l.title),
      );
    }
    await page.locator('[data-choice=cables]').click();
    await expect(visible).toHaveCount(1);
    await expect(visible).toHaveAttribute('data-entry', 'cables-10');
    await level.selectOption('2');
    const find = page.locator('#lesson-search');
    await find.fill('пикофарадах');
    await expect(visible).toHaveCount(1);
    await expect(visible).toHaveAttribute('data-entry', 'cables-09');
    await page.reload();
    await expect(find).toHaveValue('пикофарадах');
    await expect(level).toHaveValue('2');
    await expect(page.locator('[data-choice=cables]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-count]')).toHaveText('1 урок');
    await page.locator('[data-status]').selectOption('done');
    await expect(page.locator('.empty')).toBeVisible();
    await expect(visible).toHaveCount(0);
    await page.reload();
    await expect(page.locator('[data-status]')).toHaveValue('done');
    await page.locator('[data-clear]').click();
    await expect(find).toBeFocused();
    await expect(page).toHaveURL(/\/lessons\/$/);
    await expect(visible).toHaveCount(allLessons.length);
    await page.locator('[data-choice=pedals]').click();
    await expect(visible).toHaveCount(10);
    await page.locator('[data-reset]').click();
    await expect(visible).toHaveCount(allLessons.length);
  });

  test('ответ, продолжение темы, общая отметка в двух вкладках и отмена', async ({ page, context }) => {
    await page.goto('/topics/cables/');
    await page.locator('[data-go]').click();
    await expect(page).toHaveURL(/\/lessons\/cables-01\/\?via=cables$/);
    await expect(page.locator('[data-origin]')).toHaveAttribute('href', '/topics/cables/');
    await expect(page.locator('[data-position]')).toHaveText('01 / 10');
    await expect(page.locator('[data-prev-lesson]')).toHaveAttribute('href', '/topics/cables/');
    const answer = page.locator('.quiz details p');
    await expect(answer).toBeHidden();
    await page.locator('.quiz summary').click();
    await expect(answer).toBeVisible();
    await page.locator('.quiz summary').click();
    await expect(answer).toBeHidden();
    const mark = page.locator('[data-mark]');
    await mark.click();
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.locator('[data-finished]')).toBeVisible();
    await expect(page.locator('[data-toc=cables-01]')).toHaveClass(/seen/);
    const library = await context.newPage();
    await library.goto('/lessons/?status=done');
    await expect(library.locator('[data-entry]:visible')).toHaveAttribute('data-entry', 'cables-01');
    await expect(library.locator('[data-syllabus] output')).toHaveText('Пройдено 1 из ' + allLessons.length);
    await expect(library.locator('[data-resume]')).toHaveJSProperty(
      'href',
      new URL('/lessons/cables-02/?via=cables', library.url()).href,
    );
    await library.locator('[data-status]').selectOption('new');
    await expect(library.locator('[data-entry]:visible')).toHaveCount(allLessons.length - 1);
    await page.locator('[data-origin]').click();
    await expect(page.locator('[data-go]')).toContainText('Продолжить тему');
    await expect(page.locator('[data-syllabus] progress')).toHaveJSProperty('value', 1);
    await page.locator('[data-go]').click();
    await expect(page.locator('[data-study]')).toHaveAttribute('data-study', 'cables-02');
    await page.locator('[data-prev-lesson]').click();
    await expect(page.locator('[data-study]')).toHaveAttribute('data-study', 'cables-01');
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await mark.click();
    await expect(mark).toHaveAttribute('aria-pressed', 'false');
    await expect(library.locator('[data-syllabus] output')).toHaveText('Пройдено 0 из ' + allLessons.length);
    await expect(library.locator('[data-count]')).toHaveText(allLessons.length + ' уроков');
    await library.close();
    await page.locator('[data-toc=cables-10]').click();
    await expect(page.locator('[data-position]')).toHaveText('10 / 10');
    await page.locator('[data-next-lesson]').click();
    await expect(page).toHaveURL(/\/topics\/cables\/$/);
    await expect(page.locator('[data-go]')).toContainText('Начать тему');
  });

  test('завершение сотого урока, повтор темы и возврат в общий список', async ({ page }) => {
    await page.goto('/lessons/');
    // Seed the previous 99 marks in this isolated context. Complete the last one through the real UI.
    await page.evaluate(({ key, ids }) => localStorage.setItem(key, JSON.stringify(ids)), {
      key: progressKey,
      ids: lessons.slice(0, -1).map((l) => l.id),
    });
    await page.goto('/lessons/processors-10/?via=unknown');
    await expect(page.locator('[data-position]')).toHaveText('100 / 100');
    await page.locator('[data-mark]').click();
    await page.locator('[data-next-lesson]').click();
    await expect(page).toHaveURL(/\/lessons\/$/);
    await expect(page.locator('[data-syllabus] output')).toHaveText('Пройдено 100 из ' + allLessons.length);
    await expect(page.locator('[data-resume]')).toHaveAttribute('href', /practice-101/);
    await page.evaluate(({ key, ids }) => localStorage.setItem(key, JSON.stringify(ids)), {
      key: progressKey,
      ids: allLessons.map((l) => l.id),
    });
    await page.reload();
    await expect(page.locator('[data-syllabus] output')).toHaveText(
      'Пройдено ' + allLessons.length + ' из ' + allLessons.length,
    );
    await expect(page.locator('[data-context]')).toHaveText('Повторить урок');
    await page.locator('[data-status]').selectOption('new');
    await expect(page.locator('[data-count]')).toHaveText('0 уроков');
    await expect(page.locator('.empty')).toBeVisible();
    await page.goto('/topics/processors/');
    await expect(page.locator('[data-go]')).toContainText('Повторить тему');
    await page.locator('[data-go]').click();
    await expect(page.locator('[data-study]')).toHaveAttribute('data-study', 'processors-01');
    await expect(page.locator('[data-mark]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('сохранённый адрес первых занятий ведёт по пяти шагам с возвратом на главную', async ({ page }) => {
    await page.goto(firstSteps[0].href + '?via=start');
    for (const [i, lesson] of firstSteps.entries()) {
      await expect(page.locator('[data-study]')).toHaveAttribute('data-study', lesson.id);
      await expect(page.locator('[data-position]')).toHaveText('0' + (i + 1) + ' / 05');
      await expect(page.locator('[data-origin]')).toHaveAttribute('href', '/#begin');
      await page.locator('[data-next-lesson]').click();
    }
    await expect(page).toHaveURL(/\/#begin$/);
    await expect(page.locator('#begin')).toBeInViewport();
  });

  test('пять маршрутов — упражнения, открытие урока и шаги в порядке маршрута', async ({ page }) => {
    for (const path of paths) {
      await page.goto('/learn/' + path.slug + '/');
      const steps = page.locator('.plan input');
      await expect(steps).toHaveCount(path.steps.length);
      expect(
        await steps.evaluateAll((inputs) => inputs.map((el) => el.getAttribute('data-lesson-id'))),
      ).toEqual(path.steps.map((s) => s.lessonId));
      await page.locator('.ticket summary').click();
      await expect(page.locator('.ticket details p')).toHaveText(exercises[path.slug].answer);
      const begin = path.steps[0].lessonId;
      await page.locator('.plan .open-step').first().click();
      await expect(page.locator('[data-study]')).toHaveAttribute('data-study', begin);
      await page.locator('[data-mark]').click();
      await expect(page.locator('[data-mark]')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('[data-origin]')).toHaveAttribute('href', '/learn/' + path.slug + '/');
      await page.locator('[data-next-lesson]').click();
      await expect(page.locator('[data-study]')).toHaveAttribute('data-study', path.steps[1].lessonId);
      await expect(page.locator('[data-position]')).toHaveText('02 / 0' + path.steps.length);
    }
    await page.goto('/learn/');
    await expect(page.locator('.tracks small:not(:empty)')).toHaveCount(5);
  });

  test('общее занятие двух маршрутов засчитывается один раз, завершение и отмена синхронизируются', async ({
    page,
  }) => {
    await page.goto('/learn/noty/');
    const shared = page.locator('.plan li').filter({ has: page.locator('[data-lesson-id=notes-04]') });
    await shared.locator('label').click();
    await page.reload();
    await expect(shared.locator('input')).toBeChecked();
    await expect(page.locator('.plan output')).toHaveText('Пройдено шагов — 1 из 4');
    await page.goto('/learn/akkordy/');
    await expect(shared.locator('input')).toBeChecked();
    await expect(page.locator('.plan output')).toHaveText('Пройдено шагов — 1 из 6');
    await page.goto('/lessons/?status=done');
    await expect(page.locator('[data-count]')).toHaveText('1 урок');
    await page.locator('[data-entry=notes-04] a').click();
    await expect(page.locator('[data-mark]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-mark]').click();
    await page.goto('/learn/noty/');
    await expect(shared.locator('input')).not.toBeChecked();
    for (const label of await page.locator('.plan label').all()) await label.click();
    await expect(page.locator('.plan output')).toHaveText('Маршрут пройден — 4 из 4');
    await page.goto('/learn/');
    await expect(page.locator('[data-slug=noty] small')).toHaveText('Пройдено 4 из 4');
    await expect(page.locator('[data-slug=akkordy] small')).toHaveText('Пройдено 1 из 6');
    await page.goto('/lessons/?status=done');
    await expect(page.locator('[data-count]')).toHaveText('4 урока');
  });

  test('поиск по всем материалам — порции, формы слов, номер издания и переход с клавиатуры', async ({
    page,
  }) => {
    await page.goto('/search/');
    const find = page.getByRole('searchbox');
    const hits = page.locator('.hit:visible');
    await expect(hits).toHaveCount(16);
    await page.locator('[data-more]').click();
    await expect(hits).toHaveCount(32);
    await expect(hits.nth(16)).toBeFocused();
    await find.fill('совсемнесуществующаякнига');
    await expect(page.locator('.empty')).toBeVisible();
    await expect(hits).toHaveCount(0);
    await action(page, 'Очистить поиск').click();
    await expect(find).toBeFocused();
    await expect(page.locator('.empty')).toBeHidden();
    await expect(hits).toHaveCount(16);
    await find.fill('№ 04');
    await expect(hits).toHaveCount(1);
    await expect(hits).toHaveAttribute('href', '/books/intervaly/');
    await find.fill('трезвучия');
    await expect(hits.first()).toHaveAttribute('href', '/books/trezvuchiya/');
    await page.locator('.quick a').filter({ hasText: 'Кабели' }).click();
    await expect(page.locator('.hit[href="/topics/cables/"]')).toBeVisible();
    await expect(page.locator('.hit[href="/packs/cables/"]')).toBeVisible();
    await find.fill('гитарным кабелем');
    await expect(hits.first()).toHaveAttribute('href', '/topics/cables/');
    await expect(page.locator('.hit[href="/packs/cables/"]')).toBeVisible();
    await find.fill('Компрессор и сила щипка');
    await page.reload();
    await expect(find).toHaveValue('Компрессор и сила щипка');
    await find.press('Enter');
    await expect(hits.first()).toBeFocused();
    await expect(hits.first()).toHaveAttribute('href', '/lessons/pedals-04/');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-study]')).toHaveAttribute('data-study', 'pedals-04');
  });

  test('оборудование — четыре схемы, пять гидов и переходы к подходящим занятиям', async ({ page }) => {
    await page.goto('/gear/');
    await expect(page.locator('[data-route]')).toHaveCount(4);
    for (const [index, setup] of setups.entries()) {
      const tab = page.locator('[data-route="' + index + '"]');
      await tab.click();
      await expect(tab).toHaveAttribute('aria-current', 'true');
      await expect(page.locator('[data-diagram]:visible h3')).toHaveText(setup.label);
      const links = page.locator('[data-diagram]:visible li a');
      expect(await links.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))).toEqual(
        setup.steps.map((step) => '/lessons/' + step[3] + '/'),
      );
      await expect(page.locator('[data-diagram]:visible .hint')).toContainText(setup.hint);
    }
    await page.reload();
    await expect(page.locator('[data-diagram]:visible')).toHaveAttribute('id', 'setup-4');
    await expect(page.locator('#guide article')).toHaveCount(5);
    for (const id of gearTopics) {
      const guide = page.locator('#guide article#' + id);
      await expect(guide.locator('.btn')).toHaveAttribute('href', '/topics/' + id + '/');
      await expect(guide.locator('.text-cta')).toHaveAttribute('href', '/packs/' + id + '/');
      await expect(guide.locator('.related a')).toHaveCount(3);
    }
    await page.locator('#setup-4 li a').last().click();
    await expect(page.locator('[data-study]')).toHaveAttribute('data-study', 'processors-05');
  });

  test('возврат через библиотеку сохраняет пять первых шагов и порядок PDF-набора', async ({ page }) => {
    for (const via of ['start', 'route-start', 'level-0', 'pack-sound']) {
      await page.goto('/lessons/sound-01/?via=' + via);
      const mark = page.locator('[data-mark]');
      if ((await mark.getAttribute('aria-pressed')) === 'false') await mark.click();
      const expected = await page.locator('[data-next-lesson]').getAttribute('href');
      await page.goto('/lessons/');
      await expect(page.locator('[data-resume]')).toHaveJSProperty('href', new URL(expected!, page.url()).href);
      await page.locator('[data-resume]').click();
      await expect(page.locator('[data-position]')).toHaveText(/^02 \/ /);
      await page.goto('/lessons/');
      await expect(page.locator('[data-resume]')).toHaveJSProperty('href', new URL(expected!, page.url()).href);
    }
  });

  test('поиск в уроках ставит ответ новичку первым, очистка возвращает учебный порядок', async ({ page }) => {
    await page.goto('/lessons/');
    const field = page.locator('#lesson-search');
    const visible = page.locator('[data-entry]:visible');
    for (const [query, id] of [
      ['строение гитары', 'guitars-01'],
      ['как извлекается звук', 'sound-01'],
      ['как держать гитару', 'hands-02'],
      ['как держать медиатор', 'hands-05'],
      ['настройка гитары', 'notes-02'],
      ['Босс DS1', 'pedals-03'],
    ]) {
      await field.fill(query);
      await expect(visible.first()).toHaveAttribute('data-entry', id);
    }
    await field.fill('');
    await expect(visible.locator('strong')).toHaveText(allLessons.map((l) => l.title));
  });
});
