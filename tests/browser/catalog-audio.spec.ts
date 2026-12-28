import { expect, test } from '@playwright/test';
import { ready } from './pages';
import { bookshelf } from '../../src/data/shelf';

for (const saved of [false, true])
  test(
    'Каталог · название, звук и действия не перекрываются · ' +
      (saved ? 'сохранённые издания' : 'первый визит'),
    async ({ page }) => {
      if (saved)
        await page.addInitScript(
          (ids) => localStorage.setItem('dm.shelf.v1', JSON.stringify(ids)),
          bookshelf.map((b) => b.id),
        );
      await page.goto('/books/');
      const cards = page.locator('#shelf [data-entry-book]');
      await expect(cards).toHaveCount(bookshelf.length);
      await expect(cards.locator('[data-listen]')).toHaveCount(bookshelf.length);
      await expect(cards.locator('[data-continue]:visible')).toHaveCount(bookshelf.length);
      await expect(cards.locator('[data-save-title][aria-pressed="' + saved + '"]:visible')).toHaveCount(
        bookshelf.length,
      );
      for (const w of [320, 360, 375, 390, 430, 560, 561, 768, 776, 1024, 1280, 1440]) {
        await page.setViewportSize({ width: w, height: 850 });
        await ready(page);
        const issues = await cards.evaluateAll((nodes) =>
          nodes.flatMap((card) => {
            const rect = (selector: string) =>
              card.querySelector<HTMLElement>(selector)!.getBoundingClientRect();
            const book = rect('.book'),
              play = rect('[data-listen]'),
              foot = rect('.foot');
            const label = card.querySelector<HTMLElement>('[data-audio-caption]')!;
            const id = card.getAttribute('data-edition');
            return [
              ...(book.bottom > play.top + 1 ? [id + ' / заголовок'] : []),
              ...(play.bottom > foot.top + 1 ? [id + ' / кнопки'] : []),
              ...(play.height < 43 || label.scrollWidth > label.clientWidth + 1 ? [id + ' / размер'] : []),
              ...(card.scrollWidth > card.clientWidth + 2 ? [id + ' / ширина'] : []),
            ];
          }),
        );
        expect(issues, 'При ширине ' + w).toEqual([]);
      }
    },
  );

test('Каталог · предпрослушивание останавливается при фильтрации', async ({ page }) => {
  await page.goto('/books/');
  const sound = page.locator('[data-listen="p01"]');
  const wav = page.waitForResponse((r) => r.url().endsWith('/api/school/sample/p01.wav'));
  await sound.click();
  await expect(sound).toHaveText(/Остановить/);
  const response = await wav;
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toMatch(/^audio\//i);
  await page.locator('select[name=format]').selectOption('workbook');
  await expect(sound).toBeHidden();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.locator('select[name=format]').selectOption('book');
  await expect(sound).toHaveText(/Послушать пример/);
  await expect(sound.locator('[aria-hidden]')).toHaveCSS('display', 'grid');
});

test('Каталог · поиск по номеру, клавиатура и сброс неудачного поиска', async ({ page }) => {
  await page.goto('/books/');
  const input = page.getByRole('searchbox', { name: 'Поиск по изданиям' });
  const visible = page.locator('[data-entry-book]:visible');
  await input.fill('№ 48');
  await expect(visible).toHaveCount(1);
  await expect(visible).toHaveAttribute('data-edition', 'p48');
  await page.reload();
  await expect(input).toHaveValue('№ 48');
  await input.press('Enter');
  await expect(visible.locator('a.book')).toBeFocused();
  await input.fill('неттакогоиздания');
  await input.press('Enter');
  await expect(visible).toHaveCount(0);
  await expect(page.locator('[data-clear]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(visible).toHaveCount(bookshelf.length);
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
});
