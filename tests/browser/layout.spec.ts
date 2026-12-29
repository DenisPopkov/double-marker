import { techniqueLessons } from '../../src/school/hands/lessons';
import { handbook, collection } from '../../src/lib/english';
import { studySources } from '../../server/school/english';
import { sources as reports } from '../../server/school/history';
import { leftFiles } from '../../src/school/orientation/editions';
import { shots, sessions, license } from '../../src/school/hands/scenes';
import { courseRoot, courseUrl, courseChecksums } from '../../src/lib/courses';
import { academySets, setLink } from '../../src/data/academy-sets';
import { stat, readFile } from 'node:fs/promises';
import { earPacket } from '../../src/data/ear-packet';
import { dayPage, monthFile } from '../../src/data/month-book';
import { bookForProduct, editions, sku } from '../../src/data/catalog';
import { readPath } from '../../src/data/presentation';
import { bookPhoto, calendarPhoto, fieldLesson, photoInfo } from '../../src/data/field';
import { handPhotos, handVideos } from '../../src/school/hand-photos';
import { stringSources } from '../../src/school/string-sources';
import { sourceLinks } from '../../src/school/sound-course';
import { doctorCases } from '../../server/school/doctor-data';
import { references } from '../../server/press/series/sources';
import { schoolIndex } from '../../src/school/directory';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { routes, viewports, ready, reveal, paceReading, schoolScreens, checkFileLink } from './pages';

for (const [width, height] of viewports) {
  test.describe(width + '×' + height, () => {
    test.use({ viewport: { width, height }, isMobile: width < 760, hasTouch: width <= 768 });
    test(routes.length + ' страниц, заголовки, изображения и ширина документа', async ({ page }) => {
      test.setTimeout(370_000);
      const issues: string[] = [];
      page.on('pageerror', (e) => issues.push(page.url() + ' ' + e.message));
      page.on('request', (r) => {
        if (
          r.url().startsWith('http') &&
          !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(r.url()).hostname)
        )
          issues.push('External ' + r.url());
        if (
          /^\/api\/(?:access|library|orders|purchases|quote|gifts|events|school\/sync)(?:[/?]|$)/.test(
            new URL(r.url()).pathname,
          )
        )
          issues.push('Лишний запрос ' + r.url());
      });
      page.on('response', (r) => {
        if (r.status() >= 400 && !r.url().includes('404.html'))
          issues.push('HTTP ' + r.status() + ' ' + r.url());
      });
      for (const route of routes) {
        await paceReading(route, test.info().config.workers);
        const res = await page.goto(route, { waitUntil: 'load' });
        expect([200, ...(route === '/404.html' ? [404] : [])]).toContain(res?.status());
        await ready(page);
        if (['/', '/gear/', '/lessons/', '/packs/'].includes(route)) await reveal(page);
        const problems = await page.evaluate((w) => {
          const out: string[] = [];
          const doc = document.documentElement;
          if (
            document.querySelector(
              'a[href^="/cart/"],a[href^="/checkout/"],a[href^="/shop/"],a[href^="/order/"],[data-guarded],[data-gated-by],[data-buy-pack],[data-buy-edition],[data-price-id],input[type=email]',
            )
          )
            out.push('Остались элементы магазина');
          if (/₽|восстановить покупк|положить в корзину|перейти к оплате/i.test(document.body.innerText))
            out.push('Остались цены или оформление заказа');
          if (document.querySelectorAll('h1').length !== 1) out.push('h1 count');
          if (doc.lang !== (location.pathname.startsWith('/en/') ? 'en' : 'ru')) out.push('locale');
          if (doc.scrollWidth > doc.clientWidth + 1 || doc.clientWidth > w + 1)
            out.push('body=' + doc.scrollWidth + '/' + doc.clientWidth);
          const elements = [
            ...document.querySelectorAll<HTMLElement>(
              'h1,h2,h3, .mast-row, .footer-main, .lead, .headline, .btn, [data-path], .lesson, .display, .intro-tag, .intro-copy, .dm-reader-layout,.mast-tools,.meta,.heading,.nav-row,.reading,.intro,.lineup,.print,.checkline,.ticket,.toolbar,.actions, .topbar, .neighbours,.article,.quiz,.lead,.neighbours strong,[data-entry],.stamp',
            ),
          ];
          for (const el of elements) {
            const r = el.getBoundingClientRect();
            if (r.width <= 0 || el.matches('.sr-only') || el.closest('dialog:not([open])')) continue;
            if (r.left < -1 || r.right > doc.clientWidth + 1)
              out.push(
                el.tagName +
                  '.' +
                  el.className +
                  ' overflows ' +
                  Math.round(r.left) +
                  '..' +
                  Math.round(r.right),
              );
            if (el.matches('h1,h2,h3,.intro-copy,.lead,.btn') && !el.closest('.poster')) {
              const range = document.createRange();
              range.selectNodeContents(el);
              for (const rect of range.getClientRects())
                if (rect.left < -1 || rect.right > doc.clientWidth + 1) {
                  out.push('Text: ' + el.textContent?.trim().slice(0, 32));
                  break;
                }
            }
          }
          for (const img of document.images)
            if (img.complete && !img.naturalWidth) out.push('Broken image ' + img.src);
          const mast = document.querySelector('.mast-row')!.getBoundingClientRect();
          for (const el of document.querySelectorAll('.mast-tools, .mast .identity, .mast nav')) {
            const r = el.getBoundingClientRect();
            if (r.height > 0 && (r.top < mast.top - 1 || r.bottom > mast.bottom + 1))
              out.push('Nav height ' + r.height);
          }
          return out;
        }, width);
        for (const issue of problems) issues.push(route + ' ' + issue);
      }
      expect(issues).toEqual([]);
    });
  });
}

test('локальные ссылки и якоря', async ({ page, baseURL }) => {
  test.setTimeout(450_000);
  const request = page.request;
  const anchorTargets = new Map<string, string[]>();
  const links = new Set<string>();
  const movies = new Map<string, string>();
  const ids = new Map<string, Set<string>>();
  const found = new Set([...routes, ...schoolIndex.map((s) => s.href)]);
  const approvedMedia = new Set(
    [...handPhotos, ...handVideos].flatMap((item) => [
      new URL(item.source).href,
      new URL(item.licenseUrl).href,
    ]),
  );
  const fieldCredits = new Set(
    [...Object.values(fieldLesson), ...Object.values(calendarPhoto), ...Object.values(bookPhoto)].flatMap(
      (code) => {
        const image = photoInfo(code);
        return [new URL(image.href).href, new URL(image.terms).href];
      },
    ),
  );
  const manuals = new Set(
    Object.values(references)
      .flat()
      .map(([, href]) => new URL(href).href),
  );
  const schoolSources = new Map<string, Set<string>>([
    ['/books/changes/', reports],
    ['/en/programs/roots-set/', studySources],
    ['/en/programs/', new Set([handbook, collection])],
    [
      '/downloads/',
      new Set([
        'https://github.com/DenisPopkov/double-marker/releases/download/workbooks-3/DoubleMarker-Left.zip',
      ]),
    ],
    [
      '/school/hands/',
      new Set([
        license,
        ...shots.map((s) => s.source),
        ...sessions.map((s) => s.reference),
        ...techniqueLessons.flatMap((l) => [l.url, 'https://denispopkov.github.io/double-marker' + l.frames]),
      ]),
    ],
    [
      '/school/courses/',
      new Set([...academySets.map((s) => courseUrl(s.id)), courseRoot + 'programs.csv', courseChecksums]),
    ],
    ...academySets.map((s) => [setLink(s.id), new Set([courseUrl(s.id)])] as [string, Set<string>]),
    ['/school/chain/', new Set([photoInfo('jack').href, photoInfo('jack').terms])],
    ['/school/score/', new Set(['https://github.com/CoderLine/alphaTab/tree/v1.9.0'])],
    [
      '/school/device/',
      new Set([
        'https://support.apple.com/en-us/102390',
        'https://support.apple.com/ru-ru/guide/iphone/iphea86e5236/ios',
        'https://support.google.com/chrome/answer/9658361?hl=ru&co=GENIE.Platform%3DAndroid',
      ]),
    ],
    ['/school/strings/', new Set<string>(Object.values(stringSources))],
    ['/school/sound/', new Set<string>(Object.values(sourceLinks).map(([, href]) => new URL(href).href))],
    [
      '/school/doctor/',
      new Set<string>(
        doctorCases.flatMap((item) => (item.reference ? [new URL(item.reference.href).href] : [])),
      ),
    ],
  ]);
  const origin = new URL(baseURL!).origin;
  const checked = new Set<string>();
  for (const route of found) {
    await paceReading(route, test.info().config.workers);
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(route === '/404.html' ? 404 : 200);
    const waitFor =
      route === '/school/doctor/'
        ? '.dr-picker'
        : (schoolScreens.get(route) ??
          (route === '/programs/'
            ? '.pr-index'
            : route.startsWith('/read/')
              ? '.ac-files a[href*="film=1"]'
              : undefined));
    if (waitFor) await page.locator(waitFor).first().waitFor({ state: 'visible' });
    if (route.startsWith('/school/') || route.startsWith('/programs/') || route.startsWith('/read/'))
      await ready(page);
    const data = await page.evaluate(() => ({
      links: [...document.querySelectorAll<HTMLAnchorElement>('a[href]')].map((a) => a.href),
      ids: [...document.querySelectorAll('[id]')].map((el) => el.id),
    }));
    ids.set(route, new Set(data.ids));
    expect(new Set(data.ids).size, 'duplicate id in ' + route).toBe(data.ids.length);
    for (const url of data.links) {
      const dest = new URL(url);
      if (
        route === earPacket.route &&
        url.startsWith('https://denispopkov.github.io/double-marker' + route + '#n')
      ) {
        expect(dest.hash).toMatch(/^#n[0-9]{3}$/);
        expect(data.ids).toContain(dest.hash.slice(1));
        continue;
      }
      if (route === earPacket.route && dest.protocol === 'blob:') {
        expect(dest.origin).toBe(origin);
        const row = page.locator('#ear-pack .recording').filter({
          has: page.locator('a[download][href="' + url + '"]'),
        });
        const [file] = await Promise.all([page.waitForEvent('download'), row.locator('a[download]').click()]);
        expect(file.suggestedFilename()).toMatch(/^p\d+-\d+-[QB]\d+(-click)?\.wav$/);
        const path = await file.path();
        expect((await readFile(path!)).toString('ascii', 0, 4)).toBe('RIFF');
        await file.delete();
        continue;
      }
      if (
        route.startsWith('/en/programs/') &&
        url.startsWith('https://denispopkov.github.io/double-marker' + route + '#')
      ) {
        expect(data.ids).toContain(dest.hash.slice(1));
        continue;
      }
      if (
        schoolSources.get(route)?.has(url) ||
        ((route.startsWith('/lessons/') || route.startsWith('/read/') || route === '/school/month/') &&
          fieldCredits.has(url)) ||
        ((route.startsWith('/lessons/') ||
          route.startsWith('/read/') ||
          route === '/school/doctor/' ||
          route === '/school/month/') &&
          approvedMedia.has(url)) ||
        ((route.startsWith('/read/') || route.startsWith('/lessons/practice-')) && manuals.has(url))
      ) {
        expect(dest.protocol).toBe('https:');
        continue;
      }
      if (['rutube.ru', 'www.youtube.com'].includes(dest.hostname) && route.startsWith('/read/')) {
        expect(dest.protocol).toBe('https:');
        continue;
      }
      if (dest.protocol === 'mailto:' || dest.protocol === 'tel:') continue;
      // Every page yields absolute hrefs. Apply the page-specific exceptions above
      // first, then check each distinct URL (including query and fragment) once.
      if (checked.has(url)) continue;
      checked.add(url);
      expect(dest.origin, route + ' → ' + url).toEqual(origin);
      expect(url.endsWith('#'), route + ' → ' + url).toBeFalsy();
      links.add(dest.pathname);
      if (dest.pathname === monthFile && dest.hash) {
        expect(route).toBe('/school/month/');
        expect(dest.hash).toBe('#page=' + dayPage(1));
      } else if (dest.hash === '#video-practice') {
        expect(dest.pathname, route).toBe(route);
        expect(dest.search, route).toMatch(/^\?chapter=[1-9]\d*&film=1$/);
        movies.set(route, url);
      } else if (dest.hash) {
        const targets = anchorTargets.get(dest.pathname) || [];
        targets.push(decodeURIComponent(dest.hash.slice(1)));
        anchorTargets.set(dest.pathname, targets);
      }
    }
  }
  for (const route of links) {
    if (/^\/previews\/[a-z0-9-]+\/[12]\.webp$/.test(route)) {
      const image = await request.get(route);
      expect(image.ok()).toBe(true);
      expect(image.headers()['content-type']).toMatch(/^image\/webp/);
      continue;
    }
    if (/^\/licenses\/[\w.-]+\.txt$/.test(route)) {
      const license = await request.get(route);
      expect(license.status(), route).toBe(200);
      expect(await license.text(), route).toMatch(/license|copyright/i);
      expect(Number(license.headers()['content-length']), route).toBe((await stat('public' + route)).size);
      continue;
    }
    if (route === monthFile || route === earPacket.sheets || route === earPacket.answers) {
      const response = await checkFileLink(request, route);
      expect(response.status(), route).toBe(200);
      expect(response.headers()['content-type']).toContain('application/pdf');
      expect(Number(response.headers()['content-length'])).toBe((await stat('public' + route)).size);
      continue;
    }
    if (route === earPacket.file) {
      const response = await checkFileLink(request, route);
      expect(response.status(), route).toBe(200);
      expect(response.headers()['content-type']).toContain('application/zip');
      expect(Number(response.headers()['content-length'])).toBe((await stat('dist' + earPacket.file)).size);
      continue;
    }
    if (!found.has(route)) {
      if (/^\/en\/practice\/[A-Za-z0-9_-]+\.(wav|musicxml)$/.test(route) || route === '/films/signal.mp4') {
        const material = await checkFileLink(request, route);
        expect(material.status(), route).toBe(200);
        expect(Number(material.headers()['content-length']), route).toBeGreaterThan(500);
        continue;
      }
      if (/^\/api\/studies\/[1-5]\d{2}\.mp4$/.test(route)) {
        const movie = await checkFileLink(request, route);
        expect(movie.status(), route).toBe(200);
        expect(movie.headers()['content-type']).toContain('video/mp4');
        continue;
      }
      if (
        /^\/api\/downloads\/(?:(?:books|notebooks|workbooks|complete|studies)\.zip|practice\.pdf)$/.test(route)
      ) {
        const archive = await checkFileLink(request, route);
        expect(archive.status(), route).toBe(200);
        const pdf = route.endsWith('.pdf');
        expect(archive.headers()['content-type'], route).toContain(pdf ? 'application/pdf' : 'application/zip');
        expect(Number(archive.headers()['content-length']), route).toBeGreaterThan(pdf ? 100_000 : 1_000_000);
        continue;
      }
      if (/^\/api\/school\/programs\/[a-z]+-set\/files\.zip$/.test(route)) {
        const archive = await checkFileLink(request, route);
        expect(archive.status(), route).toBe(200);
        expect(archive.headers()['content-type']).toContain('application/zip');
        expect(Number(archive.headers()['content-length'])).toBeGreaterThan(1000000);
        continue;
      }
      const extra = route.match(
        /^\/api\/editions\/(p(?:\d\d|100))\/(notebook\.pdf|tracks\.zip|demo\.mp4|speech\.mp3)$/,
      );
      if (extra) {
        const [, book, name] = extra;
        expect(bookForProduct(book), route).toBeDefined();
        const [folder, ext, type] =
          name === 'notebook.pdf'
            ? ['notebooks', 'pdf', 'application/pdf']
            : name === 'tracks.zip'
              ? ['tracks', 'zip', 'application/zip']
              : name === 'speech.mp3'
                ? ['voice', 'mp3', 'audio/mpeg']
                : ['demos', 'mp4', 'video/mp4'];
        const bytes = (await stat('private/' + folder + '/' + book + '.' + ext)).size;
        expect(bytes, route).toBeGreaterThan(1000);
        if (name === 'tracks.zip' || ['p01', 'p24', 'p48'].includes(book)) {
          const r = await checkFileLink(request, route);
          expect(r.status(), route).toBe(200);
          expect(r.headers()['content-type'], route).toContain(type);
          expect(Number(r.headers()['content-length']), route).toBe(bytes);
        }
        continue;
      }
      const mirror = route.match(/^\/api\/editions\/([a-z0-9-]+)\/(left(?:-print)?\.pdf)$/);
      if (mirror) {
        const [, id, name] = mirror;
        const expected = leftFiles(id)?.[Number(name === 'left-print.pdf')];
        expect((await stat('private/left/' + id + '-' + name)).size, route).toBe(expected);
        if (['p01', 'p50', 'hands', 'level-2'].includes(id)) {
          const response = await checkFileLink(request, route);
          expect(response.status(), route).toBe(200);
          expect(response.headers()['content-type']).toContain('application/pdf');
          expect(Number(response.headers()['content-length'])).toBe(expected);
        }
        continue;
      }
      const supplemental = route.match(/^\/api\/editions\/(p(?:\d\d|100))\/(audio\.zip|print\.pdf)$/);
      if (supplemental) {
        // The API matrix requests every file separately. Validate
        // the linked edition and artifact here without downloading dozens of
        // archives or spending one reader's rate budget in a few milliseconds.
        const [, id, filename] = supplemental;
        const facts = bookForProduct(id)?.facts;
        expect(facts, route).toBeTruthy();
        const audio = filename === 'audio.zip';
        const expected = audio ? facts!.audioBytes : facts!.paperBytes;
        const file = audio ? 'private/audio/' + id + '.zip' : 'private/paper/' + id + '-print.pdf';
        expect((await stat(file)).size, route).toBe(expected);
        if (['p01', 'p04', 'p20'].includes(id)) {
          const response = await checkFileLink(request, route);
          expect(response.status(), route).toBe(200);
          expect(Number(response.headers()['content-length'])).toBe(expected);
          expect(response.headers()['content-type']).toBe(audio ? 'application/zip' : 'application/pdf');
        }
        continue;
      }
      if (/^\/api\/editions\/[a-z0-9-]+\/file$/.test(route)) {
        const file = await checkFileLink(request, route);
        expect(file.status(), route).toBe(200);
        expect(file.headers()['content-type']).toMatch(/^application\/pdf/);
        continue;
      }
      expect(route).toMatch(/^\/(samples\/P0[12]|(?:api\/)?previews\/[a-z0-9-]+)\.pdf$/);
      const file = await request.get(route);
      expect(file.ok()).toBe(true);
      expect((await file.body()).subarray(0, 5).toString()).toBe('%PDF-');
    }
  }
  for (const route of [...found].filter((r) => r !== '/404.html'))
    expect(links.has(route), 'no inbound links for ' + route).toBe(true);
  for (const [route, targets] of anchorTargets) {
    for (const id of targets) expect(ids.get(route)?.has(id), route + '#' + id).toBe(true);
  }
  // A movie lives in one particular chapter. Resolve the whole URL and check
  // that a real player is visible, even if the first chapter has no movie.
  expect([...movies.keys()].sort()).toEqual(editions.map(readPath).sort());
  // Keep the same saved state, but start a separate tab for the media
  // sweep instead of retaining the navigation history of the entire site.
  const viewer = await page.context().newPage();
  try {
    for (const b of editions) {
      const url = movies.get(readPath(b))!;
      await paceReading(readPath(b), test.info().config.workers);
      const response = await viewer.goto(url);
      expect(response?.status(), url).toBe(200);
      const movie = viewer.locator('#video-practice[open] video');
      await expect(movie, url).toHaveAttribute('src', '/api/editions/' + sku(b) + '/demo.mp4');
      await expect(movie, url).toBeInViewport();
      expect(await movie.evaluate((v: HTMLVideoElement) => v.paused), url).toBe(true);
      expect(viewer.url()).toBe(url);
    }
  } finally {
    await viewer.close();
  }
  expect(links.has('/fretboard/')).toBe(false);
  const removed = await request.get('/fretboard/');
  expect(removed.status()).toBe(404);
  const missing = await page.goto('/missing-local-material/');
  expect(missing?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Такого лада нет');
});

test('доступность основных экранов по axe-core', async ({ page }) => {
  test.setTimeout(275_000);
  const problems = [];
  for (const path of [
    '/',
    '/en/',
    '/start/',
    '/read/odna-nota/?view=print',
    '/read/ritm-i-taby/?chapter=2',
    '/read/ritm-i-taby/?chapter=3&practice=1',
    '/read/ritm-i-taby/?chapter=4&practice=1',
    '/read/ot-riffa-k-pripevu/?chapter=4&practice=1',
    '/read/kantri-mezhdu-akkordami/?chapter=2&practice=1',
    '/read/septakkordy/?practice=1',
    '/read/odna-nota/?chapter=3&practice=1',
    '/books/',
    '/books/intervaly/',
    '/lessons/',
    '/lessons/sound-01/',
    '/lessons/hands-05/',
    '/lessons/guitars-01/',
    '/lessons/cables-02/',
    '/lessons/notes-09/',
    '/lessons/rhythm-03/',
    '/lessons/amps-05/',
    '/topics/guitars/',
    '/gear/',
    '/packs/',
    '/packs/?view=levels',
    '/packs/pedals/',
    '/guides/',
    '/guides/kak-rabotaet-kapodastr/',
    '/programs/',
    '/programs/first-set/',
    '/library/',
    '/legal/',
    '/legal/privacy/',
    '/diagnostic/',
    '/tools/',
    '/tools/chord-builder/',
    '/tools/intervals/',
    '/read/odna-nota/',
    '/learn/',
    '/learn/start/',
    '/downloads/',
    '/about/',
    '/search/',
    '/404.html',
  ]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(path === '/404.html' ? 404 : 200);
    if (path.startsWith('/read/'))
      await page.locator(path.includes('view=print') ? '.dm-reader' : '.ac-lesson').waitFor();
    await reveal(page);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    for (const v of violations)
      problems.push({
        path,
        id: v.id,
        items: v.nodes.length,
        example: v.nodes[0].target,
        reason: v.nodes[0].failureSummary,
      });
  }
  expect(problems).toEqual([]);
});
