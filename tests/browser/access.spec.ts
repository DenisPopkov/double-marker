import { test, expect, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
async function view(page: Page) {
  const open = page.locator('.stand-entry [data-dm-view], header [data-dm-view]').first();
  await open.click();
  const dialog = page.locator('.dm-read-settings');
  await expect(dialog).toBeVisible();
  return dialog;
}
const seed = async (page: Page, palette: 'night' | 'paper' = 'night') =>
  page.addInitScript((palette) => {
    localStorage.setItem('dm.access.v1', JSON.stringify({ palette, size: 'extra', words: true, still: true }));
  }, palette);
async function fits(page: Page) {
  for (const width of [320, 390, 768, 1120, 1440]) {
    await page.setViewportSize({ width, height: 845 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThan(2);
  }
}
test('Вид · доступ с клавиатуры, сохранение между страницами и вкладками, сброс отдельно от ведущей руки', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await expect(page.locator('.dm-vision')).toBeVisible();
  await page.keyboard.press(page.context().browser()?.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(page.locator('a.skip')).toBeFocused();
  await page.keyboard.press(page.context().browser()?.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(page.locator('.dm-skip-view')).toBeFocused();
  await page.keyboard.press('Enter');
  const dialog = page.locator('.dm-read-settings');
  await dialog.getByLabel('Контраст', { exact: true }).selectOption('night');
  await dialog.getByLabel('Размер учебного текста').selectOption('extra');
  await dialog.locator('#dm-view-describe').check();
  await dialog.locator('#dm-view-still').check();
  await dialog.locator('#dm-view-left').check();
  await expect(page.locator('#home-title .ink-type').first()).toHaveCSS(
    '-webkit-text-fill-color',
    'rgb(255, 255, 255)',
  );
  const scan = await new AxeBuilder({ page })
    .include('.dm-read-settings')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(scan.violations.map((v) => [v.id, v.nodes[0].failureSummary])).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('.dm-skip-view')).toBeFocused();
  await page.goto('/read/ritm-i-taby/?chapter=2');
  const steps = page.locator('.ac-visual .dm-note-steps').first();
  await expect(steps.locator('li').first()).toBeVisible();
  await expect(steps.locator('li').first()).toHaveCSS('font-size', '26px');
  await expect(steps.locator('li').first()).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(page.locator('html')).toHaveAttribute('data-dm-still', 'true');
  const other = await context.newPage();
  await other.goto('/en/');
  const english = await view(other);
  await english.getByLabel('Contrast', { exact: true }).selectOption('paper');
  await expect(page.locator('html')).toHaveAttribute('data-dm-palette', 'paper');
  await expect(steps.locator('li').first()).toHaveCSS('color', 'rgb(0, 0, 0)');
  await english.getByRole('button', { name: 'Reset reading preferences' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-dm-hand', 'left');
  await expect(page.locator('html')).toHaveAttribute('data-dm-text', 'normal');
  await expect(steps.locator('li').first()).toBeHidden();
  await other.close();
});
test('Словесный разбор · листание, три скрытые строки и пауза в задании', async ({ page }) => {
  await seed(page);
  await page.goto('/read/ritm-i-taby/?chapter=2');
  const score = page.locator('.ac-visual .dm-note-steps').first();
  await expect(score.locator('ol')).toContainText('Длительность — половинная');
  await score.getByRole('button', { name: 'По одному шагу' }).click();
  await expect(score.getByRole('status')).toContainText('Шаг 1 из');
  await score.getByRole('button', { name: /Вперёд/ }).click();
  await expect(score.getByRole('status')).toContainText('Шаг 2 из');
  await page.locator('.ac-lab-open').click();
  const lab = page.locator('.bar-lab');
  const details = lab.locator('.dm-note-steps');
  await expect(details.locator('li').first()).toBeVisible();
  for (const [name, hidden, shown] of [
    ['Табы', /Струна [0-9]|лад [0-9]/, /Звучит/],
    ['Ноты', /Звучит|На стане/, /Струна 1/],
    ['Счёт', /Счёт|Акцент/, /Звучит/],
  ] as const) {
    await lab.getByRole('button', { name, exact: true }).click();
    await expect(details).toContainText(shown);
    await expect(details).not.toContainText(hidden);
  }
  await lab.getByRole('button', { name: 'Длительности' }).click();
  await expect(details).toHaveCount(0);
  await page.goto('/read/ritm-i-taby/?chapter=3');
  await expect(score.locator('ol')).toContainText('Пауза');
  await fits(page);
});
test('Слух и чтение с листа · без раскрытия скрытых подсказок', async ({ page }) => {
  await seed(page, 'paper');
  await page.goto('/lessons/practice-101/?ear=1');
  await expect(page.locator('.et-mask')).toBeVisible();
  await expect(page.locator('.et-event-text').first()).toBeHidden();
  await page.locator('[data-ear-reveal]').click();
  await expect(page.locator('.et-event-text').first()).toBeVisible();
  await expect(page.locator('.et-event-text').first()).toContainText('Счёт');
  await page.locator('[data-dm-score-words]').uncheck();
  await expect(page.locator('.et-event-text').first()).toBeHidden();
  await page.goto('/read/chtenie-s-lista/?chapter=1#sight');
  const sight = page.locator('#sight');
  const steps = sight.locator('.dm-note-steps');
  await expect(steps).toHaveCount(4);
  await expect(steps.first()).toContainText('Звучит');
  for (const item of await steps.all()) await expect(item).not.toContainText(/Струна |лад [0-9]/);
  await sight.getByRole('button', { name: 'Сверить с табулатурой' }).click();
  await expect(steps.first()).toContainText('Струна');
  await fits(page);
});
test('Диаграммы, ритм и редактор · увеличенный текст и контраст сохраняют элементы управления', async ({
  page,
}) => {
  await seed(page);
  for (const [href, selector, content] of [
    ['/lessons/rhythm-03/', '.chart .dm-note-steps', 'ми первой октавы'],
    ['/chords/am/', '.ch-build .dm-note-steps', 'Струну 6 пропустите'],
    ['/tools/rhythm/', '.mt-sheet .dm-note-steps', 'ля малой октавы'],
    ['/school/score/', '.sc-paper .dm-note-steps', 'Длительность'],
  ]) {
    await page.goto(href);
    await expect(page.locator(selector).first()).toContainText(content);
    await expect(page.locator(selector + ' p').first()).toBeVisible();
    await fits(page);
  }
});
test('Настройки работают в текущем документе даже при запрете записи в хранилище', async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'dm.access.v1') throw new DOMException('Denied', 'SecurityError');
      write.call(this, k, v);
    };
  });
  await page.goto('/en/');
  const dialog = await view(page);
  await dialog.locator('#dm-view-palette').selectOption('night');
  await expect(dialog.locator('[role=status]')).toContainText('Storage unavailable');
  await expect(page.locator('html')).toHaveAttribute('data-dm-palette', 'night');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-dm-palette', 'default');
});
