import { expect, test } from '@playwright/test';
import { allLessons, videoLessons } from '../../src/data/studies';

test('Уроки по книгам · вход, повтор части, разбор ответа и прогресс', async ({ page }) => {
  const l = videoLessons[0];
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/lessons/?topic=p49');
  await expect(page.locator('[data-entry]:visible')).toHaveCount(8);
  await page.locator('[data-entry=practice-101] a').click();
  await expect(page.locator('[data-etude] h1 span:visible')).toHaveText(l.title);
  const video = page.locator('.etude video');
  await expect(video).toHaveAttribute('preload', 'none');
  await page.locator('[data-speed]').selectOption('0.75');
  await page.locator('[data-begin="1"]').click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(3.4);
  await expect(video).toHaveJSProperty('playbackRate', 0.75);
  await page.locator('[data-loop]').selectOption('b');
  await page.waitForFunction(() => document.querySelector('video')!.currentTime > 9.25);
  await page.waitForFunction(() => document.querySelector('video')!.currentTime < 8.85);
  await video.evaluate((v: HTMLVideoElement) => v.pause());
  expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(6.6);
  await page.locator('.et-notes summary').click();
  await expect(page.locator('.et-notes li')).toHaveCount(7);
  await page.locator('.et-notes li button').nth(1).click();
  await expect(page.locator('[data-loop]')).toHaveValue('a');
  await expect(page.locator('.et-live')).toHaveText('Пауза');
  await video.evaluate((v: HTMLVideoElement) => v.pause());
  await page
    .locator('[data-option]')
    .nth((l.answerIndex + 1) % 3)
    .click();
  await expect(page.locator('.et-feedback')).toContainText('ещё раз');
  await page.locator('[data-option]').nth(l.answerIndex).click();
  await expect(page.locator('.et-answer p')).toHaveText(l.answer);
  await page.locator('[data-mark]').click();
  await page.reload();
  await expect(page.locator('[data-mark]')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/lessons/?status=done');
  await expect(page.locator('[data-entry]:visible')).toHaveAttribute('data-entry', l.id);
  await expect(page.locator('[data-resume]')).toHaveAttribute('href', /practice-102\/$/);
  await page.locator('[data-reset]').click();
  await expect(page.locator('[data-entry]:visible')).toHaveCount(allLessons.length);
  await page.locator('[data-topic-select]').selectOption('video');
  await expect(page.locator('[data-entry]:visible')).toHaveCount(videoLessons.length);
  await page.locator('#lesson-search').fill('урок 101');
  await expect(page.locator('[data-entry]:visible')).toHaveAttribute('data-entry', l.id);
  expect(errors).toEqual([]);
});
test('Уроки по книгам · каждая страница содержит обе строки, задание и ответ без скриптов', async ({
  page,
}) => {
  test.setTimeout(160000);
  await page.goto('/lessons/');
  const links = await page
    .locator('[data-entry^="practice-"] a')
    .evaluateAll((nodes) => nodes.map((el) => el.getAttribute('href')));
  expect(links).toEqual(videoLessons.map((l) => l.href));
  for (let i = 0; i < links.length; i += 8) {
    const pages = await page.evaluate(
      async (items) =>
        Promise.all(
          items.map(async (link) => {
            const doc = new DOMParser().parseFromString(await (await fetch(link!)).text(), 'text/html');
            const text = (s: string) => doc.querySelector(s)?.textContent;
            return [
              text('h1 span:not([hidden])'),
              text('.et-read>p'),
              text('.et-quiz h2'),
              text('.et-answer p'),
              doc.querySelector('video')?.getAttribute('src'),
              doc.querySelectorAll('.et-notes section').length,
              doc.querySelectorAll('#practice li').length,
            ];
          }),
        ),
      links.slice(i, i + 8),
    );
    expect(pages).toEqual(
      videoLessons.slice(i, i + 8).map((l) => [l.title, l.text, l.question, l.answer, l.video, 2, 2]),
    );
  }
});

test('Сначала на слух или с листа, затем сверка с записью', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/lessons/practice-476/');
  await page.locator('[data-ear]').click();
  await expect(page.locator('.et-lead')).toBeHidden();
  await expect(page.locator('[data-etude] h1 span:visible')).toHaveText('Два такта на слух');
  await expect(page.locator('.et-quiz')).toBeHidden();
  await expect(page.locator('.et-read')).toBeHidden();
  await expect(page.locator('.etude video')).toBeHidden();
  await page.locator('#et-guess').fill('Такт А — на слух');
  await page.locator('[data-begin="2"]').click();
  await page.waitForFunction(() => {
    const v = document.querySelector('video')!;
    return !v.paused && v.currentTime > 2;
  });
  await expect(page.locator('.et-live')).toHaveText('Такт Б');
  await page.locator('.et-mask [data-ear-play]').click();
  await expect(page.locator('.etude video')).toHaveJSProperty('paused', true);
  await page.locator('[data-ear-reveal]').click();
  await expect(page.locator('.et-notes li').first()).toBeVisible();
  await expect(page.locator('.et-draft p')).toHaveText('Такт А — на слух');
  await page.goto('/lessons/practice-477/');
  await expect(page.locator('.et-sight svg:visible')).toHaveCount(2);
  await expect(page.locator('.et-sight')).not.toContainText('TAB');
  await expect(page.locator('.etude video')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThan(2);
  await page.locator('.et-modes [data-mode=video]').click();
  await expect(page.locator('.etude video')).toBeVisible();
  await expect(page.locator('.et-quiz')).toBeVisible();
});
