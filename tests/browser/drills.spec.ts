import { expect, test, type Page } from '@playwright/test';
import { card, ticket } from '../../src/school/drills/questions';
import { drillKey } from '../../src/school/drills/progress';
import { reportKey } from '../../src/school/tool-report';

const lab = (page: Page) => page.locator('.dr-lab');
const button = (page: Page, name: string) => lab(page).getByRole('button', { name, exact: true });
const noOverflow = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
};
const journal = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '[]'), reportKey);

test('Ритм · такты без щелчка и оценка реальных клавиш на узком экране', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 792 });
  await page.goto('/school/drills/?mode=metro&bpm=200');
  const b = (name: string) => button(page, name);
  await b('6/8').click();
  await expect(b('На три')).toHaveAttribute('aria-pressed', 'true');
  await b('2 клик').click();
  await expect(b('2 тихо')).toHaveAttribute('aria-pressed', 'false');
  await b('Включить метроном').click();
  await expect(b('4/4')).toBeDisabled();
  await b('Остановить').click();
  await noOverflow(page);
  await b('Простукивание').click();
  await b('Начать попытку').click();
  const pad = lab(page).getByRole('button', { name: /^Удар/ });
  await expect(pad).toBeFocused();
  await expect(lab(page).locator('.dr-play .dm-tag')).toHaveText(/Такт [12]/i);
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await pad.click();
  await expect(lab(page).locator('.dr-play')).toContainText('Нажатий · 3');
  await expect(lab(page).locator('.dr-outcome')).toContainText('из 100', { timeout: 12000 });
  await expect(lab(page).locator('.dr-plot')).toHaveCount(4);
  expect(await journal(page)).toMatchObject([{ tool: 'rhythm', bpm: 200 }]);
  await noOverflow(page);
});

test('Слух · серия до конца, прослушивание и изменение мелодического диктанта', async ({ page }) => {
  await page.goto('/school/drills/?mode=intervals&level=1&bpm=200');
  const b = (name: string) => button(page, name);
  for (let n = 0; n < 5; n++) {
    await lab(page).locator('.dr-choices button').first().click();
    await expect(b('Проверить ответ')).toBeDisabled();
    await b('Слушать задание').click();
    await expect(b('Ещё раз')).toBeVisible();
    await b('Проверить ответ').click();
    await expect(lab(page).locator('.dr-feedback')).toContainText('полутонах');
    if (n < 4) await b('Следующий вопрос').click();
  }
  await expect(lab(page).locator('.dr-feedback')).toContainText('Серия завершена');
  expect(await journal(page)).toMatchObject([{ tool: 'ear', bpm: 200 }]);
  await b('Новая серия').click();
  await expect(lab(page).locator('.dr-steps li[data-grade="yes"]')).toHaveCount(0);
  await page.goto('/school/drills/?mode=melody&level=4&bpm=200');
  const keys = lab(page).locator('.dr-keys button');
  await expect(keys).toHaveCount(8);
  await keys.first().click();
  await keys.last().click();
  await b('Убрать последнюю').click();
  await expect(lab(page).locator('.dr-work')).toContainText('Записано 2 из 6');
  await b('Сначала').click();
  await expect(lab(page).locator('.dr-work')).toContainText('Записано 1 из 6');
  await b('Слушать мой ответ').click();
  await expect(b('Остановить')).toBeVisible();
  await noOverflow(page);
});

test('Ритмический диктант · точный повтор пропущенных шагов после перезагрузки', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 792 });
  const path = '/school/drills/?mode=review&bpm=200';
  await page.goto(path);
  const q = card({ kind: 'rhythm', level: 4, seed: 77 });
  await page.evaluate(({ key, prompt }) => localStorage.setItem(key, JSON.stringify({ misses: [prompt] })), {
    key: drillKey,
    prompt: ticket(q),
  });
  const b = (name: string) => button(page, name);
  for (const correct of [false, true]) {
    await page.goto(path);
    await expect(lab(page).locator('.dr-grid button')).toHaveCount(16);
    await b('Слушать задание').click();
    await expect(b('Ещё раз')).toBeVisible();
    for (const n of correct ? q.answer : q.answer.slice(1)) await b('Шаг ' + q.options[n].name).click();
    await b('Проверить ответ').click();
    await expect(lab(page).locator('.dr-feedback')).toContainText(correct ? 'Каждый щипок' : 'Пропущены шаги');
    await noOverflow(page);
  }
  expect(await journal(page)).toMatchObject([
    { tool: 'rhythm', score: 0 },
    { tool: 'rhythm', score: 100 },
  ]);
  await page.reload();
  await expect(lab(page).locator('.dr-work h2')).toHaveText('Ошибок для повтора пока нет');
});
