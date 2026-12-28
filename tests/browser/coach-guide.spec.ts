import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const plain = (p: Page) => p.locator('.co-simple');
const scope = '/school/coach/?book=p01&chapter=2';
async function check(p: Page) {
  const scan = await new AxeBuilder({ page: p })
    .include('.co-page')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(scan.violations.map((x) => [x.id, x.nodes[0].target, x.nodes[0].failureSummary])).toEqual([]);
  const old = p.viewportSize();
  for (const width of [320, 390, 768, 1440]) {
    await p.setViewportSize({ width, height: 810 });
    await expect
      .poll(() => p.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThan(2);
  }
  if (old) await p.setViewportSize(old);
}
test('Разбор из читалки учитывает профиль и даёт перейти к странице и аудиокниге', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 854 });
  await page.addInitScript(() => localStorage.setItem('dm.school.profile.v1', JSON.stringify({ level: 3 })));
  await page.goto('/read/odna-nota/?chapter=2');
  await page.getByRole('link', { name: 'Объяснить проще ↗' }).click();
  await expect(page).toHaveURL(new RegExp('school/coach/[?]book=p01&chapter=2'));
  await expect(plain(page)).toContainText('Из разбора в книге');
  await expect(plain(page).locator('mark')).toHaveText('унисон');
  await button(page, 'С нуля').click();
  await expect(plain(page)).not.toContainText('Из разбора в книге');
  await button(page, 'С практикой').click();
  await expect(plain(page)).toContainText('Как это работает.');
  await button(page, 'Как в профиле').click();
  await expect(button(page, 'Углублённо')).toHaveAttribute('aria-pressed', 'true');
  await check(page);
  const record = page.getByRole('link', { name: 'Слушать главу ↗' });
  await expect(record).toHaveAttribute('href', '/read/odna-nota/?chapter=2&listen=1#audiobook');
  await page.locator('.co-reference .co-links a').first().click();
  await expect(page).toHaveURL(/view=print&paper=5/);
  await expect(page.locator('.dm-paper').first()).toBeVisible();
  await page.goto(scope);
  await record.click();
  await expect(page.locator('.ac-lesson[data-chapter="2"]')).toBeVisible();
  await expect(page.locator('#rd-listen-more')).toBeVisible();
});
test('Дополнительные задания без журнала в запросе, проверка и новая пара на слух', async ({ page }) => {
  const requests: unknown[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/school/coach')) requests.push(r.postDataJSON());
  });
  await page.goto(scope);
  await button(page, 'Ещё задания').click();
  const field = page.getByLabel('Пропущенные слова');
  await field.fill('проверка');
  await button(page, 'Проверить слово').click();
  await expect(page.locator('.co-drills')).toContainText('Формулировка');
  await button(page, 'Дать подсказку').click();
  await expect(page.locator('.co-drills')).toContainText('у·····');
  await check(page);
  await field.fill(' УНИСОН! ');
  await field.press('Enter');
  await expect(page.locator('.co-drills')).toContainText('Верно.');
  await button(page, 'Порядок слов').click();
  await button(page, 'Показать фразу').click();
  const words = page.locator('.co-activity .dm-options').first().locator('button');
  const line = await page.locator('.co-activity p[role=status] + p').innerText();
  let rest = line;
  while (rest) {
    const labels = await words.evaluateAll((x) =>
      x.map((b) => ((b as HTMLButtonElement).disabled ? '' : (b.textContent ?? ''))),
    );
    const i = labels.findIndex((label) => label.length > 0 && (rest === label || rest.startsWith(label + ' ')));
    expect(i).toBeGreaterThanOrEqual(0);
    await words.nth(i).click();
    rest = rest.slice(labels[i].length).trim();
  }
  await expect(page.locator('.co-activity')).toContainText('Верно');
  await button(page, 'На слух').click();
  await button(page, '▶ Слушать пару').click();
  const options = page.getByRole('group', { name: 'Ответ по звукам' });
  await expect(options.locator('button').first()).toBeEnabled();
  await options.locator('button').first().click();
  await expect(page.locator('.co-activity [role=status]')).toContainText('→');
  await button(page, 'Другая пара →').click();
  await expect(options.locator('button').first()).toBeDisabled();
  await button(page, 'Углублённо').click();
  await button(page, 'Показать ноты').click();
  const target = (await page.locator('.co-puzzle').innerText()).split(' → ')[1];
  await options.getByRole('button', { name: target, exact: true }).click();
  await expect(page.locator('.co-activity [role=status]')).toContainText('Верно');
  await check(page);
  expect(requests).toEqual([{ query: 'О чём эта глава?', context: { book: 'p01', chapter: 2 } }]);
});
test('Разбор трудности меняется по ответам и допускает возврат', async ({ page }) => {
  await page.goto('/school/coach/');
  await button(page, 'Почему дребезжит струна?').click();
  await button(page, 'Что не получается').click();
  const area = page.locator('.co-trouble');
  await expect(area.locator('select')).toHaveValue('buzz');
  const choices = area.locator('.dm-options button');
  const text = await area.locator('b').first().innerText();
  await choices.first().click();
  await button(page, '← Изменить ответ').click();
  await expect(area.locator('b').first()).toHaveText(text);
  for (let n = 0; n < 6 && (await choices.count()); n++) await choices.last().click();
  await expect(area).toContainText('Самопроверка.');
  await check(page);
  await area.locator('select').selectOption('recall');
  await button(page, 'Проверить по памяти →').click();
  await expect(page.getByLabel('Пропущенные слова')).toBeEditable();
});
