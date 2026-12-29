import { chromium, webkit } from '@playwright/test';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { printable, exportCollection } from './collection.mjs';
import { unzipSync, strToU8 } from 'fflate';

const base = (process.env.DM_LOCAL_URL || 'http://127.0.0.1:4321').replace(/\/+$/, '');
if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname)) throw Error('Use a local build.');
const executablePath =
  process.env.CHROMIUM_PATH ||
  [
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(existsSync);

// The Fastify edition shares one per-IP allowance across both browsers.
const collection = process.argv.includes('--collection');
let pauseUntil = 0;
for (const engine of [chromium, webkit]) {
  const temp = await mkdtemp(join(tmpdir(), 'dm-english-'));
  const browser = await engine.launch(engine === chromium ? { executablePath } : {});
  try {
    const page = await browser.newPage({
      locale: 'en-GB',
      viewport: { width: 1366, height: 928 },
      reducedMotion: 'reduce',
    });
    const offline = await browser.newPage({
      offline: true,
      locale: 'en-GB',
      viewport: { width: 390, height: 860 },
      reducedMotion: 'reduce',
    });
    const save = collection && engine === chromium;
    const chapters = [],
      media = {};
    const issues = [];
    const issue = (s) => {
      console.error(s);
      issues.push(s);
    };
    for (const p of [page, offline]) {
      p.setDefaultTimeout(35000);
      p.on('pageerror', (err) => issue(err.message));
      p.on('response', (response) => {
        if (!response.ok() && response.status() !== 304) issue(response.status() + ' ' + response.url());
        const headers = response.headers();
        if (Number(headers['x-ratelimit-remaining']) < 60 && /\/audio\//.test(response.url())) {
          pauseUntil = Date.now() + Math.min(61, 1 + Number(headers['x-ratelimit-reset'] || 60)) * 1000;
        }
      });
      p.on('request', (r) => {
        if ((p === offline && /^https?:/.test(r.url())) || r.method() === 'POST')
          issues.push(r.method() + ' ' + r.url());
      });
    }
    await page.goto(base + '/en/programs/');
    const links = await page.locator('.ep-tile').evaluateAll((nodes) => nodes.map((n) => n.href));
    assert.equal(new Set(links).size, 30);
    const stats = { plans: 0, steps: 0, audio: 0, files: 0, bytes: 0 };
    for (const link of links) {
      assert(link.startsWith(base + '/en/programs/'));
      if (pauseUntil > Date.now()) {
        console.log('Waiting for the local server quota before', link);
        await new Promise((resolve) => setTimeout(resolve, pauseUntil - Date.now()));
      }
      await page.goto(link);
      await page.waitForSelector('[data-save]');
      const id = await page.locator('[data-plan]').getAttribute('data-plan');
      const info = await page.locator('main').evaluate((m) => ({
        title: m.querySelector('h1').textContent,
        count: m.querySelectorAll('.ep-step').length,
        expected: [
          ...new Set(
            [...m.querySelectorAll('[data-track],[data-extra]')].map(
              (e) => 'media/' + (e.dataset.file || e.download),
            ),
          ),
        ].sort(),
        audio: m.querySelectorAll('[data-track]').length,
        ru: m.querySelector('[hreflang=ru]').href,
      }));
      assert.equal(info.ru, base + '/programs/' + id + '/');
      const transfer = page.waitForEvent('download', { timeout: 115000 }).catch(() => null);
      await page.locator('[data-save]').click();
      const msg = page.locator('[data-message]');
      await msg.filter({ hasText: /ZIP ready|Could not|cancelled/ }).waitFor({ timeout: 110000 });
      assert.match(await msg.innerText(), /ZIP ready/, id + ' ' + issues.join(' '));
      const download = await transfer;
      assert(download, 'No archive for ' + id);
      assert.equal(download.suggestedFilename(), 'DoubleMarker-EN-' + id + '.zip');
      const zip = await readFile(await download.path());
      await download.delete();
      const archive = unzipSync(zip);
      const names = Object.keys(archive)
        .filter((n) => n !== 'index.html')
        .sort();
      assert.deepEqual(names, info.expected, id);
      const dir = join(temp, id);
      await mkdir(join(dir, 'media'), { recursive: true });
      const html = new TextDecoder().decode(archive['index.html']);
      assert(!/<(?:script|iframe)|<\/form>|localhost|127\.0\.0\.1|[а-яё]/i.test(html), id);
      if (save) {
        chapters.push(await printable(page, base));
        media[id + '/index.html'] = strToU8(
          html.replace(
            '<header>',
            '<header><p><a href="../index.html" style="color:inherit">← All programs</a></p>',
          ),
        );
      }
      await writeFile(join(dir, 'index.html'), html);
      for (const name of names) {
        assert(/^media\/[\w-]+\.(wav|mp4|musicxml)$/.test(name), name);
        const bytes = Buffer.from(archive[name]);
        if (save) media[id + '/' + name] = archive[name];
        await writeFile(join(dir, name), bytes);
        if (name.endsWith('.wav')) {
          assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
          assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
          assert(bytes.length > 1000);
        } else if (name.endsWith('.musicxml')) assert.match(bytes.toString(), /<score-partwise version=/);
        else assert.equal(bytes.subarray(4, 8).toString(), 'ftyp');
      }
      await offline.goto(pathToFileURL(join(dir, 'index.html')).href);
      assert.equal(await offline.locator('h1').textContent(), info.title);
      assert.equal(await offline.locator('audio').count(), info.audio);
      assert.equal(await offline.locator('.ep-step[open]').count(), info.count);
      await offline.locator('details').evaluateAll((nodes) => nodes.forEach((n) => (n.open = true)));
      const nested = await offline.evaluate(() =>
        [
          ...new Set(
            [...document.querySelectorAll('[src],a[download]')].map(
              (e) => e.getAttribute('src') || e.getAttribute('href'),
            ),
          ),
        ].sort(),
      );
      assert.deepEqual(nested, names);
      for (const width of [390, 320, 1280]) {
        await offline.setViewportSize({ width, height: 868 });
        const ww = await offline.evaluate(() => document.documentElement.scrollWidth);
        assert(ww <= width + 1, id + ' offline ' + ww + ' at ' + width);
      }
      await offline
        .locator('audio')
        .first()
        .evaluate(async (a) => {
          if (!(a instanceof HTMLMediaElement)) throw Error('No media element');
          await a.play();
          a.pause();
        });
      if (id === 'cinema-set') {
        const sec = await offline.locator('video').evaluate(async (a) => {
          if (!(a instanceof HTMLMediaElement)) throw Error('No media element');
          await a.play();
          a.pause();
          return a.duration;
        });
        assert(Math.abs(sec - 24) < 0.05);
      }
      assert.deepEqual(issues, [], id);
      stats.plans++;
      stats.bytes += zip.length;
      stats.steps += info.count;
      stats.audio += info.audio;
      stats.files += names.length;
      console.log(engine.name(), id, info.count, names.length, zip.length);
    }
    assert.equal(stats.steps, 201);
    assert.equal(stats.files, 766);
    assert.equal(stats.audio, 743);
    console.log(engine.name(), stats);
    if (save) await exportCollection(await browser.newPage({ locale: 'en-GB' }), base, chapters, media);
  } finally {
    await browser.close();
    await rm(temp, { recursive: true, force: true });
  }
}
