import { expect, test } from '@playwright/test';
import { earPacket } from '../../src/data/ear-packet';

test('Карточки · в адресе урока только номера заданий, оценки остаются в открытой вкладке', async ({
  page,
}) => {
  const base = earPacket.route;
  await page.goto(base + '?cards=093,055,093,999#n055');
  const root = page.locator('#ear-pack.ready');
  const current = root.locator('article:not([hidden])');
  const track = current.locator('audio').first();
  await expect(current).toHaveId('n055');
  await expect(root.locator('#go option')).toHaveCount(2);
  await expect(current.locator('table')).toContainText('2 + 2 + 3');
  await expect(current.locator('audio[src^="blob:"]')).toHaveCount(3);
  await track.evaluate(async (a: HTMLAudioElement) => {
    a.muted = true;
    a.loop = true;
    await a.play();
  });
  await current.locator('[data-option]').first().click();
  await expect(current.locator('[data-result=retry]')).toBeVisible();
  await current.locator('[data-option]').nth(1).click();
  await expect(current.locator('.solution .practice')).toBeVisible();
  await expect(root.locator('#score')).toContainText('Повторить 1');
  await root.locator('#next').click();
  await expect(current).toHaveId('n093');
  await expect(root.locator('#n055 audio[src]')).toHaveCount(0);
  await expect(page).toHaveURL(/#n093$/);
  await expect(current.getByRole('img')).toHaveAccessibleName(/Такт В.*C3.*A2/);
  await current.getByLabel('Увеличить ноты').check();
  const enlarged = current.locator('.staff-scroll');
  expect(await enlarged.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  await enlarged.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => enlarged.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
  await page.keyboard.press('End');
  await expect
    .poll(() => enlarged.evaluate((e) => e.scrollWidth - e.clientWidth - e.scrollLeft))
    .toBeLessThan(1);
  await page.keyboard.press('ArrowLeft');
  await expect
    .poll(() => enlarged.evaluate((e) => e.scrollWidth - e.clientWidth - e.scrollLeft))
    .toBeGreaterThan(0);
  await page.keyboard.press('Home');
  await expect.poll(() => enlarged.evaluate((e) => e.scrollLeft)).toBe(0);
  await current.getByLabel('Увеличить ноты').uncheck();
  await expect(current.locator('a.reader')).toHaveAttribute('href', /\?chapter=3&task=2$/);
  await root.locator('#teacher summary').click();
  await expect(root.locator('#address')).toHaveValue(
    'https://denispopkov.github.io/double-marker/school/ear/cards/?cards=055,093',
  );
  await page.reload();
  await expect(current).toHaveId('n093');
  await expect(root.locator('article.picked')).toHaveCount(2);
  await expect(root.locator('[data-result]')).toHaveCount(0);
  await current.locator('[data-mark]').click();
  await expect(current).toHaveId('n055');
  expect(new URL(page.url()).searchParams.get('cards')).toBe('055');
  await page.reload();
  await expect(root.locator('article.picked')).toHaveCount(1);
  await current.locator('[data-mark]').click();
  await expect(root.locator('#empty')).toBeVisible();
  expect(new URL(page.url()).searchParams.has('cards')).toBe(false);
});

test('Карточки · при ошибке записи работает повторная загрузка без потери ответа', async ({ page }) => {
  let errors = 0;
  await page.route('**/api/editions/p49/chapters/1/audio/q2.wav', (route) =>
    ++errors === 1 ? route.fulfill({ status: 503 }) : route.continue(),
  );
  await page.goto(earPacket.route);
  const card = page.locator('#ear-pack.ready #n001');
  const again = card.locator('[data-retry]');
  await expect(again).toBeVisible();
  await card.locator('[data-option]').first().click();
  await expect(card.locator('.explain').first()).toBeVisible();
  await again.click();
  await expect(card.locator('audio')).toHaveAttribute('src', /^blob:/);
  await expect(again).toBeHidden();
  await expect(card.locator('.message')).toContainText('Верно');
  await expect(card.locator('a[download]')).toHaveAttribute('download', 'p49-01-Q02.wav');
});

test('Карточки · выбранная проба и два комплекта к печати на узком экране', async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => {};
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(earPacket.route + '?cards=056,104');
  const deck = page.locator('#ear-pack.ready');
  await expect(deck.locator('#n056')).toBeVisible();
  await deck.locator('#n056 .solution>summary').click();
  await expect(deck.locator('#n056 .practice audio[src]')).toBeVisible();
  await deck.locator('#teacher summary').click();
  await deck.locator('#print').click();
  await page.emulateMedia({ media: 'print' });
  await expect(deck.locator('article:visible')).toHaveCount(2);
  await expect(deck.locator('.writing:visible')).toHaveCount(2);
  await expect(deck.locator('.practice:visible')).toHaveCount(0);
  await page.emulateMedia({ media: 'screen' });
  await deck.locator('#keys').click();
  await page.emulateMedia({ media: 'print' });
  await expect(deck.locator('.writing:visible')).toHaveCount(0);
  await expect(deck.locator('.paper-answer:visible')).toHaveCount(2);
  await expect(deck.locator('#n104 .paper-answer')).toContainText('вторая и четвёртая');
  await expect(deck.locator('audio:visible')).toHaveCount(0);
  await page.emulateMedia({ media: 'screen' });
  await expect(deck.locator('article:visible')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('Карточки · доступ из практикума, комнаты преподавателя и загрузок без JavaScript', async ({
  browser,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 890 } });
  try {
    for (const source of ['/school/ear/', '/school/teacher/', '/downloads/']) {
      await page.goto(source);
      await expect(page.locator('main a[href="' + earPacket.route + '"]').first()).toBeVisible();
    }
    await page.goto(earPacket.route);
    await expect(page.locator('a[download][href="' + earPacket.file + '"]')).toBeVisible();
    for (const file of [earPacket.sheets, earPacket.answers]) {
      await expect(page.locator('a[download][href="' + file + '"]')).toBeVisible();
    }
    await expect(page.locator('#ear-pack .print-label a')).toHaveCount(earPacket.tasks);
    await expect(page.locator('#ear-pack article:visible')).toHaveCount(earPacket.tasks);
    await expect(page.locator('#ear-pack audio:visible')).toHaveCount(0);
    await page.locator('#n055 .solution>summary').click();
    await expect(page.locator('#n055 .solution .check')).toBeVisible();
  } finally {
    await page.context().close();
  }
});

test('Такт В · крупные пояснения совпадают в карточке и читалке, результат проверки не раскрыт', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'dm.access.v1',
      JSON.stringify({ palette: 'night', size: 'extra', words: true, still: true }),
    ),
  );
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(earPacket.route + '#n093');
  const row = page.locator('#ear-pack.ready #n093');
  const steps = row.locator('.measure ol li');
  await expect(steps).toHaveCount(4);
  await expect(steps.first()).toBeVisible();
  await expect(steps.first()).toContainText('Звучит до малой октавы (C3)');
  await expect(steps.first().locator('p')).toHaveCSS('font-size', '26px');
  await expect(row.locator('.solution .check')).toBeHidden();
  const text = await steps.allTextContents();
  await row.locator('.retry').click();
  await expect(steps.last()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.goto('/read/chtenie-s-lista/?chapter=3&sheet=1');
  const notes = page.locator('.ac-sheet-media .ac-chart > .press-plate .dm-note-steps').first();
  await expect(notes.locator('ol li')).toHaveText(text);
  await notes.getByRole('button', { name: 'По одному шагу' }).click();
  const active = notes.getByRole('status');
  await expect(active).toContainText(text[0]);
  await notes.getByRole('button', { name: 'Вперёд →' }).click();
  await expect(active).toContainText(text[1]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
