import { chromium } from '@playwright/test';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { ready, reveal, routes, schoolScreens } from '../tests/browser/pages';
import sharp from 'sharp';
import { serveLibrary } from '../tests/support/library';
import { buildGallery } from './audit-gallery';
const stage = 'after',
  port = 4377;
const server = await serveLibrary(port);
try {
  const origin = 'http://127.0.0.1:' + port;
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH ||
      [
        '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      ].find(existsSync),
  });
  const dir = 'docs/audit/' + stage;
  await mkdir(dir, { recursive: true });
  const errors: string[] = [];
  const results: unknown[] = [];
  let idx = 0;
  const list = [...new Set([...routes, ...schoolScreens.keys()])].flatMap((route) =>
    ['desktop', 'mobile'].map((fmt) => ({ route, fmt })),
  );
  await Promise.all(
    Array.from({ length: 2 }, async () => {
      while (idx < list.length) {
        const { route, fmt } = list[idx++];
        const width = fmt === 'desktop' ? 1440 : 393;
        const page = await browser.newPage({
          baseURL: origin,
          viewport: { width, height: width === 1440 ? 900 : 852 },
          deviceScaleFactor: 1,
          isMobile: width < 760,
          hasTouch: width < 760,
          locale: 'ru-RU',
          reducedMotion: 'reduce',
        });
        let file =
          fmt +
          '-' +
          (route === '/'
            ? 'home'
            : route.slice(1).replace(/\/$/, '').replaceAll('/', '-').replace('.html', '')) +
          '.webp';
        try {
          await page.route('**/*', (r) =>
            new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
          );
          page.on('pageerror', (e) => errors.push(file + ' ' + e.message));
          const response = await page.goto(route, { waitUntil: 'load' });
          if (response?.status() !== (route === '/404.html' ? 404 : 200))
            throw Error('HTTP ' + response?.status() + ' · ' + route);
          // The picker is the first screen on small devices. A case appears after a choice.
          const target = route === '/school/doctor/' ? '.dr-picker .dr-item' : schoolScreens.get(route);
          if (target) await page.locator(target).first().waitFor({ state: 'visible' });
          await ready(page);
          if (route.startsWith('/programs/')) await page.waitForSelector('h1');
          await reveal(page);
          if (route.startsWith('/read/')) await page.waitForSelector('.ac-lesson', { timeout: 5000 });
          await ready(page);
          const info = await page.evaluate(() => ({
            title: document.title,
            height: document.documentElement.scrollHeight,
            fullWidth: document.documentElement.scrollWidth,
            heading: document.querySelector('h1')?.innerText,
            description: document.querySelector('meta[name="description"]')?.getAttribute('content'),
            cta: [...document.querySelectorAll('main a, main button')]
              .filter((e) => (e as HTMLElement).offsetWidth)
              .slice(0, 4)
              .map((e) => e.textContent?.trim().replace(/\s+/g, ' ').slice(0, 58)),
          }));
          if (info.fullWidth > width + 1) errors.push(file + ' width ' + info.fullWidth);
          const buf = await page.screenshot({
            fullPage: true,
            type: 'jpeg',
            quality: 94,
            animations: 'disabled',
            caret: 'hide',
          });
          // The long phone catalogue exceeds the WebP height limit.
          const shot = sharp(buf);
          const actual = await shot.metadata();
          if (actual.height > 16383) file = file.replace(/\.webp$/, '.jpg');
          const result = await (
            file.endsWith('.jpg') ? shot.jpeg({ quality: 85 }) : shot.webp({ quality: 82, effort: 2 })
          ).toFile(dir + '/' + file);
          results.push({ route, fmt, file, width, resultHeight: result.height, ...info });
          console.log(file, result.width, result.height);
        } catch (e) {
          console.log(String(e));
          errors.push(file + ' ' + String(e));
        } finally {
          await page.close();
        }
      }
    }),
  );
  await browser.close();
  await writeFile('docs/audit/after.json', JSON.stringify({ results, errors }, null, 2));
  console.log(results.length, errors);
  if (errors.length) process.exitCode = 1;
  else await buildGallery();
} finally {
  await server.close();
}
