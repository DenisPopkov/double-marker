import { test, expect } from '@playwright/test';
import { catalog, pieces } from '../../src/school/anatomy/instrument';

test('20 узлов · выбор, сборка по слоям, крупный план и сохранение стороны', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem('dm.intro.v1'))
      localStorage.setItem('dm.intro.v1', JSON.stringify({ left: true, step: 4 }));
  });
  await page.goto('/school/parts/');
  const lab = page.locator('.ax');
  const button = (name: string) => lab.getByRole('button', { name, exact: true });
  await expect(lab.locator('[data-mode="3d"]')).toBeVisible({ timeout: 17500 });
  const hand = lab.getByRole('checkbox', { name: 'Для левши' });
  await expect(hand).toBeChecked();
  await hand.uncheck();
  await button('Разобрать').click();
  await expect(page.getByLabel('Раздвинуть детали')).toHaveValue('100');
  await expect(page).toHaveURL(/split=1/);
  await button('Собрать').click();
  const canvas = lab.locator('canvas');
  const rect = await canvas.boundingBox();
  if (!rect) throw Error('Нет гитары');
  const yaw = lab.getByRole('slider', { name: 'Поворот' });
  const first = await yaw.inputValue();
  await canvas.scrollIntoViewIfNeeded();
  const at = (await canvas.boundingBox())!;
  await page.mouse.move(at.x + at.width * 0.4, at.y + at.height * 0.53);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width * 0.56, at.y + at.height * 0.52, { steps: 3 });
  await page.mouse.up();
  await expect(yaw).not.toHaveValue(first);
  for (const p of pieces) {
    await lab.locator('[data-unit="' + p + '"]').click();
    await expect(lab.locator('.ax-card h2')).toHaveText(catalog[p].title);
    await expect(button('Крупно')).toHaveAttribute('aria-pressed', 'true');
    await button('Отдельно').click();
    await expect(button('Отдельно')).toHaveAttribute('aria-pressed', 'true');
    await expect(lab.locator('.ax-pin')).toBeHidden();
  }
  await button('Снять').click();
  await expect(lab.locator('[data-unit="jack"] small')).toHaveText('снято');
  await button('Вернуть (1)').click();
  await expect(lab.locator('.ax-card h2')).toHaveText('Выходное гнездо');
  await page.reload();
  await expect(hand).not.toBeChecked();
  await expect(lab.locator('.ax-card h2')).toHaveText('Выходное гнездо');
  await expect(page.getByLabel('Раздвинуть детали')).toHaveValue('0');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('dm.intro.v1')!).step)).toBe(4);
  expect(errors).toEqual([]);
});

test('Распознавание деталей без 3D, с клавиатурой и на телефоне', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 876 });
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type === 'webgl2' ? null : Reflect.apply(get, this, [type, ...args]);
      },
    });
  });
  await page.goto('/school/parts/?part=rod');
  const lab = page.locator('.ax');
  await expect(lab.locator('[data-mode=flat]')).toBeVisible();
  await expect(lab.locator('g[data-piece]')).toHaveCount(pieces.length);
  await expect(lab.locator('.ax-card h2')).toHaveText('Анкер');
  await lab.getByRole('button', { name: 'Отдельно' }).click();
  await expect(lab.locator('g[data-piece]')).toHaveCount(1);
  await lab.getByRole('button', { name: /Найти 5 деталей/ }).click();
  const seen = new Set<string>();
  for (let i = 0; i < 5; i++) {
    const question = await lab.locator('.ax-clue').innerText();
    const key = pieces.find((p) => question.includes(catalog[p].clue));
    if (!key) throw Error(question);
    seen.add(key);
    if (i === 1) {
      await lab.locator('[data-unit="' + pieces.find((p) => p !== key) + '"]').press('Enter');
      await expect(lab.locator('.ax-hint')).toContainText('Попробуйте ещё раз');
    }
    await lab.locator('[data-unit="' + key + '"]').press('Enter');
    await expect(lab.locator('.ax-card h2')).toHaveText(catalog[key].title);
    if (i < 4) await lab.getByRole('button', { name: 'Дальше →' }).click();
  }
  expect(seen.size).toBe(5);
  await expect(lab.locator('.ax-results')).toContainText('4 из 5');
  await lab.getByRole('button', { name: 'К модели' }).click();
  await expect(page.locator('.ax-clue')).toHaveCount(0);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThan(2);
  }
});
