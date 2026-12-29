import { referencePages } from '../../src/data/reference';
import type { APIRequestContext, Page } from '@playwright/test';
import { editions } from '../../src/data/catalog';
import { bookPath, readPath } from '../../src/data/presentation';
import { allLessons as lessons } from '../../src/data/studies';
import { topics, topicPath } from '../../src/data/topics';
import { packs, packPath } from '../../src/data/packs';
import { tools } from '../../src/data/tools';
import { guides, guidePath } from '../../src/data/guides';
import { legal } from '../../src/data/legal';
import { paths } from '../../src/data/paths';
import { academySets, setLink } from '../../src/data/academy-sets';

export const routes = [
  '/',
  '/gear/',
  ...referencePages.map((t) => t.href),
  '/en/',
  '/en/capo/',
  '/en/programs/',
  ...academySets.map((plan) => '/en' + setLink(plan.id)),
  '/start/',
  '/lessons/',
  ...topics.map(topicPath),
  ...lessons.map((l) => l.href),
  '/packs/',
  ...packs.map(packPath),
  '/programs/',
  ...academySets.map((plan) => setLink(plan.id)),
  '/downloads/',
  '/library/',
  ...tools.map((t) => t.href),
  '/guides/',
  ...guides.map(guidePath),
  '/legal/',
  ...legal.map((p) => '/legal/' + p.slug + '/'),
  '/books/',
  '/books/changes/',
  ...editions.map(bookPath),
  '/learn/',
  ...paths.map((p) => '/learn/' + p.slug + '/'),
  ...editions.map(readPath),
  '/about/',
  '/search/',
  '/404.html',
];
export const schoolScreens = new Map([
  ['/school/hands/', '.hv-play:enabled'],
  ['/school/glossary/', '.gl-query input:enabled'],
  ['/school/textbook/', '.tv-home'],
  ['/school/teacher/', '.tc-find'],
  ['/school/courses/', '.ck-choice form'],
  ['/school/review/', '.rc-list'],
  ['/school/progress/', '.gp-wrap'],
  ['/school/achievements/', '.aw-wrap'],
  ['/school/audiobooks/', '.vb-library'],
  ['/school/notes/', '.rd-search'],
  ['/school/device/', '#device-state'],
  ['/academy/', '.jm-task'],
  ['/school/ear/', '.ear-lab'],
  ['/school/ear/cards/', '#ear-pack.ready article:not([hidden])'],
  ['/school/generator/', '.study-gen'],
  ['/school/chords/', '.atlas'],
  ['/school/score/', '.score-editor'],
  ['/school/race/', '.run-game'],
  ['/school/listener/', '.performance'],
  ['/school/', '.dm-focus'],
  ['/school/month/', '.dm-day'],
  ['/school/doctor/', '.dr-case'],
  ['/school/practice/', '.rp-cell'],
  ['/school/tuner/', '.tn-desk'],
  ['/school/drills/', '.dr-work'],
  ['/school/harmony/', '.hy-timeline'],
  ['/school/band/', '.bn-bars'],
  ['/school/studio/', '.st-line'],
  ['/school/parts/', '.ax-card'],
  ['/school/strings/', '.sl-body'],
  ['/school/setup/', '.bn-profile'],
  ['/school/rig/', '.rig-work'],
  ['/school/chain/', '.wn-sheet'],
  ['/school/compare/', '.tn-pair'],
  ['/school/sound/', '.sonic-study'],
  ['/school/coach/', '.co-side'],
  ['/school/offline/', '.of-choice select'],
]);

export const viewports = [
  [1920, 1080],
  [1728, 1117],
  [1512, 982],
  [1440, 900],
  [1280, 800],
  [1024, 768],
  [768, 1024],
  [430, 932],
  [393, 852],
  [390, 844],
  [375, 812],
] as const;

export async function ready(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
}
export async function reveal(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += Math.round(innerHeight * 0.84)) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise(requestAnimationFrame);
    }
    await Promise.all(
      Array.from(document.images).map((i) => {
        i.loading = 'eager';
        return i.decode();
      }),
    );
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await ready(page);
}

// Book, media and ZIP checks share file-delivery limits across browsers.
// Follow the server's Retry-After once, without changing the server throttle.
// A second 429 or any permissions error is still a failed delivery.
export async function checkFileLink(request: APIRequestContext, path: string) {
  const response = await request.head(path);
  if (response.status() !== 429) return response;
  const seconds = Number(response.headers()['retry-after']);
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 60) return response;
  await response.dispose();
  await new Promise<void>((resolve) => setTimeout(resolve, seconds * 1000 + 200));
  return request.head(path);
}

// All Playwright workers share one loopback address. Pace exhaustive reading
// sweeps within the server's 240-chapters/minute limit. Reserve 72 requests
// for interactive tests (book searches, exercises and reloads). The same
// real rate limit applies for both local tests and normal reading.
let lastChapter = 0;
export async function paceReading(route: string, workers: number) {
  if (!route.startsWith('/read/')) return;
  const interval = Math.ceil((60_000 * workers) / 168);
  const wait = lastChapter + interval - performance.now();
  if (wait > 0) await new Promise<void>((done) => setTimeout(done, wait));
  lastChapter = performance.now();
}
