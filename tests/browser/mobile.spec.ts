import { allLessons } from '../../src/data/studies';
import { test, expect, type Page } from '@playwright/test';
import { ready } from './pages';

test.use({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('мобильное меню — касание, Esc, возврат назад и переход к схеме оборудования', async ({ page }) => {
  await page.goto('/');
  const open = button(page, 'Открыть меню');
  const menu = page.locator('#mobile-nav');
  await open.tap();
  await expect(menu).toBeVisible();
  for (const path of ['/lessons/', '/books/', '/programs/', '/gear/', '/library/'])
    await expect(menu.locator('a[href="' + path + '"]').first()).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Кабинет ученика' })).toHaveAttribute('href', '/school/');
  await button(page, 'Закрыть меню').tap();
  await expect(menu).toBeHidden();
  await expect(open).toHaveAttribute('aria-expanded', 'false');
  await open.tap();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page.locator('html')).not.toHaveClass(/menu-open/);
  await open.tap();
  await menu.getByRole('link', { name: 'Оборудование' }).tap();
  await expect(page).toHaveURL(/\/gear\/$/);
  await page.goBack();
  await expect(menu).toBeHidden();
  await expect(open).toHaveAttribute('aria-expanded', 'false');
  await page.locator('#gear a[href="/gear/"]').tap();
  await page.locator('#gear a[href="#chain"]').tap();
  await page.locator('[data-route="2"]').tap();
  await expect(page.locator('[data-diagram]:visible')).toHaveAttribute('id', 'setup-3');
  await page.locator('#setup-3 li a').last().tap();
  await expect(page.locator('[data-study]')).toHaveAttribute('data-study', 'processors-03');
});

test('выбор темы и уровня на телефоне, оглавление, самопроверка и отметка', async ({ page }) => {
  await page.goto('/lessons/');
  await expect(page.locator('[data-choice=amps]')).toBeHidden();
  const topic = page.locator('[data-topic-select]');
  const level = page.locator('[data-level-select]');
  await expect(topic).toBeVisible();
  await topic.selectOption('amps');
  await expect(page.locator('[data-count]')).toHaveText('10 уроков');
  await level.selectOption('0');
  await expect(page.locator('[data-count]')).toHaveText('3 урока');
  await page.reload();
  await expect(topic).toHaveValue('amps');
  await expect(level).toHaveValue('0');
  await page.locator('[data-entry=amps-02] a').tap();
  await expect(page.locator('[data-position]')).toHaveText('02 / 10');
  const toc = button(page, 'Все уроки темы');
  await expect(page.locator('#contents')).toBeHidden();
  await toc.tap();
  await expect(toc).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('[data-toc=amps-02]')).toHaveAttribute('aria-current', 'page');
  await page.locator('[data-toc=amps-03]').tap();
  await expect(page.locator('[data-study]')).toHaveAttribute('data-study', 'amps-03');
  await page.locator('.quiz summary').tap();
  await expect(page.locator('.quiz details p')).toBeVisible();
  await button(page, 'Отметить пройденным').tap();
  await expect(page.locator('[data-mark]')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/lessons/?topic=amps&status=done');
  await expect(page.locator('[data-entry]:visible')).toHaveAttribute('data-entry', 'amps-03');
  await page.locator('[data-reset]').tap();
  await expect(topic).toHaveValue('');
  await expect(page.locator('[data-count]')).toHaveText(allLessons.length + ' уроков');
});

test('Тетради на телефоне · смена раздела и сохранение на устройстве', async ({ page }) => {
  await page.goto('/packs/');
  await page.locator('[data-shelf=levels]').tap();
  await page.locator('[data-list=levels] a[href="/packs/level-3/"]:visible').first().tap();
  const save = page.locator('main [data-save-title=level-3]:visible').first();
  await save.tap();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await save.tap();
  await expect(save).toHaveAttribute('aria-pressed', 'false');
  await page.locator('main .back').tap();
  await page.locator('[data-shelf=topics]').tap();
  await page.locator('[data-list=topics] a[href="/packs/processors/"]:visible').first().tap();
  await page.locator('[data-play]').first().tap();
  await expect(page.locator('[data-origin]')).toHaveAttribute('href', '/packs/processors/');
});

test('одна страница, поворот экрана и выход из диалога без потери места', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }));
  await page.goto('/read/odna-nota/');
  await page.getByRole('link', { name: 'Листать PDF' }).tap();
  await expect(page.locator('.dm-reader[data-single=true]')).toBeVisible();
  await expect(page.locator('.dm-paper')).toHaveCount(1);
  await button(page, 'Вперёд по изданию').tap();
  await expect(page.locator('.dm-reader-index')).toContainText('02 / 24');
  await page.getByLabel('Перейти к странице').selectOption('4');
  await page.setViewportSize({ width: 852, height: 393 });
  await ready(page);
  await expect(page.locator('.dm-paper')).toHaveCount(1);
  await expect(page.locator('.dm-reader-index')).toContainText('05 / 24');
  await page.setViewportSize({ width: 393, height: 852 });
  await ready(page);
  const full = button(page, 'На весь экран');
  await full.scrollIntoViewIfNeeded();
  const start = await page.evaluate(() => scrollY);
  await full.tap();
  await expect(page.locator('.dm-reader-dialog[open]')).toBeVisible();
  await button(page, 'Увеличить').tap();
  await expect(page.locator('.dm-reader-zoom')).toContainText('125%');
  await page.keyboard.press('Escape');
  await expect(page.locator('.dm-reader-dialog')).toHaveCount(0);
  await expect(page.locator('.dm-reader-index')).toContainText('05 / 24');
  await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(start, 0);
  await button(page, '125% — сбросить масштаб').tap();
  await page.locator('.dm-reader-lesson').tap();
  await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '2');
});

test('закрытое хранилище не мешает прочитать урок и проверить себя', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Disabled', 'SecurityError');
      },
    }),
  );
  await page.goto('/learn/start/');
  await page.locator('.plan label').first().tap();
  await expect(page.locator('.plan .progress output')).toHaveText('Пройдено шагов — 1 из 5');
  await expect(page.locator('[data-save]')).toContainText('ограничил хранение');
  await page.locator('.plan .open-step').first().tap();
  await page.locator('.quiz summary').tap();
  await expect(page.locator('.quiz details p')).toBeVisible();
  await page.locator('[data-mark]').tap();
  await expect(page.locator('[data-finished]')).toBeVisible();
  await expect(page.locator('.checkline [role=status]')).toContainText('до перезагрузки');
  await page.reload();
  await expect(page.locator('[data-mark]')).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

test.describe(() => {
  test.use({ viewport: { width: 320, height: 640 } });
  test('узкий экран 320 px — книги, читалка и переключатели', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#shelf [data-entry-book]')).toHaveCount(4);
    await page.locator('#begin [data-start=P01] a.btn').tap();
    await page.getByRole('link', { name: 'Листать PDF' }).tap();
    await expect(page.locator('.dm-reader[data-single=true]')).toBeVisible();
    await button(page, 'Вперёд по изданию').tap();
    await expect(page.locator('.dm-reader-index')).toContainText('02 / 24');
    await page.locator('.dm-reader-lesson').tap();
    await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '1');
    await page.goto('/lessons/notes-04/');
    await expect(page.locator('[data-study]')).toHaveAttribute('data-study', 'notes-04');
    await button(page, 'Все уроки темы').tap();
    await expect(page.locator('[data-toc]')).toHaveCount(10);
    await page.locator('[data-toc=notes-10]').tap();
    await expect(page.locator('[data-position]')).toHaveText('10 / 10');
    await page.locator('[data-next-lesson]').tap();
    await expect(page).toHaveURL(/\/topics\/notes\/$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});

test('жесты чтения — свайп, вертикальная прокрутка, два пальца, перемещение при зуме', async ({ page }) => {
  await page.goto('/read/odna-nota/');
  await page.getByRole('link', { name: 'Листать PDF' }).tap();
  await expect(page.locator('.dm-reader[data-single=true]')).toBeVisible();
  const sheet = page.locator('.dm-leaf');
  const counter = page.locator('.dm-reader-index');
  async function drag(dx: number, dy: number, multi = false) {
    await sheet.evaluate(
      (node, { dx, dy, multi }) => {
        // WebKit and Chromium use different constructors for synthetic Touch objects.
        const tip = { identifier: 3, clientX: 245, clientY: 306 };
        const moved = { ...tip, clientX: tip.clientX + dx, clientY: tip.clientY + dy };
        const extra = { ...tip, identifier: 7, clientX: 141 };
        for (const type of ['touchstart', 'touchmove', 'touchend']) {
          const event = new Event(type, { bubbles: true, cancelable: true });
          const single = type === 'touchstart' ? tip : moved;
          const points = multi && type === 'touchmove' ? [single, extra] : [single];
          Object.defineProperties(event, {
            touches: { value: type === 'touchend' ? [] : points },
            changedTouches: { value: points },
          });
          if (!node.dispatchEvent(event)) throw Error('Reader prevented native scrolling');
        }
      },
      { dx, dy, multi },
    );
  }
  await drag(-120, 3);
  await expect(counter).toContainText('02 / 24');
  await drag(65, 120);
  await drag(3, 165);
  await drag(-90, 1, true);
  await drag(28, 0);
  await expect(counter).toContainText('02 / 24');
  await button(page, 'Увеличить').tap();
  await drag(-150, 0);
  await expect(counter).toContainText('02 / 24');
  await button(page, '125% — сбросить масштаб').tap();
  await drag(127, -2);
  await expect(counter).toContainText('01 / 24');
});
