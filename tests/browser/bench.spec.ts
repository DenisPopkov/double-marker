import { test, expect } from '@playwright/test';
test('Настройка · прогиб, честный контакт, A и B, звук и точная ссылка', async ({ page }) => {
  await page.goto('/school/setup/?example=3');
  const bench = page.locator('astro-island:not([ssr]) .bn');
  const button = (name: string) => bench.getByRole('button', { name, exact: true });
  const profile = bench.locator('.bn-profile');
  await expect(profile).toHaveAttribute('aria-label', /обратный прогиб/);
  await expect(bench.locator('.bn-meter').last()).toContainText('Возможен дребезг');
  await button('Колебание').click();
  await expect(profile).toHaveAttribute('aria-label', /дребезг/);
  await button('Слушать A и B').click();
  await expect(button('Стоп')).toBeEnabled();
  await button('Увеличить · Прогиб у 8-го лада').click();
  await expect(button('Стоп')).toBeDisabled();
  await expect(bench.getByRole('slider', { name: 'Прогиб у 8-го лада' })).toHaveValue('-0.08');
  await page.reload();
  await expect(bench.getByRole('slider', { name: 'Прогиб у 8-го лада' })).toHaveValue('-0.08');
  await button('Запомнить B как A').click();
  await expect(button('Вернуть B к A')).toBeDisabled();
  await bench.getByLabel('Строй B').selectOption('5');
  await expect(button('Вернуть B к A')).toBeEnabled();
  await button('Вернуть B к A').click();
  await expect(bench.getByLabel('Строй B')).toHaveValue('0');
});
test('Настройка · седло и строй, зеркальная схема, маленький экран', async ({ page }) => {
  await page.goto('/school/setup/?example=5');
  const bench = page.locator('astro-island:not([ssr]) .bn');
  await expect(bench.locator('.bn-readout')).toContainText('выше цели');
  const slider = bench.getByRole('slider', { name: 'Смещение седла' });
  await slider.press('Home');
  for (let i = 0; i < 5; i++) await slider.press('PageUp');
  await expect(slider).toHaveValue('2');
  await slider.press('ArrowLeft');
  await slider.press('ArrowLeft');
  await slider.press('ArrowLeft');
  await slider.press('ArrowLeft');
  await slider.press('ArrowLeft');
  await expect(bench.locator('.bn-readout')).toContainText('в пределах');
  await bench.getByRole('button', { name: 'Цель, затем B' }).click();
  await expect(bench.getByRole('button', { name: 'Стоп', exact: true })).toBeEnabled();
  const label = bench.locator('svg text').filter({ hasText: 'Порожек' });
  await expect(label).toHaveAttribute('x', '40');
  await bench.getByLabel('Для левши').check();
  await expect(label).toHaveAttribute('x', '680');
  await bench.getByLabel('Лад в A и B').selectOption('21');
  await bench.getByLabel('Струна в A и B').selectOption('1');
  await bench.getByRole('slider', { name: 'Высота на 12-м ладу' }).press('End');
  await expect(bench.locator('.bn-profile')).toHaveAttribute('aria-label', /4 мм/);
  for (const width of [1440, 1090, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 861 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThan(2);
  }
});
