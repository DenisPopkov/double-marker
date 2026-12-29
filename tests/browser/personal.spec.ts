import { test, expect } from '@playwright/test';
import { bookById } from '../../src/data/catalog';
import { bookPath, readPath } from '../../src/data/presentation';
import { packs, packPath } from '../../src/data/packs';

const acoustic = bookById('P24');

test('Моя полка · выбор с клавиатуры, продолжение чтения и удаление без потери места', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/library/');
  const suggestion = page.locator('[data-shelf-start] [data-save-title=p24]');
  await suggestion.focus();
  await page.keyboard.press('Enter');
  const row = page.locator('[data-local-id=p24]');
  await expect(row).toBeVisible();
  await expect(row.locator('[data-save-title]')).toBeFocused();
  const card = row.locator('a[href="' + bookPath(acoustic) + '"]');
  await expect(card).toHaveCount(1);
  await expect(card).toHaveAccessibleName(new RegExp(acoustic.title));
  await expect(card.locator('[data-cover]')).toHaveAttribute('data-cover', 'P24');
  await expect(row.locator('a[download]')).toHaveAttribute('href', '/api/editions/p24/file');
  await page.reload();
  await expect(row).toBeVisible();
  await page.goto(readPath(acoustic) + '?chapter=3');
  await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '3');
  await page.goto('/library/#saved');
  await expect(row.locator('[data-location]')).toHaveText(/Глава 3 из/);
  await row.locator('[data-save-title]').focus();
  await page.keyboard.press('Space');
  await expect(row).toBeHidden();
  await expect(page.locator('[data-shelf-view=saved]')).toBeFocused();
  await page.locator('[data-shelf-view=reading]').click();
  await expect(row).toBeVisible();
  await row.locator('[data-continue]').click();
  await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '3');
  expect(await context.cookies()).toEqual([]);
});

test('Добавление и снятие закладки отражаются в каталоге и соседней вкладке', async ({ page, context }) => {
  await page.goto('/library/#saved');
  const tab = await context.newPage();
  await tab.goto('/books/');
  const toggle = tab.locator('[data-save-title=p24]');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-local-id=p24]')).toBeVisible();
  await tab.goto(bookPath(acoustic));
  const control = tab.locator('[data-save-title=p24]').first();
  await expect(control).toHaveAttribute('aria-pressed', 'true');
  await tab.goto('/packs/level-0/');
  await tab.locator('[data-save-title=level-0]').first().click();
  await expect(page.locator('[data-local-id]:visible')).toHaveCount(2);
  await expect(page.locator('[data-local-id]:visible').first()).toHaveAttribute('data-local-id', 'level-0');
  await page.locator('[data-local-id=level-0] [data-save-title]').click();
  await expect(tab.locator('[data-save-title=level-0]').first()).toHaveAttribute('aria-pressed', 'false');
  await tab.close();
});

test('Последняя позиция хранится отдельно для каждой тетради, даже когда урок входит в две', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const level = packs.find((p) => p.id === 'level-0')!;
  const topic = packs.find((p) => p.id === level.items[0].topic.id)!;
  const selected = topic.items[4];
  await page.goto(packPath(level));
  await page.locator('.actions [data-continue=level-0]').first().click();
  await expect(page).toHaveURL(level.items[0].href + '?via=level-0');
  await page.locator('[data-mark]').click();
  await expect(page.locator('[data-mark]')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/library/#reading');
  const items = page.locator('[data-local-id]:visible');
  await expect(items).toHaveCount(1);
  await expect(items.locator('[data-continue]')).toHaveAttribute('href', level.items[1].href + '?via=level-0');
  await page.goto(selected.href + '?via=pack-' + topic.id);
  await page.goto('/library/#reading');
  await expect(items).toHaveCount(2);
  await expect(items.first().locator('[data-continue]')).toHaveAttribute(
    'href',
    selected.href + '?via=pack-' + topic.id,
  );
  await items.last().locator('[data-continue]').click();
  await expect(page).toHaveURL(level.items[1].href + '?via=level-0');
});

test('Повреждённые записи пропускаются. При запрете хранилища доступны читатель и файлы', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem(
      'dm.shelf.v1',
      JSON.stringify(['p24', 'p24', false, 1, 'p49', 'p100', 'p101', 'https://invalid.example', 'level-8']),
    );
    localStorage.setItem('dm.edition.v1.p24', '{"chapter":9999}');
    localStorage.setItem('dm.recent.v1', 'unknown-10:https://invalid.example');
    localStorage.setItem('dm.workbooks.v1', '{"hands":"bad-link","level-3":4}');
  });
  await page.goto('/library/');
  const saved = page.locator('[data-local-id]:visible');
  await expect(saved).toHaveCount(3);
  expect(await saved.evaluateAll((rows) => rows.map((r) => r.getAttribute('data-local-id')).sort())).toEqual([
    'p100',
    'p24',
    'p49',
  ]);
  await expect(page.locator('[data-local-id=p24] [data-continue]')).toHaveAttribute('href', readPath(acoustic));
  await expect(page.locator('[data-shelf-view=reading] span')).toHaveText('0');
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Disabled', 'SecurityError');
      },
    }),
  );
  await page.goto(bookPath(acoustic));
  await page.locator('[data-save-title=p24]').first().click();
  await expect(page.locator('#dm-shelf-note')).toContainText('не сохранил');
  await expect(page.locator('[data-pdf]').first()).toHaveAttribute('href', '/api/editions/p24/file');
  await page.locator('[data-continue=p24]').first().click();
  await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '1');
});
