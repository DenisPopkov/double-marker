import { test, expect, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { defaultDraft, harmonyKey, writeDraft } from '../../src/school/harmony/model';
import { parseDraft } from '../../src/school/studio/model';
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const box = (p: Page, name: string) => p.getByRole('combobox', { name, exact: true });
async function fits(p: Page) {
  for (const w of [320, 390, 768, 1440]) {
    await p.setViewportSize({ width: w, height: 850 });
    await expect
      .poll(() => p.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
        message: 'width ' + w,
      })
      .toBeLessThan(2);
  }
}
async function shot(page: Page, key: string, target: string) {
  if (!process.env.DM_SCREENSHOTS) return;
  for (const w of [390, 768, 1440]) {
    await page.setViewportSize({ width: w, height: 920 });
    await page.locator(target).first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: '.work/academy/' + key + '-' + w + '.jpg', quality: 82 });
  }
}
async function download(p: Page, label: string) {
  const next = p.waitForEvent('download');
  await button(p, label).click();
  const file = await next;
  return readFile(await file.path());
}
test('Репертуар · 300 пьес без входа и переход к студии', async ({ page }) => {
  await page.goto('/school/band/?piece=press-spring');
  const pieces = box(page, 'Пьеса');
  await expect(pieces).toHaveValue('press-spring');
  await expect(pieces.locator('option:not([disabled])')).toHaveCount(300);
  await expect(page.locator('.bn-bars')).toBeVisible();
  await box(page, 'Пьеса').selectOption('pine-ring');
  await expect(page.locator('.rp-cell')).toHaveCount(8);
  await page.goto('/school/studio/');
  await expect(page.locator('.st-line')).toBeVisible();
});
test('Репертуар · границы, минус, цикл с ответом, сохранение и печать', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const res = await page.goto('/school/band/?piece=seven-windows');
  expect(res?.headers()['permissions-policy']).toContain('microphone=(self)');
  await expect(button(page, '3. Тема')).toBeVisible();
  await button(page, '3. Тема').click();
  await box(page, 'Тональность').selectOption('3');
  await expect(page.locator('.rp-note').first()).toContainText('Подсказки');
  await page.locator('.bn-bars button').nth(1).click();
  await box(page, 'Темп, четверть').selectOption('145');
  await box(page, 'Режим').selectOption('answer');
  await page.getByLabel('Такт отсчёта').uncheck();
  await button(page, '▶ Играть').click();
  await expect(page.locator('.rp-sign')).toContainText('Ваш ход');
  await expect(button(page, '▶ Играть')).toBeVisible();
  await button(page, 'Отключить · Ударные').click();
  await expect(button(page, 'Отключить · Ударные')).toHaveAttribute('aria-pressed', 'true');
  const minus = await download(page, 'Минус · WAV');
  expect(minus.toString('ascii', 0, 4)).toBe('RIFF');
  expect(minus.readUInt16LE(22)).toBe(2);
  expect(minus.length).toBe(
    44 + 4 * (Math.round(((2 * 3.5 * 60) / 145) * 24000) - Math.round(((3.5 * 60) / 145) * 24000)),
  );
  const zip = await download(page, 'Дорожки · ZIP');
  expect(zip.toString('ascii', 0, 2)).toBe('PK');
  await button(page, '☆ В избранное').click();
  await button(page, 'Отметить уровень').click();
  await expect(button(page, '✓ Освоено')).toBeVisible();
  await fits(page);
  await shot(page, 'stage', 'div.rp-panel');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.bn-paper')).toBeVisible();
  await expect(page.locator('.rp-panel')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.reload();
  await expect(button(page, '★ В избранном')).toBeVisible();
  await expect(button(page, '3. Тема ✓')).toBeVisible();
  expect(errors).toEqual([]);
});
test('Студия · ноты, аккорды, версии, перенос дорожки и итоговый лист', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/school/studio/');
  await button(page, 'С чистого такта').click();
  await page.getByLabel('Название', { exact: true }).fill('Мой первый этюд');
  await page.getByLabel('Аккорды через пробел', { exact: false }).fill('Am Dm E7 Am');
  await button(page, 'Применить аккорды').click();
  await expect(page.locator('.st-cells button')).toHaveCount(4);
  await button(page, 'A3').click();
  await button(page, 'C4').click();
  await expect(page.locator('.st-line summary')).toContainText('A3:4 C4:4');
  const data = await download(page, 'Скачать ноты · JSON');
  const draft = parseDraft(data.toString());
  expect(draft.bars[0].line).toContain('A3:4 C4:4');
  await button(page, 'Запомнить «до»').click();
  await button(page, 'Отключить · Бас').click();
  await button(page, 'Сравнить с «до»').click();
  await expect(button(page, 'Отключить · Бас')).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'Вернуть «после»').click();
  await expect(button(page, 'Отключить · Бас')).toHaveAttribute('aria-pressed', 'true');
  await box(page, 'Фрагмент').selectOption('1');
  const wave = await download(page, 'Мой микс · WAV');
  await page
    .locator('#takes input[type=file]')
    .setInputFiles({ name: 'my.wav', mimeType: 'audio/wav', buffer: wave });
  await button(page, 'Открыть в микшере ↗').click();
  await expect(page.locator('.bn-strip .bn-label')).toHaveCount(5);
  await page.locator('.st-edit summary').last().click();
  await page.locator('.st-edit[open]').getByRole('button', { name: '+20 мс', exact: true }).click();
  await expect(page.locator('.st-edit[open] summary')).toContainText('20 мс');
  await page.locator('.st-final input').first().check();
  await page.getByLabel('Мой замысел и выводы').fill('Тише сыграть конец.');
  await button(page, 'Сохранить работу и этапы').click();
  await expect(page.locator('.st-version')).toContainText('Мой первый этюд');
  await page.reload();
  await button(page, 'Открыть версию').click();
  await expect(page.locator('.bn-strip .bn-label')).toHaveCount(5);
  await expect(page.getByLabel('Мой замысел и выводы')).toHaveValue('Тише сыграть конец.');
  await expect(page.locator('.st-final input').first()).toBeChecked();
  await button(page, 'Удалить версию').click();
  await button(page, 'Удалить с устройства').click();
  await expect(page.locator('.st-version')).toHaveCount(0);
  await fits(page);
  await shot(page, 'composing', '.st-line');
  expect(errors).toEqual([]);
});
test('Студия · сохранить бас из мастерской и смонтировать два дубля в P46', async ({ page }) => {
  await page.addInitScript(
    ([key, p]) => localStorage.setItem(key, p),
    [harmonyKey, writeDraft(defaultDraft())],
  );
  await page.goto('/school/studio/?from=harmony');
  await expect(page.locator('.st-nav h2')).toContainText('Возвращение к тонике');
  await expect(page.locator('.st-cells button').nth(1)).toContainText('Dm/F');
  await button(page, 'P46 · Переулок').click();
  await expect(page.locator('.bn-label')).toHaveCount(8);
  await button(page, 'Собрать T01 + T02').click();
  await expect(page.locator('.st-edit').nth(3).locator('summary')).toContainText('7/9');
  await expect(button(page, 'Отключить · LEAD_T02')).toHaveAttribute('aria-pressed', 'false');
  await box(page, 'Фрагмент').selectOption('5');
  await page.getByLabel('Такт отсчёта').uncheck();
  await button(page, '▶ Играть').click();
  await expect(button(page, 'Стоп')).toBeVisible();
  await expect(button(page, '▶ Играть')).toBeVisible();
  const wav = await download(page, 'Мой микс · WAV');
  expect(wav.length).toBe(3 * 24000 * 4 + 44);
  await fits(page);
  await shot(page, 'multitrack', '#st-mixer');
});
for (const [url, target] of [
  ['band', '.bn-bars'],
  ['studio', '.st-line'],
])
  test('Доступность · ' + url, async ({ page }) => {
    await page.goto('/school/' + url + '/');
    await expect(page.locator(target).first()).toBeVisible();
    const a = await new AxeBuilder({ page })
      .include('.bn-page')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      a.violations.map((v) => [v.id, v.nodes.map((n) => n.target).slice(0, 15), v.nodes[0].failureSummary]),
    ).toEqual([]);
  });
