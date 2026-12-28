import { expect, test, type Page } from '@playwright/test';
import { academyPaths } from '../../src/data/academy-paths';
import { academySets, setLink } from '../../src/data/academy-sets';
import { bookForProduct } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';

async function fit(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(extra).toBeLessThanOrEqual(2);
}

test('Программы · из общего списка открываются все тридцать маршрутов и их задания', async ({ page }) => {
  test.setTimeout(140_000);
  await page.goto('/programs/');
  const plans = page.locator('.pr-index');
  await expect(plans).toBeVisible();
  expect(academySets).toHaveLength(30);
  for (const set of academySets)
    await expect(page.locator('main a[href^="' + setLink(set.id) + '"]:visible').first()).toBeVisible();
  const fromZero = plans.getByRole('button', { name: 'С нуля', exact: true });
  await fromZero.click();
  const starters = academySets.filter((s) => s.level === 'С нуля' || s.level === 'Все уровни');
  await expect(plans.locator('[data-plan-id]:visible')).toHaveCount(starters.length);
  await expect(plans.locator('[data-plan-id]:visible h2')).toHaveText(starters.map((s) => s.title));
  await page.reload();
  await expect(fromZero).toHaveAttribute('aria-pressed', 'true');
  await plans.getByRole('button', { name: 'Все программы' }).click();
  await expect(plans.locator('[data-plan-id]:visible')).toHaveCount(30);
  let total = 0;
  for (const set of academySets) {
    await page.goto(setLink(set.id) + '#program');
    const program = page.locator('#program');
    const steps = program.locator('.pr-work');
    const stages = academyPaths[set.id].stages;
    await expect(steps, set.title).toHaveCount(stages.length);
    for (const [i, stage] of stages.entries()) {
      const row = steps.nth(i);
      if (!(await row.isVisible())) await program.locator('#pr-row-' + i).click();
      await expect(row).toBeVisible();
      await expect(row).toContainText(stage.task);
      await expect(row).toContainText(stage.pass);
      const href = readPath(bookForProduct(stage.id)!) + '?chapter=' + stage.chapter;
      await expect(row.getByRole('link', { name: /Открыть главу/ })).toHaveAttribute('href', href);
      await expect(row.getByRole('button', { name: /Этап пройден/ })).toBeEnabled();
      total++;
    }
  }
  expect(total).toBe(201);
});

test('Программы · поиск книг и тетрадей в годовом плане на телефоне', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/programs/all-set/');
  const files = page.locator('.pr-all-files');
  const search = files.locator('input[type=search]');
  const rows = files.locator('[data-title-ref]:visible');
  await expect(rows).toHaveCount(110);
  await expect(rows.locator('a[data-continue]')).toHaveCount(110);
  await expect(rows.locator('a[download]')).toHaveCount(110);
  await expect(rows.locator('[data-save-title]:visible')).toHaveCount(110);
  for (const [query, id] of [
    ['Энциклопедия оборудования', 'p48'],
    ['Энциклопедия гитариста', 'p100'],
    ['P10', 'p10'],
    ['Р100', 'p100'],
    ['№ 100', 'p100'],
    ['P24', 'p24'],
  ]) {
    await search.fill(query);
    await expect(rows).toHaveCount(1);
    const book = bookForProduct(id)!;
    await expect(rows).toContainText(book.title);
    await expect(rows.locator('a[data-continue]')).toHaveAttribute('href', readPath(book));
    await expect(rows.locator('a[download]')).toHaveAttribute('href', '/api/editions/' + id + '/file');
    await fit(page);
  }
  for (const code of ['Т01', 'T01']) {
    await search.fill(code);
    await expect(rows).toHaveCount(1);
    await expect(rows).toHaveAttribute('data-title-ref', 'sound');
  }
  await search.fill('несуществующаястраница');
  await expect(rows).toHaveCount(0);
  await search.fill('');
  await expect(rows).toHaveCount(110);
  await page.setViewportSize({ width: 1366, height: 850 });
  await fit(page);
});

test('Программы · отметка не теряется после перезагрузки, прогресс разных курсов хранится отдельно', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const open = (id: string) => page.goto(setLink(id) + '#program');
  const meter = page.locator('.pr-meter');
  const stage = page.locator('#program .pr-work:visible').first();
  await open('tone-set');
  await expect(meter).toContainText('Выполнено 0 из');
  await stage.getByRole('button', { name: /Этап пройден/ }).click();
  await expect(meter).toContainText('Выполнено 1 из');
  await page.reload();
  await expect(meter).toContainText('Выполнено 1 из');
  await expect(page.locator('.pr-done')).toHaveCount(1);
  await fit(page);
  await page.goto('/programs/');
  await expect(page.locator('[data-plan-id="tone-set"] [data-plan-text]')).toContainText('Продолжить · 1 из');
  await open('first-set');
  await expect(meter).toContainText('Выполнено 0 из');
  await open('tone-set');
  await expect(meter).toContainText('Выполнено 1 из');
  const undo = page.getByRole('button', { name: /Снять отметку/ });
  if (!(await undo.isVisible())) await page.locator('#pr-row-0').click();
  await undo.click();
  await expect(meter).toContainText('Выполнено 0 из');
  await page.reload();
  await expect(page.locator('.pr-done')).toHaveCount(0);
  await expect(meter).toContainText('Выполнено 0 из');
});

test('Программы · точный код, смена статуса и сброс пустого поиска', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 810 });
  await page.goto('/programs/?q=Р94');
  const input = page.locator('[data-plan-search]');
  const visible = page.locator('[data-plan-id]:visible');
  await expect(input).toHaveValue('Р94');
  await expect(visible).toHaveCount(academySets.filter((p) => p.parts.includes('p94')).length);
  await input.fill('P10');
  await expect(visible).toHaveCount(academySets.filter((p) => p.parts.includes('p10')).length);
  await expect(page.locator('[data-plan-id=concert-set]')).toBeHidden();
  await input.fill('P100');
  await expect(page.locator('[data-plan-id=concert-set]')).toBeVisible();
  await page.locator('[data-plan-status]').selectOption('done');
  await expect(visible).toHaveCount(0);
  await page.getByRole('button', { name: 'Сбросить фильтры' }).click();
  await expect(input).toHaveValue('');
  await expect(visible).toHaveCount(30);
  await fit(page);
});
