import { expect, test } from '@playwright/test';

test('P01 · прямой вход со «Старта», левша, настройка и переход к первой главе', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/start/');
  await expect(page.locator('.first-month a')).toHaveAttribute('href', '/school/month/');
  await page.getByRole('link', { name: 'Начать с нуля', exact: true }).click();
  const intro = page.locator('[data-intro]');
  const advance = intro.locator('.i15-actions .btn');
  await expect(intro).toHaveAttribute('data-intro', '0');
  await intro.getByText('Электрогитара', { exact: true }).click();
  await intro.getByRole('checkbox', { name: 'Схема для левши' }).check();
  await expect(intro.locator('figcaption')).toContainText('вправо');
  await advance.click();
  await expect(intro).toContainText('левое предплечье');
  await expect(intro).toContainText('ремень');
  await advance.click();
  await intro.getByRole('button', { name: 'Открытая ля' }).click();
  await expect(intro.getByRole('button', { name: 'Открытая ля' })).toHaveAttribute('aria-pressed', 'true');
  await advance.click();
  await expect(intro.locator('.i15-strings button')).toHaveCount(6);
  await intro.getByRole('button', { name: /Струна 5 A2/ }).click();
  await expect(intro).toContainText('Прослушано 1 из 6');
  await page.reload();
  await expect(intro).toHaveAttribute('data-intro', '3');
  await expect(intro.getByRole('checkbox')).toBeChecked();
  await expect(intro).toContainText('Прослушано 1 из 6');
  await advance.click();
  await intro.getByText('Струна дребезжит или глохнет').click();
  await expect(intro.getByText(/Ослабьте нажим/)).toBeVisible();
  await advance.click();
  await intro.getByRole('button', { name: /Три чистых повтора/ }).click();
  await expect(intro).toHaveAttribute('data-intro', 'result');
  await expect(intro.getByRole('link')).toHaveAttribute('href', '/school/month/');
  await intro.getByRole('button', { name: /К первому разделу/ }).click();
  await expect(intro).toHaveAttribute('data-intro', 'closed');
  await expect(page.locator('.ac-heading h2')).toBeFocused();
  await expect(page).not.toHaveURL(/intro=1/);
  await page.reload();
  await expect(intro).toContainText('Пройдено с гитарой');
  await expect(page.locator('[data-chapter]')).toHaveAttribute('data-chapter', '1');
});

test('P01 · без инструмента можно свернуть, продолжить и отметить только слуховой результат', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/read/odna-nota/?chapter=1');
  const intro = page.locator('[data-intro]');
  const advance = intro.locator('.i15-actions .btn');
  await expect(intro).toHaveAttribute('data-intro', 'closed');
  await intro.locator('.i15-toggle').press('Enter');
  await intro.getByText('Без гитары', { exact: true }).click();
  await advance.click();
  await intro.locator('.i15-toggle').click();
  await expect(intro).toHaveAttribute('data-intro', 'closed');
  await intro.locator('.i15-toggle').click();
  for (let step = 1; step <= 5; step++) {
    await expect(intro).toHaveAttribute('data-intro', String(step));
    expect(await intro.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(2);
    await advance.click();
  }
  await expect(intro).toContainText('Пройдено на слух');
  await expect(intro).not.toContainText('Пройдено с гитарой');
  await intro.getByRole('link').click();
  await expect(page).toHaveURL(/\/school\/month\//);
});
