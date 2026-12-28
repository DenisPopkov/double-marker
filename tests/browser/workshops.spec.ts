import { test, expect } from '@playwright/test';
import { studyFor } from '../../server/workshops';

test('Второй и третий листы урока. Попытка без подсказки, повтор, разбор, возврат и печать', async ({
  page,
}) => {
  const id = 'sound-03';
  const f = studyFor(id);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/lessons/' + id + '/');
  const extra = page.locator('[data-fieldwork]');
  await expect(extra).toHaveCount(1);
  await expect(extra.locator('.premise')).toBeHidden();
  await page.locator('.work-link').click();
  await expect(extra.locator('.premise')).toHaveText(f.premise);
  await expect(extra.locator('.case p')).toHaveText(f.cases.map((x) => x[1]));
  await expect(extra.locator('.project li span')).toHaveText(f.actions);
  await expect(extra.locator('tbody tr')).toHaveCount(3);
  const answers = extra.locator('fieldset label');
  const check = extra.locator('[data-grade]');
  const explanation = extra.locator('[data-reveal-key]');
  const more = extra.locator('.follow');
  await expect(answers).toHaveCount(3);
  await expect(extra).not.toContainText(f.why);
  await check.click();
  await expect(extra.locator('.outcome')).toContainText('Сначала выберите');
  const wrong = (f.key + 1) % 3;
  await answers.nth(wrong).click();
  await check.click();
  await expect(answers.nth(wrong)).toHaveAttribute('data-result', 'miss');
  await expect(extra).not.toContainText(f.why);
  await expect(more).toBeHidden();
  await answers.nth(f.key).click();
  await check.click();
  await expect(extra.locator('.outcome')).toHaveText('Верно. Участок Б, 22 цикла за 0,10 с.');
  await expect(extra.locator('.why')).toHaveText(f.why);
  await expect(more.locator('p')).toHaveText(f.follow);
  await expect(page.locator('[data-mark]')).toHaveAttribute('aria-pressed', 'false');
  await check.click();
  await expect(extra.locator('input:checked')).toHaveCount(0);
  await expect(extra).not.toContainText(f.why);
  await explanation.click();
  await expect(extra.locator('.why')).toHaveText(f.why);
  await expect(extra.locator('.outcome')).toHaveText('Правильный ответ — «Участок Б, 22 цикла за 0,10 с».');
  await page.emulateMedia({ media: 'print' });
  await expect(extra).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await expect(extra.locator('.why')).toBeVisible();
  await page.reload();
  await expect(extra.locator('.premise')).toBeVisible();
  await expect(extra).not.toContainText(f.why);
  await extra.locator('summary').press('Enter');
  await expect(extra.locator('.material')).toBeHidden();
  await expect(page).not.toHaveURL(/#workshop/);
});

test('Новые страницы доступны с клавиатуры, узкие таблицы читаются, при ошибке сети выбор остаётся', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 767 });
  await page.goto('/lessons/processors-09/?via=pack-processors');
  const extra = page.locator('[data-fieldwork]');
  await extra.locator('summary').press('Space');
  await expect(extra.locator('.project')).toBeVisible();
  await page.route('**/api/lessons/*/fieldwork', (route) => route.abort(), { times: 1 });
  const key = studyFor('processors-09').key;
  const input = extra.getByRole('radio').nth(key);
  await input.focus();
  await input.press('Space');
  await expect(input).toBeChecked();
  await extra.locator('[data-grade]').press('Enter');
  await expect(extra.locator('.outcome')).toContainText('попробуйте ещё раз');
  await expect(input).toBeChecked();
  await extra.locator('[data-grade]').press('Enter');
  await expect(extra.locator('.outcome')).toContainText('Верно');
  for (const width of [320, 390, 540, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 820 });
    await page.evaluate(() => document.fonts.ready);
    // A three-column header is kept available to screen readers on narrow
    // screens, with a visible copy above each individual value.
    const compact = await extra.locator('thead').evaluate((el) => el.getBoundingClientRect().width <= 1);
    await expect(extra.locator('tbody span:visible')).toHaveCount(compact ? 9 : 0);
    const errors = await extra.evaluate((node) =>
      [
        node,
        ...node.querySelectorAll('table,tr,td,th,fieldset,label,legend,h2,h3,button,summary,.project,.result'),
      ]
        .filter(
          (el) =>
            (!el.closest('thead') || el.closest('thead')!.getBoundingClientRect().width > 1) &&
            el.getBoundingClientRect().width > 0 &&
            (el.scrollWidth > el.clientWidth + 2 || el.getBoundingClientRect().right > window.innerWidth + 1),
        )
        .map((el) => el.tagName + ' ' + el.textContent?.trim().slice(0, 44)),
    );
    expect(errors, String(width)).toEqual([]);
  }
});

test.describe('Без сценариев', () => {
  test.use({ javaScriptEnabled: false });
  test('Без JavaScript разбор и таблица открываются, вместо неработающей проверки есть путь к PDF', async ({
    page,
  }) => {
    await page.goto('/lessons/guitars-01/');
    const extra = page.locator('[data-fieldwork]');
    await extra.locator('summary').click();
    await expect(extra.locator('table')).toBeVisible();
    await expect(extra.locator('.action-row')).toBeHidden();
    await expect(extra.locator('noscript a[download]')).toHaveAttribute('href', '/api/editions/guitars/file');
  });
});
