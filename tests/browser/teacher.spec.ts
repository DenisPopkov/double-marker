import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import AxeBuilder from '@axe-core/playwright';
const file = async (page: Page, name: string) => {
  const [f] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name, exact: true }).click(),
  ]);
  return { buffer: await readFile(await f.path()), name: f.suggestedFilename() };
};
test('Преподаватель собирает программу из разных книг, выдаёт её ученику и печатает отдельно ответы', async ({
  page,
  browserName,
}) => {
  test.setTimeout(80000);
  const btn = (name: string) => page.getByRole('button', { name, exact: true });
  const label = (name: string) => page.getByLabel(name, { exact: true });
  const events: string[] = [];
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (r.method() !== 'GET') events.push(r.url() + ' ' + r.postData());
  });
  await page.goto('/school/teacher/?book=p01&chapter=3');
  await btn('Добавить эту главу ↓').click();
  await expect(page.locator('[data-course-entry="p01.3"]')).toBeVisible();
  await label('Название программы').fill('Звук и октава');
  await label('Ученик или группа').fill('Синяя группа');
  await label('Домашнее задание').fill('Удержите первый звук ровно две доли.');
  await label('Личная заметка преподавателя').fill('Личная заметка № 24');
  await page.getByRole('combobox', { name: 'Книга', exact: true }).selectOption('p100');
  await page.locator('[data-add-chapter="p100.33"]').click();
  await label('Минут за раз').fill('9');
  await label('Сколько раз').fill('4');
  await label('Срок сдачи').fill('2027-12-27');
  await page.getByRole('combobox', { name: 'Контрольный вопрос', exact: true }).selectOption('2');
  await btn('Поднять занятие 2').click();
  await expect(page.locator('.tc-plan>li').first()).toHaveAttribute('data-course-entry', 'p100.33');
  await btn('Убрать занятие 1').click();
  await expect(page.locator('.tc-plan>li')).toHaveCount(1);
  await btn('Отменить изменение плана').click();
  await expect(page.locator('.tc-plan>li')).toHaveCount(2);
  await page.reload();
  await expect(label('Название программы')).toHaveValue('Звук и октава');
  await expect(page.locator('.tc-switch b')).toContainText('81 мин');
  await btn('Файлы программы').click();
  const json = await file(page, 'JSON для ученика ↓');
  const course = JSON.parse(json.buffer.toString());
  expect(course.program.steps[0]).toMatchObject({
    chapter: 33,
    quiz: 2,
    minutes: 9,
    sessions: 4,
    due: '2027-12-27',
  });
  expect(json.buffer.toString()).not.toContain('Личная заметка № 24');
  expect(json.buffer.toString()).not.toContain('Синяя группа');
  const privateCopy = await file(page, 'Скачать мою копию');
  expect(privateCopy.buffer.toString()).toContain('Личная заметка № 24');
  await btn('Комплект').click();
  const bundle = page.locator('.tc-paper');
  await expect(bundle.locator('.tc-page')).toHaveCount(3);
  await expect(bundle).toContainText('Удержите первый звук');
  await expect(bundle).not.toContainText('Синяя группа');
  await expect(bundle.locator('.tc-key,button')).toHaveCount(0);
  const notes = bundle.locator('[data-worksheet="p100.33"] .dm-note-steps');
  await notes.locator('summary').click();
  await expect(notes.locator('li').last()).toBeVisible();
  const steps = await notes.locator('li').allTextContents();
  expect(steps.length).toBeGreaterThan(1);
  await expect(bundle.locator('.tc-qr').first()).toHaveAttribute(
    'href',
    /\/read\/entsiklopediya-gitarista\/\?chapter=33&task=2/,
  );
  const doc = await file(page, 'Скачать HTML ↓');
  expect(doc.buffer.toString()).not.toContain('<script');
  expect(doc.buffer.toString()).not.toContain('Личная заметка № 24');
  expect(doc.buffer.toString()).toContain('Удержите первый звук');
  const offline = await page.context().newPage();
  await offline.setContent(doc.buffer.toString());
  await expect(offline.locator('button, script, .tc-key')).toHaveCount(0);
  const copied = offline.locator('[data-worksheet="p100.33"] .dm-note-steps');
  await expect(copied.locator('li')).toHaveText(steps);
  await offline.emulateMedia({ media: 'print' });
  await expect(copied).toBeHidden();
  if (browserName === 'chromium') {
    const saved = await PDFDocument.load(await offline.pdf({ preferCSSPageSize: true }));
    expect(saved.getPageCount()).toBe(3);
    const pdf = await PDFDocument.load(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
    expect(pdf.getPageCount()).toBe(3);
  }
  await offline.close();
  await page.getByRole('combobox', { name: 'Что включить', exact: true }).selectOption('key');
  await expect(bundle.locator('.tc-key')).toHaveCount(2);
  await expect(bundle).not.toContainText('Личная заметка № 24');
  await page.getByRole('combobox', { name: 'По занятие', exact: true }).selectOption('0');
  await expect(bundle.locator('.tc-key')).toHaveCount(1);
  await btn('Файлы программы').click();
  const load = label('Открыть программу из JSON');
  await load.setInputFiles({ name: 'wrong.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByRole('alert')).toContainText('Нужен JSON');
  await load.setInputFiles({ ...json, mimeType: 'application/json' });
  await btn('Открыть отдельной программой').click();
  await expect(page.locator('.tc-student')).toBeVisible();
  await btn('Занятие выполнено').click();
  await expect(page.locator('.tc-student progress')).toHaveAttribute('value', '1');
  await btn('Дальше →').click();
  await expect(page.locator('.tc-sheet')).toContainText('Удержите первый звук');
  expect(events.join(' ')).not.toMatch(/Удержите|Синяя|Личная|teacher|group/);
  expect(errors).toEqual([]);
});
test('Шаблоны, поиск, клавиатура и доступность', async ({ page }) => {
  await page.goto('/school/teacher/');
  await page.getByRole('button', { name: 'Из шаблона' }).click();
  await page.getByRole('button', { name: 'Создать по шаблону' }).click();
  await expect(page.locator('.tc-plan>li')).toHaveCount(7);
  await page.getByRole('searchbox', { name: 'Поиск главы' }).fill('P01');
  await expect(page.locator('[data-add-chapter]')).toHaveCount(8);
  await page.setViewportSize({ width: 390, height: 848 });
  for (const mode of ['Конструктор', 'Ученик', 'Комплект']) {
    await page.getByRole('button', { name: mode, exact: true }).click();
    if (mode === 'Комплект') await page.locator('.tc-paper').waitFor();
    const r = await new AxeBuilder({ page })
      .include('main')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      r.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      mode,
    ).toEqual([]);
  }
});
