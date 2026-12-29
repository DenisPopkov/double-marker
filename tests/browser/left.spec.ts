import { expect, test, type Page } from '@playwright/test';
async function choose(page: Page, left = true) {
  await page.locator('.stand-entry [data-dm-view]').click();
  await page.locator('#dm-view-left').setChecked(left);
  await expect(page.locator('html')).toHaveAttribute('data-dm-hand', left ? 'left' : 'right');
  await page.locator('.dm-read-settings .btn').click();
}
test('Левша · общая настройка, активные зоны и направление стрелок', async ({ page }) => {
  await page.goto('/read/odna-nota/?chapter=2');
  await expect(page.locator('.ac-visual .board-map').first()).toBeVisible();
  await choose(page);
  await expect(page.locator('.ac-visual .board-map').first()).toHaveCSS(
    'transform',
    'matrix(-1, 0, 0, 1, 0, 0)',
  );
  await expect(page.locator('.reading-actions .file')).toHaveAttribute('href', '/api/editions/p01/left.pdf');
  await page.goto('/chords/am/');
  const hits = page.locator('.dm-hits button');
  await hits.first().click();
  await expect(hits.first()).toHaveAttribute('aria-pressed', 'true');
  expect(
    await hits
      .first()
      .evaluate(
        (el) => el.getBoundingClientRect().x > el.parentElement!.lastElementChild!.getBoundingClientRect().x,
      ),
  ).toBe(true);
  await expect(page.locator('main')).toContainText('Справа шестая струна');
  await page.setViewportSize({ width: 340, height: 760 });
  await page.goto('/challenges/?mode=notes&level=basic&count=5&seed=3671');
  await page.getByRole('button', {name: 'Начать тренировку →'}).click();
  await expect(page.locator('.cg-plate')).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)');
  await page.goto('/tools/chord-finder/');
  const point = (n: number) => page.locator('[data-string="1"][data-fret="' + n + '"]');
  await point(0).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(point(1)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(point(0)).toBeFocused();
  await page.goto('/read/odna-nota/?chapter=3&practice=1');
  await page.locator('[data-point="4-0"]').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-point="4-1"]')).toBeFocused();
  await page.locator('.neck-jump button').last().click();
  await expect.poll(() => page.locator('.neck-viewport').evaluate((n) => n.scrollLeft)).toBeLessThan(-30);
});
test('Левша · текст, ручные пометки, проверка задания и возврат к исходнику', async ({ page }) => {
  await page.goto('/read/znaki-v-tabah/?chapter=6');
  const passage = page.locator('[data-passage="intro"]');
  await expect(passage).toContainText('правой рукой');
  await choose(page);
  await expect(passage).toContainText('левой рукой');
  await passage.scrollIntoViewIfNeeded();
  await passage.evaluate((el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT),
      r = document.createRange(),
      a = el.textContent!.indexOf('левой рукой'),
      b = a + 'левой рукой'.length;
    let n = 0;
    for (let node = w.nextNode(); node; node = w.nextNode()) {
      const j = n + node.textContent!.length;
      if (n <= a && a < j) r.setStart(node, a - n);
      if (n < b && b <= j) {
        r.setEnd(node, b - n);
        break;
      }
      n = j;
    }
    const sel = getSelection()!;
    sel.removeAllRanges();
    sel.addRange(r);
  });
  await page.locator('.ac-intro').getByRole('button', { name: 'Зелёный', exact: true }).click();
  await expect(passage.locator('mark')).toHaveText('левой рукой');
  await choose(page, false);
  await expect(passage.locator('mark')).toHaveText('правой рукой');
  await choose(page);
  await page.goto('/read/sozdanie-solo/?chapter=14&task=1');
  await expect(page.locator('.ac-quiz h3')).toContainText('легато левши');
  await page.locator('.ac-quiz label').filter({ hasText: 'Палец правой руки' }).click();
  await page.locator('.ac-quiz .quiz-actions .btn').first().click();
  await expect(page.locator('.ac-eval.good')).toBeVisible();
  await page.goto('/read/ustroystvo-gitary/?chapter=1&sheet=1');
  await expect(page.locator('svg[data-reversed]').first()).toHaveAttribute(
    'aria-label',
    /вала справа.+закрепляется слева/,
  );
});
test('Левша · каталог изданий и две независимые копии одной книги в автономной полке', async ({
  page,
  context,
}) => {
  await page.goto('/downloads/#left-handed');
  const section = page.locator('#left-handed');
  await section.locator('input').fill('Р 50');
  await expect(section.locator('.dm-left-choice:visible a')).toHaveCount(2);
  await section.locator('.dm-left-packs summary').click();
  await expect(section.locator('.dm-left-packs a:visible')).toHaveCount(8);
  await page.goto('/packs/hands/');
  await choose(page);
  await expect(page.locator('a[data-pdf]')).toHaveAttribute('href', '/api/editions/hands/left.pdf');
  await page.goto('/school/offline/');
  const action = (name: string) => page.getByRole('button', { name, exact: true });
  await action('Подготовить приложение').click();
  await expect(page.locator('.of-banner')).toContainText('Приложение готово', { timeout: 20000 });
  const pass = 'Локальная учебная полка ' + Date.now();
  await page.getByLabel('Локальный пароль').fill(pass);
  await page.getByLabel('Повторите пароль').fill(pass);
  await action('Создать полку').click();
  await expect(action('Закрыть полку')).toBeVisible();
  const select = page.getByRole('combobox', { name: 'Издание', exact: true });
  await select.selectOption('p50-1');
  const material = page.getByRole('combobox', { name: 'Материал', exact: true });
  await expect(material).toHaveValue('book-left');
  await action('На полку').click();
  await expect(page.locator('.of-item')).toHaveCount(1);
  await choose(page, false);
  await expect(material).toHaveValue('book');
  await action('На полку').click();
  await expect(page.locator('.of-item')).toHaveCount(2);
  await action('Закрыть полку').click();
  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByLabel('Локальный пароль').fill(pass);
    await action('Открыть полку').click();
    const side = page.locator('.of-item').filter({ hasText: 'для левшей' });
    await side.getByRole('button', { name: 'Читать' }).click();
    await expect(page.locator('.of-sheet canvas')).toHaveAttribute('data-page', '1', { timeout: 15000 });
  } finally {
    await context.setOffline(false);
  }
});
