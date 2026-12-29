import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const path = '/books/changes/';
test('Журнал · поиск по правке, раскрытие, фильтры и восстановление адреса', async ({ page }) => {
  await page.goto(path);
  const q = page.locator('.hj-filter input');
  await expect(q).toBeVisible();
  await expect(page.locator('.hj-entry')).toHaveCount(100);
  await expect(page.locator('.hj-details li')).toHaveCount(288);
  await expect(page.locator('.hj-more a')).toHaveCount(117);
  await q.fill('затакт');
  await expect(page.locator('#p07 .hj-match').first()).toBeVisible();
  await page.reload();
  await expect(q).toHaveValue('затакт');
  await q.fill('Р46');
  await expect(page.locator('.hj-entry:visible')).toHaveCount(1);
  await expect(page.locator('#p46 .hj-details')).toContainText('11-B02');
  await page.locator('[data-find] button').click();
  await page.locator('select[name=date]').selectOption('2026-12-29');
  await expect(page.locator('.hj-entry:visible')).toHaveCount(12);
  await page.locator('select[name=type]').selectOption('3');
  await expect(page.locator('.hj-empty')).toBeVisible();
  await page.locator('[data-find] button').click();
  await page.locator('select[name=type]').selectOption('left');
  await expect(page.locator('.hj-entry:visible')).toHaveCount(56);
  await page.locator('[data-unfold]').click();
  await expect(page.locator('.hj-entry[open]')).toHaveCount(56);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      .toBe(true);
  }
});
test('От главы к журналу и обратно с подсветкой нужной записи', async ({ page }) => {
  await page.goto('/read/ritm-i-taby/?chapter=3');
  await page.locator('.ac-files .book-revision').click();
  await expect(page).toHaveURL(/changes\/\?chapter=3#p02$/);
  const active = page.locator('#p02[open]');
  await expect(active.locator('[data-context]')).toHaveText(/Глава 3/);
  await expect(active.locator('.hj-match')).toHaveText(/половинной паузой/);
  await active.locator('.hj-match a').click();
  await expect(page).toHaveURL(/ritm-i-taby\/\?chapter=3$/);
  await page.goto('/books/ritm-i-taby/');
  await page.locator('.book-revision').click();
  await expect(active).toBeVisible();
  await expect(active.locator('[data-context]')).toBeHidden();
  await page.setViewportSize({ width: 390, height: 860 });
  await page.goto(path + '#p100');
  await expect(page.locator('#p100 .hj-more')).toBeVisible();
  await page.locator('#p100 .hj-more summary').click();
  const issues = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(issues.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])).toEqual([]);
});
test('Без JavaScript видны все книжные заметки и прямые ссылки', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  try {
    await page.goto(path);
    await expect(page.locator('.hj-entry')).toHaveCount(100);
    await page.locator('#p91>summary').click();
    await expect(page.locator('#p91 .hj-details a').first()).toHaveAttribute(
      'href',
      /orkestrovka\/\?chapter=1/,
    );
  } finally {
    await page.close();
  }
});
