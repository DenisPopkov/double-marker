import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const path = '/school/glossary/';
const word = (page: Page, id: string) => page.locator('[data-gloss="' + id + '"]');
const speech = (p: Page) => p.locator('.gl-voice button');
const isPlaying = (p: Page) =>
  p.locator('.gl-voice audio').evaluate((a: HTMLAudioElement) => !a.paused && a.currentTime > 0);
async function ready(page: Page) {
  await page.locator('.gl-query input:enabled').waitFor();
}
test('Словарь · переходы, произношение по запросу, тон и аудиопример не играют одновременно', async ({
  page,
}) => {
  const issues: string[] = [],
    requests: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/terms/')) requests.push(r.url());
  });
  page.on('pageerror', (e) => issues.push(e.message));
  await page.goto(path);
  await ready(page);
  await expect(word(page, 'octave')).toBeVisible();
  expect(requests).toHaveLength(0);
  const q = page.getByRole('searchbox', { name: 'Термин или обозначение' });
  await q.fill('hammer-on');
  await expect(word(page, 'hammer')).toBeVisible();
  await q.press('Enter');
  await expect(page).toHaveURL(/word=hammer/);
  await page.getByRole('link', { name: 'Легато →' }).click();
  await expect(word(page, 'legato')).toBeVisible();
  await page.goBack();
  await expect(word(page, 'hammer')).toBeVisible();
  await expect(q).toHaveValue('hammer-on');
  await q.fill('минимальнонесуществующий');
  await expect(page.locator('.gl-missing')).toContainText('Совпадений нет');
  await page.getByRole('button', { name: 'Ко всем статьям' }).click();
  await q.fill('♯');
  await expect(word(page, 'sharp')).toBeVisible();
  await page.getByRole('combobox', { name: 'Темп речи' }).selectOption('0.75');
  await speech(page).click();
  await expect.poll(() => isPlaying(page)).toBe(true);
  expect(requests[0]).toMatch(/\/terms\/sharp\.mp3$/);
  expect(await page.locator('.gl-voice audio').evaluate((a: HTMLAudioElement) => a.playbackRate)).toBe(0.75);
  await speech(page).click();
  await expect.poll(() => isPlaying(page)).toBe(false);
  await speech(page).click();
  await expect.poll(() => isPlaying(page)).toBe(true);
  await page.locator('[data-sample=tone]').click();
  await expect.poll(() => isPlaying(page)).toBe(false);
  await expect(page.locator('[data-sample=tone]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.gl-examples button').first().click();
  await expect(page.locator('.gl-examples button').first()).toHaveAccessibleName(/^Остановить/);
  await expect(page.locator('[data-sample=tone]')).toHaveAttribute('aria-pressed', 'false');
  await speech(page).click();
  await expect(page.locator('.gl-examples button').first()).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => isPlaying(page)).toBe(true);
  await q.fill('palm mute');
  await expect(word(page, 'palm-mute')).toBeVisible();
  await expect.poll(() => isPlaying(page)).toBe(false);
  expect(issues).toEqual([]);
});
test('Словарь · мобильный список, избранное, переход в читалку и обработка неизвестного адреса', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(path + '?word=chorus-effect');
  await ready(page);
  await expect(word(page, 'chorus-effect')).toBeVisible();
  await page.locator('.gl-save').click();
  await page.reload();
  await ready(page);
  await expect(page.locator('.gl-stars')).toContainText('1');
  await page.locator('.gl-mobile select').selectOption('К');
  await page.locator('.gl-toggle-list').click();
  await page.getByRole('link', { name: 'Каподастр', exact: true }).first().click();
  await expect(word(page, 'capo')).toBeVisible();
  await expect(page.locator('#gl-matches')).toBeHidden();
  await page.locator('.gl-save').click();
  await page.locator('.gl-stars').click();
  await expect(page.locator('.gl-count')).toContainText('2 статьи');
  await page.locator('.gl-save').click();
  await expect(word(page, 'chorus-effect')).toBeVisible();
  await page.locator('.gl-book h3 a').click();
  await expect(page.locator('.ac-lesson')).toHaveAttribute('data-chapter', '16');
  await page.goto(path + '?word=unknown');
  await ready(page);
  await expect(page.locator('h2')).toHaveText('Такой статьи нет');
  await page.getByRole('button', { name: 'Ко всем статьям' }).click();
  await expect(word(page, 'octave')).toBeVisible();
  await page.setViewportSize({ width: 1320, height: 860 });
  const axe = await new AxeBuilder({ page })
    .include('.gl-app')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(axe.violations.map((x) => [x.id, x.nodes[0].target, x.nodes[0].failureSummary])).toEqual([]);
});
test('Словарь доступен из помощника, указателя энциклопедии и общего поиска', async ({ page }) => {
  await page.goto('/school/coach/');
  await page.getByRole('button', { name: 'Как держать медиатор?' }).click();
  await page.getByRole('button', { name: 'Слушать пример', exact: true }).click();
  await page.locator('.dm-hint-speech button').click();
  await expect(page.locator('.dm-hint-speech button')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Статья и упражнения ↗' }).click();
  await expect(word(page, 'pick')).toBeVisible();
  await page.goto('/read/entsiklopediya-gitarista/?chapter=10#guide');
  await page.locator('.library-map summary').click();
  await page.locator('.library-map input').fill('Лад');
  await page.getByRole('link', { name: 'Словарь · Лад', exact: true }).click();
  await expect(word(page, 'mode')).toBeVisible();
  await page.goto('/search/?q=XLR');
  await page.locator('.find-words a[data-other]:visible').first().click();
  await expect(word(page, 'xlr')).toBeVisible();
  await page.goto('/search/?q=' + encodeURIComponent('♭'));
  await page.locator('.find-words a[data-other]:visible').first().click();
  await expect(word(page, 'flat')).toBeVisible();
});
