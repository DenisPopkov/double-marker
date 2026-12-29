import { expect, test } from '@playwright/test';
import { courseUrl, courseData, courseRoot } from '../../src/lib/courses';
import { academySets } from '../../src/data/academy-sets';
test('Поиск офлайн-курса, фильтр места на диске и выбор полного архива', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => {
    if (r.url().startsWith('https://github.com/')) requests.push(r.url());
  });
  await page.goto('/school/courses/');
  const hits = page.locator('.ck-cell:visible');
  const q = page.getByRole('searchbox', { name: 'Тема или книга' });
  await expect(q).toBeVisible();
  await expect(hits).toHaveCount(30);
  await expect(page.locator('[data-full-course]')).toHaveAttribute('href', courseUrl('all-set'));
  for (const { id } of academySets) {
    const anchor = page.locator('[data-course="' + id + '"]');
    await expect(anchor).toHaveAttribute('href', courseUrl(id));
    await expect(anchor).toHaveAttribute('download', '');
  }
  await page.getByText('Как сравнить программы в таблице').click();
  await expect(page.getByRole('link', { name: 'таблицу всех 30 программ в CSV' })).toHaveAttribute(
    'href',
    courseRoot + 'programs.csv',
  );
  await page.getByText('Как увеличить текст и выбрать леворукую гитару').click();
  await expect(page.getByText(/Выберите «Леворукая гитара»/)).toBeVisible();
  await q.fill('P24');
  await expect(page.locator('#first-set')).toBeVisible();
  await page.locator('#first-set summary').click();
  await expect(page.locator('#first-set code')).toHaveText(courseData('first-set').sha256);
  await page.getByLabel('Размер ZIP').selectOption('100');
  await expect(page.locator('#first-set')).toBeHidden();
  await q.fill('запрос без совпадений');
  await expect(page.locator('[data-empty]')).toBeVisible();
  await page.getByRole('button', { name: 'Сбросить' }).click();
  await expect(hits).toHaveCount(30);
  await page.getByRole('combobox', { name: 'Уровень' }).selectOption('С нуля');
  await expect(hits).toHaveCount(academySets.filter((s) => ['С нуля', 'Все уровни'].includes(s.level)).length);
  await page.locator('#first-set h3 a').click();
  await expect(page.locator('[data-take-course]')).toHaveAttribute('href', courseUrl('first-set'));
  await expect(page.locator('.get-zip')).toHaveAttribute('href', '/api/school/programs/first-set/files.zip');
  expect(requests).toEqual([]);
});
