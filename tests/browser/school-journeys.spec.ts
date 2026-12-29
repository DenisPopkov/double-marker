import { test, expect, type Page } from '@playwright/test';
import { bookForProduct } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';

async function lesson(page: Page, id: string) {
  await page.goto(readPath(bookForProduct(id)!) + '?chapter=1');
  await page.locator('.dm-book-tools').getByText('Заняться практикой', { exact: true }).click();
}
const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const select = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true });

test('Продолжить занятие открывает видео, аудиокнигу и последнюю страницу PDF без автозапуска', async ({
  page,
}) => {
  const resume = async (href: string) => {
    await page.goto('/');
    const link = page.locator('[data-home-action]');
    await expect(link).toHaveAttribute('href', href);
    await link.click();
  };
  const movie = '/read/polifoniya/?chapter=18&film=1#video-practice';
  await page.goto(movie);
  await expect(page.locator('#video-practice[open] video')).toBeInViewport();
  await resume(movie);
  const video = page.locator('#video-practice[open] video');
  await expect(video).toBeInViewport();
  await expect(video).toHaveJSProperty('paused', true);
  await page.locator('#video-practice summary').click();
  await expect(page.locator('#video-practice')).toHaveJSProperty('open', false);
  await resume('/read/polifoniya/?chapter=18');
  await expect(page.locator('#video-practice')).toHaveJSProperty('open', false);
  const voice = '/read/intervaly/?chapter=1&listen=1#audiobook';
  await page.goto(voice);
  await expect(page.locator('#rd-listen-more')).toBeVisible();
  await resume(voice);
  await expect(page.locator('#rd-listen-more')).toBeVisible();
  await expect(page.locator('#audiobook audio')).toHaveJSProperty('paused', true);
  await page.goto('/read/intervaly/?view=print&paper=3');
  const menu = page.getByLabel('Перейти к странице', { exact: true });
  await expect(menu).toHaveValue('2');
  await menu.selectOption('21');
  await expect(menu).toHaveValue('21');
  await resume('/read/intervaly/?view=print&paper=22');
  await expect(menu).toHaveValue('21');
});

test('Из открытой главы к объяснению, примеру и первой практике без аккаунта', async ({ page }) => {
  await lesson(page, 'p02');
  await page.getByRole('link', { name: 'Спросить по главе ↗', exact: true }).click();
  await expect(page.locator('.co-result')).toContainText('гл. 1');
  const short = await page.locator('.co-answer').innerText();
  await action(page, 'Покажи пример').click();
  await expect(action(page, 'Пример')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.co-answer')).not.toHaveText(short);
  await select(page, 'Где искать').selectOption('');
  await action(page, 'Как держать медиатор?').click();
  await page.getByRole('link', { name: 'Открыть практику ↗', exact: true }).click();
  await expect(page.locator('.i15')).toBeVisible();
});

test('На офлайн-полке выбрана книга из читалки, ссылка открывается после отключения сети', async ({
  page,
  context,
}) => {
  await lesson(page, 'p02');
  await page.getByRole('link', { name: 'Сохранить без сети ↗', exact: true }).click();
  await expect(select(page, 'Издание')).toHaveValue(/^p02-/);
  await action(page, 'Подготовить приложение').click();
  await expect(page.locator('.of-banner')).toContainText('Приложение готово', { timeout: 20000 });
  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.of-banner')).toContainText('Без сети');
    await expect(page.getByLabel('Локальный пароль')).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test('Открыть свой стиль из P24, перейти к металу и очистить поиск без ложных результатов', async ({
  page,
}) => {
  await lesson(page, 'p24');
  await page.getByRole('link', { name: 'Игра с группой ↗', exact: true }).click();
  await expect(select(page, 'Стиль')).toHaveValue('acoustic');
  await expect(page.locator('.bn-bars')).toBeVisible();
  await select(page, 'Стиль').selectOption('metal');
  await expect(page.locator('.rp-top .dm-tag')).toContainText('Метал');
  await expect(page.locator('.bn-bars')).toBeVisible();
  await page.locator('.bn-picker input[type=search]').fill('ничего не найдётся');
  await expect(page.locator('.rp-top')).toHaveCount(0);
  await action(page, 'Сбросить фильтры').click();
  await expect(page.locator('.bn-bars')).toBeVisible();
  await expect(page.locator('.rp-top .dm-tag')).toContainText('Акустика');
});

for (const [book, tracks, title] of [
  ['p45', 4, 'Два движения навстречу'],
  ['p46', 8, 'Переулок'],
] as const) {
  test('Дорожки из книги сразу в микшер · ' + book, async ({ page }) => {
    await lesson(page, book);
    await page.getByRole('link', { name: 'Моя студия ↗', exact: true }).click();
    await expect(page.locator('.st-nav h2')).toContainText(title);
    await expect(page.locator('.bn-strip .bn-label')).toHaveCount(tracks);
    await expect(action(page, book.toUpperCase() + ' · ' + title)).toHaveAttribute('aria-pressed', 'true');
  });
}

test('Черновик микса можно редактировать во время обрыва сети', async ({ page, context }) => {
  await page.goto('/school/studio/');
  await action(page, 'С чистого такта').click();
  const title = page.getByLabel('Название', { exact: true });
  await title.fill('Версия ученика');
  await context.setOffline(true);
  try {
    await expect(title).toHaveValue('Версия ученика');
    await title.fill('Версия без сети');
    await action(page, 'A3').click();
    await expect(page.locator('.st-line summary')).toContainText('A3:4');
  } finally {
    await context.setOffline(false);
  }
  await expect(title).toHaveValue('Версия без сети');
  await expect(page.locator('.st-line summary')).toContainText('A3:4');
  await expect(page.locator('.st-page [role=alert]')).toHaveCount(0);
});
