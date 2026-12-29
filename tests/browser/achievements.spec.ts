import { test, expect, type Page, type Locator } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import AxeBuilder from '@axe-core/playwright';

const root = '/school/achievements/';
async function layout(p: Page) {
  await p.evaluate(() => document.fonts.ready);
  for (const width of [320, 375, 460, 705, 855, 1080, 1170, 1440]) {
    await p.setViewportSize({ width, height: 845 });
    await expect
      .poll(() =>
        p.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('.aw-wrap button,.aw-wrap a.btn,.aw-wrap h3')]
            .filter((e) => e.scrollWidth > e.clientWidth + 3)
            .map((e) => e.textContent)
            .concat(document.documentElement.scrollWidth > innerWidth + 1 ? ['Окно'] : []),
        ),
      )
      .toEqual([]);
  }
  const result = await new AxeBuilder({ page: p })
    .include('.aw-wrap')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(result.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])).toEqual([]);
}
async function file(p: Page, locator: Locator, expected: string) {
  const req = p.waitForEvent('download', { timeout: 17000 });
  await locator.click();
  const dl = await req;
  expect(dl.suggestedFilename()).toBe(expected);
  return readFile(await dl.path());
}
test('Испытания · по желанию, прошлые занятия, перерыв, получение и сохранение значка', async ({ page: p }) => {
  const errors: string[] = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(root);
  const list = p.locator('[data-goal]');
  await expect(list).toHaveCount(14);
  await layout(p);
  expect(await p.evaluate(() => localStorage.getItem('dm.awards.v1'))).toBeNull();
  const card = p.locator('[data-goal=sound]');
  await card.getByText('Принять испытание').click();
  await expect(card.getByText('Продолжить ↗')).toHaveAttribute('href', '/lessons/hands-02/');
  await card.getByText('Отложить').click();
  await expect(card.getByText('Принять испытание')).toBeVisible();
  await p.evaluate(() => {
    localStorage.setItem('dm.lessons.v1', JSON.stringify(['hands-02', 'rhythm-01', 'sound-01']));
    localStorage.setItem(
      'dm.month.v1',
      JSON.stringify({
        done: { 1: '2020-01-01', 6: '2021-02-04', 9: '2022-03-12', 12: '2023-05-12', 22: '2024-11-20' },
      }),
    );
    window.dispatchEvent(new Event('dm:sync'));
  });
  await expect(p.locator('[data-goal=month]')).toContainText('5 из 5');
  await expect(card).toContainText('3 из 3');
  await card.getByText('Принять испытание').click();
  await card.getByText('Получить значок').click();
  await expect(card).toContainText('Получено');
  await p.evaluate(() => localStorage.removeItem('dm.lessons.v1'));
  await p.reload();
  await p.getByLabel('Участие').selectOption('2');
  await expect(list).toHaveCount(1);
  const png = await file(
    p,
    card.getByRole('button', { name: /Скачать значок/ }),
    'double-marker-goal-sound.png',
  );
  expect(await sharp(png).metadata()).toMatchObject({ width: 1400, height: 1400, format: 'png' });
  expect(errors).toEqual([]);
});
test('Значки · маршрут от карты до скачивания, снятие отметки, 49 навыков', async ({ page: p }) => {
  await p.goto('/academy/?level=0&branch=1');
  await p.getByRole('button', { name: 'У меня получилось', exact: true }).click();
  await p.getByRole('link', { name: /Мой значок/ }).click();
  await expect(p).toHaveURL(/achievements\/\?skill=1/);
  await expect(p.locator('.aw-skills article').first()).toHaveAttribute('data-skill', '1');
  await p.getByRole('combobox', { name: 'Направление', exact: true }).selectOption('-1');
  await expect(p.locator('.aw-skills article')).toHaveCount(49);
  await layout(p);
  await p.getByLabel('Только полученные').check();
  const badge = p.locator('.aw-skills article');
  await expect(badge).toHaveCount(1);
  await expect(badge).toContainText('Четыре доли');
  const png = await file(
    p,
    badge.getByRole('button', { name: /Скачать значок/ }),
    'double-marker-skill-02.png',
  );
  expect((await sharp(png).stats()).channels[0].stdev).toBeGreaterThan(25);
  await badge.getByText('Повторить ↗').click();
  await p.getByRole('button', { name: /Освоено · снять/ }).click();
  await p.goto(root + '?view=skills');
  await p.getByLabel('Только полученные').check();
  await expect(p.locator('.aw-empty')).toBeVisible();
});
test('Программы · все этапы нужны для выдачи. Сертификат, имя, печать и конфиденциальность', async ({
  page: p,
  browserName,
}) => {
  const errors: string[] = [],
    sent: string[] = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (r.method() !== 'GET' || decodeURI(r.url()).includes('Тестовы')) sent.push(new URL(r.url()).pathname);
  });
  await p.goto('/programs/first-set/');
  const buttons = p.locator('[data-toggle-stage]');
  for (let i = 0; i < 6; i++) await buttons.nth(i).click();
  await p.locator('[data-certificate]').click();
  await expect(p.locator('.aw-wait')).toContainText('6 из 7');
  await expect(p.locator('canvas.aw-sheet')).toHaveCount(0);
  await p.getByRole('link', { name: /К этапу 7/ }).click();
  await buttons.last().click();
  await p.getByText('Получить сертификат ↗').click();
  const name = p.getByLabel('Имя или псевдоним');
  const art = p.locator('canvas.aw-sheet');
  await expect(art).toHaveAccessibleName(/7 из 7/);
  await name.fill('Анастасия Тестовых');
  await expect(art).toHaveAccessibleName(/Тестовы/);
  await expect(p.locator('.aw-controls option')).toHaveCount(30);
  const btn = p.getByRole('button', { name: /Скачать PDF/ });
  await expect(btn).toBeEnabled();
  await layout(p);
  const png = await file(p, p.getByRole('button', { name: /Скачать PNG/ }), 'double-marker-first-set.png');
  expect(await sharp(png).metadata()).toMatchObject({ width: 2970, height: 2100, format: 'png' });
  const bytes = await file(p, btn, 'double-marker-first-set.pdf');
  const doc = await PDFDocument.load(bytes);
  expect(doc.getTitle()).toContain('Моя первая гитара');
  expect(doc.getPages()).toHaveLength(1);
  expect(doc.getPage(0).getSize()).toEqual({ width: 841.89, height: 595.28 });
  expect(bytes.length).toBeGreaterThan(30000);
  if (browserName === 'chromium') {
    const printed = await PDFDocument.load(await p.pdf({ preferCSSPageSize: true }));
    expect(printed.getPageCount()).toBe(1);
    expect(printed.getPage(0).getWidth()).toBeCloseTo(842, 0);
  }
  expect(await p.evaluate(() => JSON.stringify([localStorage, sessionStorage, location.href]))).not.toContain(
    'Тестовы',
  );
  await p.reload();
  await expect(name).toHaveValue('');
  await p.getByRole('link', { name: 'Повторить программу ↗' }).click();
  await buttons.first().click();
  await p.locator('[data-certificate]').click();
  await expect(p.locator('.aw-wait')).toContainText('6 из 7');
  await expect(art).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(sent).toEqual([]);
});
test('Достижения · 30 программ, новая отметка в другой вкладке, история переходов и неверная ссылка', async ({
  page: p,
}) => {
  await p.goto(root + '?program=bogus');
  await expect(p.locator('[data-goal]')).toHaveCount(14);
  const nav = p.locator('.aw-nav button');
  await nav.nth(2).click();
  await expect(p.locator('.aw-wait')).toContainText('0 из 7');
  const select = p.getByLabel('Учебная программа');
  await select.selectOption('all-set');
  await expect(p).toHaveURL(/program=all-set/);
  await expect(p.locator('.aw-wait')).toContainText('0 из 12');
  const other = await p.context().newPage();
  await other.goto('/programs/all-set/');
  await other.locator('[data-toggle-stage]').first().click();
  await expect(p.locator('.aw-wait')).toContainText('1 из 12');
  await other.close();
  await nav.first().click();
  await p.goBack();
  await expect(select).toHaveValue('all-set');
  await p.goto(root + '?skill=49');
  await expect(p.locator('[data-goal]')).toHaveCount(14);
});
