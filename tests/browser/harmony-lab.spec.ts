import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { AxeBuilder } from '@axe-core/playwright';
import { defaultDraft, readDraft, writeDraft, harmonyKey } from '../../src/school/harmony/model';
import { reportKey } from '../../src/school/tool-report';

async function workshop(page: Page) {
  await page.goto('/school/harmony/');
  const lab = page.locator('astro-island:not([ssr]) .hy-lab');
  await expect(lab).toBeVisible();
  return {
    lab,
    button: (name: string) => lab.getByRole('button', { name, exact: true }),
    field: (name: string) => lab.getByLabel(name, { exact: true }),
  };
}

test('Аккорды одинаково переносятся во всех тактах, бас, отмена и каподастр', async ({ page }) => {
  const { lab, button, field } = await workshop(page);
  await expect(lab.locator('.hy-bar strong')).toHaveText(['C', 'Dm/F', 'G7', 'C']);
  await button('На полутон выше').click();
  await button('На полутон выше').click();
  await field('Каподастр').selectOption('2');
  await expect(lab.locator('.hy-bar strong')).toHaveText(['D', 'Em/G', 'A7', 'D']);
  await expect(lab.locator('.hy-grip')).toContainText('Форма C');
  await field('Тоника').selectOption('9');
  await field('Лад').selectOption('harmonicMinor');
  await button('Септаккорд').click();
  await lab.getByRole('button', { name: /^Ступень 5 / }).click();
  await field('Обращение и бас').selectOption('3');
  await expect(lab.locator('#hy-shape-title')).toHaveText('E7/D');
  await lab.getByRole('button', { name: /^Форма № 2/ }).click();
  await button('Копировать').click();
  await button('Передвинуть такт вправо').click();
  await expect(lab.locator('.hy-bar strong')).toHaveText(['E7/D', 'Bdim/D', 'E7/D', 'E7', 'Am']);
  await button('Удалить').click();
  await button('Отменить').click();
  await expect(lab.locator('.hy-bar')).toHaveCount(5);
  await button('Вернуть').click();
  await button('Добавить такт').click();
  await expect(lab.locator('.hy-bar strong')).toHaveText(['E7/D', 'Bdim/D', 'E7', 'Am', 'Am']);
  await expect(lab.locator('.hy-bar').last()).toHaveAttribute('aria-pressed', 'true');
  await button('Отразить схему').click();
  await expect(button('Вернуть схему')).toHaveAttribute('aria-pressed', 'true');
  await field('Тоника').selectOption('8');
  await button('Септаккорд').click();
  await lab.getByRole('button', { name: /^Ступень 7 / }).click();
  await field('Обращение и бас').selectOption('3');
  await expect(lab.locator('#hy-shape-title')).toHaveText('F♯♯dim7/E');
  for (const width of [320, 390, 768, 1010, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThan(2);
  }
  const audit = await new AxeBuilder({ page })
    .include('.hy-lab')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(audit.violations.map((x) => x.id)).toEqual([]);
  await page.emulateMedia({ media: 'print' });
  await expect(lab.locator('.hy-paper')).toBeVisible();
  await expect(lab.locator('.hy-paper tbody tr')).toHaveCount(5);
  await expect(lab.locator('.hy-timeline')).toBeHidden();
});

test('Проект восстанавливается из браузера или файла, неизвестные поля не принимаются', async ({ page }) => {
  const { lab, button, field } = await workshop(page);
  const requests: string[] = [];
  page.on('request', (r) => {
    if (!['GET', 'HEAD'].includes(r.method())) requests.push(r.url());
  });
  await field('Название').fill('Четыре такта');
  await field('Размер').selectOption('6/8');
  await button('Сохранить').click();
  await expect(lab.locator('.hy-notice')).toContainText('дневник');
  const stored = await page.evaluate((k) => localStorage.getItem(k), harmonyKey);
  expect(readDraft(stored!).title).toBe('Четыре такта');
  const reports = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]'), reportKey);
  expect(reports.at(-1)).toMatchObject({ tool: 'harmony', bpm: 80 });
  const pending = page.waitForEvent('download');
  await button('Скачать JSON').click();
  const download = await pending;
  const data = await readFile(await download.path());
  expect(readDraft(data.toString())).toEqual(readDraft(stored!));
  await page.reload();
  await expect(field('Название')).toHaveValue('Четыре такта');
  await expect(field('Размер')).toHaveValue('6/8');
  await field('Учебный пример').selectOption('1');
  await button('Открыть пример').click();
  await expect(lab.locator('.hy-bar')).toHaveCount(6);
  const file = lab.locator('input[type=file]');
  await file.setInputFiles({ name: 'проект.json', mimeType: 'application/json', buffer: data });
  await expect(lab.locator('.hy-notice')).toContainText('Файл загружен');
  await expect(lab.locator('.hy-bar')).toHaveCount(4);
  await file.setInputFiles({
    name: 'изменённый.json',
    mimeType: 'application/json',
    buffer: Buffer.from(data.toString().replace('"bars":', '"url":"https://example.test","bars":')),
  });
  await expect(lab.getByRole('alert')).toContainText('Не удалось открыть файл');
  await expect(field('Название')).toHaveValue('Четыре такта');
  const newer = writeDraft({ ...defaultDraft(), title: 'Работа в другом окне' });
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [harmonyKey, newer]);
  await button('Сохранить').click();
  await expect(lab.getByRole('alert')).toContainText('изменилась в другой вкладке');
  await button('Открыть сохранённое').click();
  await expect(field('Название')).toHaveValue('Работа в другом окне');
  await button('Отменить').click();
  await expect(field('Название')).toHaveValue('Четыре такта');
  expect(requests).toEqual([]);
});

test('Синтез запускается по кнопке, подсветка идёт по тактам и останавливается при редактировании', async ({
  page,
}) => {
  const { lab, button, field } = await workshop(page);
  await field('Громкость').fill('0');
  await field('Четвертей в минуту').fill('180');
  await field('Четвертей в минуту').press('Enter');
  await field('Как играть').selectOption('picked');
  await field('Клик').check();
  await field('Повтор').check();
  await expect(lab.locator('[data-playing]')).toHaveCount(0);
  await button('Слушать всё').click();
  await expect(button('Стоп')).toBeVisible();
  await expect(lab.locator('.hy-bar').nth(1)).toHaveAttribute('data-playing', 'true');
  await button('Септаккорд').click();
  await expect(lab.locator('[data-playing]')).toHaveCount(0);
  await button('Слушать аккорд').click();
  await expect(lab.locator('.hy-time')).toContainText('Звучит такт 1');
  await button('Стоп').click();
  await expect(lab.locator('[data-playing]')).toHaveCount(0);
  await expect(lab.locator('.hy-sound-error')).toHaveCount(0);
});
