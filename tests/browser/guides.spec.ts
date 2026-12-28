import { test, expect } from '@playwright/test';
import { guides, guidePath } from '../../src/data/guides';
test('С главной открываются тренажёры и тест, у каждого разбора своя практика и самопроверка', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('.more a[href="/tools/"]').click();
  await expect(page.locator('main a[href="/diagnostic/"]')).toHaveCount(1);
  await expect(page.locator('main a[href^="/tools/"]')).toHaveCount(8);
  for (const guide of guides) {
    await page.goto(guidePath(guide));
    const question = page.locator('[data-check]');
    const buttons = question.locator('button');
    await buttons.nth((guide.challenge[2] + 1) % 3).click();
    await expect(question.locator('[role=status]')).toContainText('Попробуйте ещё раз');
    await buttons.nth(guide.challenge[2]).click();
    await expect(question.locator('[role=status]')).toContainText(guide.challenge[3]);
    await expect(page.locator('article aside a')).toHaveAttribute('href', guide.tool);
  }
});
test('Каподастр в двух языковых версиях, звучание открытой струны по нажатию', async ({ page }) => {
  for (const path of ['/guides/kak-rabotaet-kapodastr/', '/en/capo/']) {
    await page.goto(path);
    const box = page.locator('[data-capo]');
    await expect(box.locator('output')).toHaveText('A');
    await box.locator('[data-root]').selectOption('C');
    await box.locator('[data-fret]').selectOption('3');
    await box.locator('[data-spelling]').selectOption('flat');
    await box.locator('[data-kind]').selectOption('m7');
    await expect(box.locator('output')).toHaveText('E♭m7');
  }
  await page.goto('/en/');
  const tone = page.locator('[data-tone="45"]');
  await expect(tone).toHaveAttribute('aria-pressed', 'false');
  await tone.click();
  await expect(page.locator('.status')).toHaveText('Playing A2');
  await tone.click();
  await expect(tone).toHaveAttribute('aria-pressed', 'false');
});
