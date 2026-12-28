import { test, expect } from '@playwright/test';
import { doctorCases } from '../../server/school/doctor-data';
import { bookForProduct } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import { lessons } from '../../src/data/lessons';

test('Гитарный диагност · все симптомы, ветвление, ссылки на практику и сравнение на слух', async ({
  page,
}) => {
  test.setTimeout(115_000);
  const audio: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('.wav')) audio.push(r.url());
  });
  await page.goto('/school/doctor/');
  const controls = page.getByRole('group', { name: 'Фильтр проверок' });
  const select = (name: string) => controls.getByRole('button', { name, exact: true }).click();
  const rows = page.locator('.dr-results button');
  const box = page.locator('.dr-case');
  await expect(rows).toHaveCount(36);
  await select('Со звуком');
  await expect(rows).toHaveCount(29);
  await select('Без аудио');
  await expect(rows).toHaveCount(7);
  await select('Все');
  await expect(rows).toHaveCount(36);
  for (const [i, item] of doctorCases.entries()) {
    await rows.nth(i).click();
    await expect(box.locator('h2')).toHaveText(item.title);
    await expect(box.locator('.dr-step legend')).toHaveText(item.first.ask);
    await expect(box.locator('.dr-play')).toHaveCount(item.audio ? 2 : 0);
    const hrefs = await box
      .locator('.dr-links a')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    expect(hrefs, item.title).toEqual(
      item.links.map(([id, chapter]) => {
        const book = bookForProduct(id);
        return book
          ? readPath(book) + (chapter ? '?chapter=' + chapter : '')
          : lessons.find((l) => l.id === id)!.href;
      }),
    );
    if (item.warning) await expect(box.locator('.dr-warning')).toContainText(item.warning);
  }
  expect(audio).toEqual([]);
  const issue = doctorCases.findIndex((item) => item.audio);
  await rows.nth(issue).click();
  const card = doctorCases[issue];
  await expect(box.locator('.dr-step legend')).toHaveText(card.first.ask);
  const buttons = box.locator('.dr-play');
  for (const [i, side] of ['a', 'b'].entries()) {
    const request = page.waitForResponse((r) =>
      r.url().endsWith('/api/school/doctor/' + card.id + '/' + side + '.wav'),
    );
    await buttons.nth(i).click();
    const response = await request;
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('audio/wav');
    await expect(buttons.nth(i)).toHaveAttribute('aria-pressed', 'true');
    await expect(buttons.nth(1 - i)).toHaveAttribute('aria-pressed', 'false');
  }
  const next = card.first.choices[0].next;
  await box.locator('.dr-answers button').first().click();
  await expect(box.locator('.dr-trail li')).toHaveText([card.first.choices[0].label]);
  await expect(box.locator('.dr-step')).toContainText(next.kind === 'step' ? next.ask : next.title);
  await expect(box.locator('.dr-play[aria-pressed=true]')).toHaveCount(0);
  await box.getByRole('button', { name: /Шаг назад/ }).click();
  await expect(box.locator('.dr-step legend')).toHaveText(card.first.ask);
});
