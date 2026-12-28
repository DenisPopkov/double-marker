import { test, expect, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const goto = (page: Page) => page.goto('/read/intervaly/?chapter=1');
const button = (page: Page | Locator, name: string) => page.getByRole('button', { name, exact: true });
async function select(box: Locator, from: number, to: number) {
  await box.scrollIntoViewIfNeeded();
  return box.evaluate(
    (el, [a, b]) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let n = 0;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const count = node.textContent?.length || 0;
        if (n <= a && a < n + count) range.setStart(node, a - n);
        if (n < b && b <= n + count) {
          range.setEnd(node, b - n);
          break;
        }
        n += count;
      }
      const s = window.getSelection()!;
      s.removeAllRanges();
      s.addRange(range);
      return range.toString();
    },
    [from, to],
  );
}
test('Тема, шрифт, интервал и весь экран с выходом', async ({ page }) => {
  await goto(page);
  const panel = page.locator('.rd-controls');
  const text = page.locator('.ac-intro');
  await text.waitFor();
  const start = await text.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  await button(panel, 'Вид текста').click();
  await button(panel, 'Тёмная').click();
  await panel.getByRole('slider', { name: 'Размер шрифта' }).press('End');
  await panel.getByRole('slider', { name: 'Интервал строк' }).press('End');
  await expect(page.locator('article.reading')).toHaveAttribute('data-page-theme', 'dark');
  await expect
    .poll(() => text.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)))
    .toBeGreaterThan(start * 1.68);
  await expect
    .poll(() =>
      text.evaluate(
        (el) => parseFloat(getComputedStyle(el).lineHeight) / parseFloat(getComputedStyle(el).fontSize),
      ),
    )
    .toBeCloseTo(2.25);
  await button(panel, 'Готово').click();
  await button(panel, 'На весь экран').click();
  await expect(page.locator('.mast')).toBeHidden();
  await button(panel, 'Выйти из режима чтения').click();
  await expect(page.locator('.mast')).toBeVisible();
  await page.goto('/read/ritm-i-taby/');
  await expect(page.locator('article.reading')).toHaveAttribute('data-page-theme', 'dark');
  await button(panel, 'Вид текста').click();
  await button(panel, 'Светлая').click();
  await expect(page.locator('article.reading')).toHaveAttribute('data-page-theme', 'light');
  await button(panel, 'По умолчанию').click();
  await expect(page.locator('article.reading')).toHaveAttribute('data-page-theme', 'paper');
});
test('Частичная перекраска, стирание и отмена без потери текста', async ({ page }) => {
  await goto(page);
  const intro = page.locator('.ac-intro');
  const box = intro.locator('.dm-bodytext');
  const full = await box.textContent();
  await select(box, 1, 30);
  await button(intro, 'Зелёный').click();
  await expect(box.locator('mark[data-ink=green]')).toHaveText(full!.slice(1, 30));
  await select(box, 4, 11);
  await button(intro, 'Розовый').click();
  await expect(box.locator('mark')).toHaveCount(3);
  await select(box, 6, 11);
  await button(intro, 'Стереть на отрезке').click();
  await expect(box.locator('mark[data-ink=rose]')).toHaveText(full!.slice(4, 6));
  await button(intro, 'Отменить правку маркера').click();
  await expect(box.locator('mark[data-ink=rose]')).toHaveText(full!.slice(4, 11));
  await page.reload();
  await expect(box.locator('mark')).toHaveCount(3);
  await expect(box).toHaveText(full!);
  await button(intro, 'Снять выделение в абзаце').click();
  await expect(box.locator('mark')).toHaveCount(0);
  await button(intro, 'Отменить правку маркера').click();
  await expect(box.locator('mark')).toHaveCount(3);
});
test('Конспект · старые заметки, практические листы, точная ссылка, TXT и два издания', async ({ page }) => {
  await goto(page);
  await page.evaluate(() => {
    localStorage.setItem(
      'dm.note.v1.p01.2',
      JSON.stringify({ body: 'Смена позиции', highlights: { intro: [[0, 12]] }, updated: '2026-12-01' }),
    );
  });
  const box = page.locator('[data-passage=s1-intro]');
  const quote = await select(box, 0, 21);
  await page.locator('.rd-paint [data-ink=blue]').click();
  await page.locator('#my-note summary').click();
  await page.locator('#my-note textarea').fill('Сначала на слух');
  await page.locator('.rd-bar').getByRole('link', { name: 'Все заметки ↗' }).click();
  const notes = page.locator('.rd-saved');
  await expect(notes.locator('article.rd-entry')).toHaveCount(2);
  await expect(notes.locator('[data-ink=blue]')).toHaveText(quote);
  await expect(notes.locator('[data-ink=yellow]')).toHaveCount(1);
  await notes.getByLabel('Тип или цвет').selectOption('blue');
  await expect(notes.locator('article.rd-entry')).toHaveCount(1);
  await button(notes, 'Изменить заметку').click();
  await notes.locator('textarea').fill('Две терции · медленно');
  await button(notes, 'Сохранить').click();
  await notes.getByRole('searchbox').fill('медленно ' + quote.trim().split(' ')[0]);
  await expect(notes.locator('[data-ink=blue]')).toHaveText(quote);
  const done = page.waitForEvent('download');
  await button(notes, 'Скачать конспект · TXT').click();
  const text = await readFile(await (await done).path(), 'utf8');
  expect(text).toContain('Две терции · медленно');
  expect(text).toContain(quote);
  expect(text).toContain('&sheet=1#ink-s1-intro-0');
  expect(text).not.toContain('Смена позиции');
  await notes.locator('blockquote a').click();
  await expect(page.locator('#ink-s1-intro-0')).toBeInViewport();
  await expect(page.locator('#ink-s1-intro-0')).toBeFocused();
  await expect(page.locator('#my-note textarea')).toHaveValue('Две терции · медленно');
});
