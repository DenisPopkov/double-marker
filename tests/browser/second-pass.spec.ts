import { test, expect, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

async function open(page: Page, path = 'ritm-sektsiya/?chapter=3&task=2') {
  await page.goto('/read/' + path);
  const quiz = page.locator('.ac-quiz');
  const answer = quiz.getByRole('button', { name: 'Показать ответ' });
  await expect(answer).toBeVisible();
  await expect(quiz.locator('.sp-trace,.sp-extra')).toHaveCount(0);
  await answer.click();
  await quiz.locator('.sp-trace summary').click();
  return quiz.locator('.sp-trace');
}
test('Аудиоразбор открывается после проверки и выключает повтор при закрытии', async ({ page }) => {
  const trace = await open(page);
  await expect(trace.locator('li')).toHaveCount(5);
  await expect(trace.locator('li').first()).toContainText('ля малой октавы');
  const extra = page.locator('.sp-extra');
  await extra.locator('summary').first().click();
  await extra.locator('details summary').click();
  await expect(extra).toContainText('вторая и четвёртая');
  await trace.getByLabel('Медленнее').check();
  await trace.getByLabel('С метрономом').check();
  await trace.getByLabel('По кругу').check();
  const button = trace.locator('button');
  await expect(button).toContainText('63 уд/мин');
  await button.focus();
  await button.press('Enter');
  await expect(trace.locator('li[data-now=true]')).toHaveCount(1);
  await expect.poll(() => trace.locator('li[data-now=true]').innerText()).toContain('ми первой');
  await trace.locator('summary').press('Space');
  await expect(page.locator('.ac-quiz .ac-sound')).toHaveAttribute('aria-pressed', 'false');
  await trace.locator('summary').click();
  await button.click();
  await expect(trace.locator('li[data-now=true]')).toHaveCount(1);
  await page.locator('.ac-quiz').getByRole('button', { name: 'Попробовать ещё' }).click();
  await expect(trace).toHaveCount(0);
  await expect(page.locator('.ac-quiz .ac-sound')).toHaveAttribute('aria-pressed', 'false');
});
test('Два голоса, глушение, подтяжка и отдельная задача к третьему листу', async ({ page }) => {
  const two = await open(page, 'ritm-bez-podskazki/?chapter=6&task=2');
  await expect(two.locator('.sp-part')).toHaveCount(2);
  await expect(await open(page, 'znaki-v-tabah/?chapter=2&task=1')).toContainText('Шумовой удар');
  await expect(await open(page, 'kinomuzyka/?chapter=12&task=2')).toContainText('подтяжка');
  await page.goto('/read/entsiklopediya-gitarista/?chapter=8&sheet=3');
  await expect(page.locator('.sp-extra')).toHaveCount(0);
  await page.locator('[data-sheet-check]').click();
  await page.locator('.sp-extra summary').first().click();
  await expect(page.locator('.sp-extra')).toContainText('семь шагов');
  await page.locator('[data-sheet-check]').click();
  await expect(page.locator('.sp-extra')).toHaveCount(0);
});
for (const palette of ['paper', 'night'])
  test('Крупный текст и шкала звука · ' + palette, async ({ page }) => {
    await page.addInitScript(
      (palette) =>
        localStorage.setItem(
          'dm.access.v1',
          JSON.stringify({ palette, size: 'extra', words: true, still: true }),
        ),
      palette,
    );
    const trace = await open(page);
    await page.locator('.sp-extra summary').first().click();
    await page.locator('.sp-extra details summary').click();
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 812 });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
        .toBeLessThan(2);
      await expect
        .poll(() =>
          trace
            .locator('.sp-strip>span>span')
            .first()
            .evaluate(
              (e) => getComputedStyle(e).backgroundColor !== getComputedStyle(e.parentElement!).backgroundColor,
            ),
        )
        .toBe(true);
    }
    const result = await new AxeBuilder({ page })
      .include('.sp-trace')
      .include('.sp-extra')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
