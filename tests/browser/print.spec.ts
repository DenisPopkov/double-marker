import { test, expect } from '@playwright/test';
import { lessons } from '../../src/data/lessons';
import { reveal } from './pages';

for (const hand of ['right', 'left'])
  test(
    'печатные листы всех уроков помещаются на A4, ответы раскрываются только для печати · ' + hand,
    async ({ page, browserName }) => {
      test.setTimeout(260_000);
      if (hand === 'left')
        await page.addInitScript(() =>
          localStorage.setItem('dm.school.profile.v1', JSON.stringify({ hand: 'left' })),
        );
      await page.setViewportSize({ width: 688, height: 1030 });
      await page.emulateMedia({ media: 'print' });
      for (const l of lessons) {
        await page.goto(l.href);
        await reveal(page);
        await expect(page.locator('html')).toHaveAttribute('data-dm-hand', hand);
        const status = await page.evaluate(() => {
          const answer = document.querySelector<HTMLDetailsElement>('.quiz details')!;
          const original = answer.open;
          dispatchEvent(new Event('beforeprint'));
          const revealed = answer.open;
          const sheet = document.querySelector<HTMLElement>('article[data-study]')!;
          const figures = [...sheet.querySelectorAll<HTMLElement>('.reading figure:not(.listen)')];
          const stats = {
            title: sheet.querySelector('h1')!.textContent,
            onPage: sheet.scrollHeight <= 1030 && sheet.scrollWidth <= 688,
            readable: !figures.length || figures.some((f) => f.offsetHeight > 40 && f.offsetWidth > 300),
            revealed,
            content: sheet.querySelector('.quiz details p')!.textContent,
          };
          dispatchEvent(new Event('afterprint'));
          return { ...stats, restored: answer.open === original };
        });
        expect(status, l.id).toEqual({
          title: l.title,
          onPage: true,
          readable: true,
          revealed: true,
          content: l.answer,
          restored: true,
        });
        if (browserName === 'chromium') {
          const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
          expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g), l.id).toHaveLength(1);
        }
      }
    },
  );

test('кнопка печати загружает иллюстрацию, сохранённый открытый ответ не закрывается', async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => {
      dispatchEvent(new Event('beforeprint'));
      const shot = document.querySelector<HTMLImageElement>('figure.image img');
      document.documentElement.dataset.printed = String(!!shot?.naturalWidth);
      dispatchEvent(new Event('afterprint'));
    };
  });
  await page.goto('/lessons/hands-05/');
  await page.locator('.quiz summary').click();
  await page.getByRole('button', { name: 'Распечатать урок' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-printed', 'true');
  await expect(page.locator('.quiz details p')).toBeVisible();
});

test('Зеркальный ракурс отмечен на экране и на листе A4. Источник и лицензия остаются видимыми', async ({
  page,
}) => {
  await page.goto('/lessons/hands-06/');
  const gallery = page.locator('.dm-hands');
  await gallery.locator('summary').click();
  await expect(gallery.locator('.dm-mirror')).toBeHidden();
  await gallery.getByRole('button', { name: /Для левшей/ }).click();
  await expect(gallery.locator('.dm-mirror')).toBeVisible();
  await page.reload();
  await page.emulateMedia({ media: 'print' });
  await reveal(page);
  await expect(gallery).toBeHidden();
  const still = page.locator('.hand-print');
  await expect(still.locator('.dm-mirror')).toBeVisible();
  await expect(still.locator('img')).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)');
  await expect(still.locator('a:visible')).toHaveCount(2);
  await expect(still.locator('a').last()).toHaveAttribute(
    'href',
    /^https:\/\/creativecommons\.org\/licenses\//,
  );
});
