import { strict as assert } from 'node:assert';
import { existsSync } from 'node:fs';
import { access, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromium, webkit, type Locator } from '@playwright/test';
import { tools } from './manifest';

const base = pathToFileURL((process.env.COURSE_FOLDER || '.work/courses/preview') + '/');
const alternate =
  process.env.CHROMIUM_PATH ||
  [
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(existsSync);
const selection = process.argv.slice(2);
const slugs = selection.length ? selection : ['first-set', 'all-set'];
assert(slugs.every((s) => ['first-set', 'all-set'].includes(s)));
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(engine === chromium ? { executablePath: alternate } : {});
  try {
    for (const slug of slugs) {
      const root = new URL(slug + '/', base);
      const context = await browser.newContext({
        offline: true,
        reducedMotion: 'reduce',
        locale: 'ru-RU',
        acceptDownloads: true,
      });
      const page = await context.newPage();
      const failures: string[] = [];
      page.on('pageerror', (e) => failures.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') failures.push(m.text());
      });
      context.on('request', (r) => {
        if (/^https?:/.test(r.url())) failures.push('Запрос в сеть ' + r.url());
      });
      page.setDefaultTimeout(18000);
      const go = async (file: string) => {
        const url = new URL(file, root);
        assert(url.href.startsWith(root.href));
        await page.goto(url.href);
        await page.locator('main').first().waitFor();
        assert.equal(await page.evaluate(() => document.characterSet), 'UTF-8');
      };
      async function download(locator: Locator) {
        const [file] = await Promise.all([page.waitForEvent('download'), locator.click()]);
        return { name: file.suggestedFilename(), buffer: await readFile(await file.path()) };
      }
      await go('index.html');
      await page.locator('.dk-brand img').evaluate((el: HTMLImageElement) => el.decode());
      assert.equal(await page.locator('.dk-chips a').count(), Object.keys(tools).length);
      const settings = page.locator('[data-dm-view][aria-haspopup="dialog"]').first();
      await settings.click();
      const dialog = page.locator('.dm-read-settings');
      await dialog.locator('#dm-view-palette').selectOption('night');
      await dialog.locator('#dm-view-text').selectOption('extra');
      await dialog.locator('#dm-view-left').check();
      await dialog.getByText('Готово', { exact: true }).click();
      const ref = slug === 'first-set' ? 'p24' : 'p01';
      assert.equal(await page.locator('html').getAttribute('data-dm-hand'), 'left');
      assert.equal(await page.locator('html').getAttribute('data-dm-palette'), 'night');
      assert.equal(await page.locator('html').getAttribute('data-dm-text'), 'extra');
      for (const name of ['left.pdf', 'left-print.pdf']) {
        assert(await page.locator('a[href="media/' + ref + '/' + name + '"]').count());
      }
      if (slug === 'all-set') {
        assert.equal(await page.locator('.dk-work a').count(), 14);
        assert.equal(await page.locator('.dk-work a[href$="/left.pdf"]').count(), 8);
      }
      const leftLinks = await page.evaluate(() =>
        Array.from(document.links, (a) => a.href).filter(
          (url) => url.startsWith('file:') && /\/left(?:-print)?\.pdf$/.test(url),
        ),
      );
      await settings.click();
      await dialog.locator('#dm-view-reset').click();
      await dialog.locator('#dm-view-left').uncheck();
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('a[href$="/left.pdf"]').count(), 0);
      const files = await page.evaluate(() =>
        Array.from(document.links, (a) => a.href).filter((url) => url.startsWith('file:')),
      );
      for (const href of new Set([...files, ...leftLinks].map((f) => f.split(/[?#]/)[0]))) {
        assert(href.startsWith(root.href));
        await access(new URL(href));
      }
      const input = page.getByRole('searchbox', { name: 'Поиск по названию и главам' });
      await input.fill('Р100 гл. 33');
      const result = page.locator('.dk-match a');
      if (slug === 'all-set') {
        await result.waitFor();
        assert.equal(await result.getAttribute('href'), 'p100.html?chapter=33');
        assert.match(await result.innerText(), /Из комнаты на сцену/);
        await input.fill('Р100 с. 33');
        assert.equal(await result.getAttribute('href'), 'media/p100/book.pdf#page=33');
        await input.fill('Р100 глава 34');
        await page.getByText(/Введите главу от 1 до 33/).waitFor();
      } else {
        await page.getByText('Книга P100 не входит в этот курс.').waitFor();
      }
      assert.equal(await result.count(), 0);
      await input.fill(ref + ' с. 12');
      await settings.click();
      await dialog.locator('#dm-view-left').check();
      await page.keyboard.press('Escape');
      assert.equal(await result.getAttribute('href'), 'media/' + ref + '/left.pdf#page=12');
      await settings.click();
      await dialog.locator('#dm-view-left').uncheck();
      await page.keyboard.press('Escape');
      await page.locator('.dk-match button').click();
      if (slug === 'first-set') {
        for (const button of await page.locator('.dk-steps button').all()) await button.click();
        await page.reload();
        const completed = page.getByRole('link', { name: 'Получить сертификат' });
        await completed.waitFor();
        const progress = await download(page.getByRole('button', { name: 'Скачать JSON' }));
        assert(JSON.stringify(JSON.parse(progress.buffer.toString())).includes('dm.school.programs.v1'));
        await completed.click();
        const cert = await download(page.getByRole('button', { name: 'Скачать PDF ↓' }));
        assert.equal(cert.buffer.subarray(0, 4).toString(), '%PDF');
        await go('score.html');
        const midi = await download(page.getByRole('button', { name: 'MIDI', exact: true }));
        assert.equal(midi.buffer.subarray(0, 4).toString(), 'MThd');
        await page.getByLabel('Импорт партитуры').setInputFiles({ ...midi, mimeType: 'audio/midi' });
        await page.locator('.sc-prompt').waitFor();
        await go('p24.html?chapter=1');
        await page.locator('[data-read-aloud]').click();
        await page.waitForFunction(
          () => document.querySelector<HTMLAudioElement>('.rd-voice audio')!.currentTime > 0.08,
        );
        await page.locator('[data-read-aloud]').click();
        const audio = page.locator('.ac-sound:visible').first();
        await audio.click();
        await page
          .locator('.ac-sound[aria-pressed=true] .sound-mark')
          .filter({ hasText: '■' })
          .first()
          .waitFor();
        await go('p24.html?chapter=7&film=1#video-practice');
        await page.locator('#video-practice video').evaluate((v: HTMLVideoElement) => v.play());
        await page.waitForFunction(
          () => document.querySelector<HTMLVideoElement>('#video-practice video')!.currentTime > 0.1,
        );
        await go('practice.html?book=p24&chapter=7');
        await page.locator('.rp-cell').first().waitFor();
        assert.equal(
          await page.getByRole('combobox', { name: 'Книга', exact: true }).locator('option').count(),
          4,
        );
        await page.getByRole('combobox', { name: 'Отсчёт', exact: true }).selectOption('0');
        await page.getByRole('button', { name: '▶ Играть', exact: true }).click();
        await page.locator('.rp-sign').filter({ hasText: 'Слушайте' }).waitFor();
        if (process.env.COURSE_TOOLS === '1') {
          for (const tool of Object.keys(tools)) {
            await go(tool + '.html' + (tool === 'practice' ? '?book=p24' : ''));
            await page.locator('main h1').first().waitFor();
            await page.evaluate(() => document.fonts.ready);
            for (const width of [1300, 390, 320]) {
              await page.setViewportSize({ width, height: 824 });
              assert(
                await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2),
                tool + ' / ' + width,
              );
            }
          }
        }
      } else {
        const total = await page.evaluate(() => [
          window.coursePack.books.length,
          window.coursePack.chapters,
          window.coursePack.examples,
          window.coursePack.films.length,
        ]);
        assert.deepEqual(total, [100, 1858, 17163, 400]);
        await go('study-101.html');
        await page.locator('[data-speed]').selectOption('0.75');
        await page.locator('[data-begin="1"]').click();
        await page.waitForFunction(() => {
          const v = document.querySelector('video')!;
          return !v.paused && v.currentTime > 3.3;
        });
        await page
          .locator('video')
          .first()
          .evaluate((v: HTMLVideoElement) => v.pause());
        await settings.click();
        await dialog.locator('#dm-view-describe').check();
        await dialog.locator('#dm-view-text').selectOption('extra');
        await page.keyboard.press('Escape');
        assert(await page.locator('.et-notes').evaluate((n: HTMLDetailsElement) => n.open));
        const note = page.locator('.et-notes .et-event-text').first();
        const details = page.locator('[data-dm-score-words]');
        await details.uncheck();
        assert(!(await note.isVisible()));
        await details.check();
        assert(await note.isVisible());
        assert.match((await note.textContent())!, /Длительность/);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
        const answer = Number(await page.locator('[data-answer]').getAttribute('data-answer'));
        await page.locator('[data-option]').nth(answer).click();
        await page.locator('.et-answer p').waitFor();
        await page.locator('[data-mark]').click();
        await page.reload();
        await page.locator('[data-mark][aria-pressed=true]').waitFor();
        await go('p01.html?chapter=3');
        await page.locator('.ac-lesson[data-chapter="3"]').waitFor();
        if (await page.locator('.ac-watch button').isVisible()) await page.locator('.ac-watch button').click();
        if (!(await page.locator('[data-point="6-5"]').count())) await page.locator('.ac-lab-open').click();
        for (const pair of [
          [6, 5],
          [5, 0],
          [4, 7],
          [5, 12],
        ])
          await page.locator('[data-point="' + pair.join('-') + '"]').click();
        await page.locator('.ac-lab-bottom .btn').click();
        await page.getByRole('radio', { name: 'Лад 7' }).check();
        await page.getByRole('button', { name: 'Проверить ответ', exact: true }).click();
        await page.locator('.ac-eval.good').waitFor();
        await go('p100.html?chapter=33');
        await page.locator('.ac-lesson[data-chapter="33"]').waitFor();
        await page.locator('[data-read-aloud]').click();
        await page.waitForFunction(
          () => document.querySelector<HTMLAudioElement>('.rd-voice audio')!.currentTime > 1,
        );
      }
      assert.deepEqual(failures, []);
      await context.close();
      console.log(engine.name(), slug, '· работает без сети');
    }
  } finally {
    await browser.close();
  }
}
