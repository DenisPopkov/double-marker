import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { strToU8, zipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';

const origin = 'https://denispopkov.github.io/double-marker';
const destination = 'private/english';
const edition = 'DoubleMarker-EN';
const fmt = (i) => String(i).padStart(2, '0');
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const art = async () =>
  'data:image/webp;base64,' + (await readFile('public/assets/etch-guitars.webp')).toString('base64');

// Collect the same expanded pages that a reader prints. Keep links usable away from localhost.
export async function printable(page, base) {
  const result = await page.evaluate(
    ({ base, origin }) => {
      const panel = document.querySelector('[data-plan]');
      const el = panel.cloneNode(true);
      const id = el.getAttribute('data-plan');
      const styles = [...document.head.querySelectorAll('link[rel=stylesheet],style')]
        .map((e) => e.outerHTML)
        .join('');
      const title = el.querySelector('h1').textContent;
      const about = el.querySelector('.lead').textContent;
      const [level, weeks, steps] = el
        .querySelector('.eyebrow')
        .innerText.split('·')
        .map((s) => s.trim().toLowerCase());
      for (const node of el.querySelectorAll(
        '[data-live],.ep-cover-art,.actions,.ep-back,.ep-tools,.ep-next,.ep-done,.ep-player,.ep-events,.ep-tracks,.ep-audiofiles,script,video',
      ))
        node.remove();
      for (const node of el.querySelectorAll('.ep-work h3')) node.setAttribute('role', 'presentation');
      for (const node of el.querySelectorAll('.ep-step>summary strong')) {
        node.setAttribute('role', 'heading');
        node.setAttribute('aria-level', '3');
      }
      for (const node of el.querySelectorAll('[id]')) node.id = id + '-' + node.id;
      for (const node of el.querySelectorAll('[aria-labelledby]'))
        node.setAttribute('aria-labelledby', id + '-' + node.getAttribute('aria-labelledby'));
      for (const a of el.querySelectorAll('a')) {
        if (a.href.startsWith(base + '/')) a.href = origin + a.href.slice(base.length);
        if (!a.href.startsWith('https://')) throw Error('Unexpected link ' + a.href);
      }
      for (const details of el.querySelectorAll('details')) details.open = true;
      el.id = id;
      return { id, styles, title, about, level, weeks, steps, html: el.outerHTML };
    },
    { base, origin },
  );
  assert(/^[a-z-]+-set$/.test(result.id));
  return result;
}

function contents(courses, half) {
  const offset = 15 * half;
  const lines = courses
    .slice(offset, offset + 15)
    .map(
      (p, i) =>
        '<li><a href="#' +
        p.id +
        '"><span>' +
        fmt(offset + i + 1) +
        '</span><strong>' +
        escape(p.title) +
        '</strong><small>' +
        p.level +
        '</small><small>' +
        p.weeks +
        '</small></a></li>',
    )
    .join('');
  const tip = half
    ? 'Follow the code beside a step to hear the example. The codes marked “Open files” lead to scores, sound files or a film. You can also click the codes in this PDF.'
    : 'Choose a program and try its first step. Use the self-check to decide when to move on. Set your own pace and keep a record of what you hear.';
  return (
    '<section id="contents-' +
    half +
    '" class="gp-toc"><p>Double Marker <span>' +
    fmt(offset + 1) +
    ' – ' +
    (offset + 15) +
    '</span></p><h2>Find a program</h2><p>' +
    tip +
    '</p><ol>' +
    lines +
    '</ol></section>'
  );
}
export async function printHandbook(page, base, courses) {
  assert.equal(courses.length, 30);
  const css = await readFile(new URL('./handbook.css', import.meta.url), 'utf8');
  const links = courses
    .map((p, i) =>
      p.html.replace(
        /(<article[^>]*>)/,
        '$1<div class="gp-navigation"><a href="#contents-' +
          Math.floor(i / 15) +
          '">Contents</a><span>Program ' +
          fmt(i + 1) +
          ' / 30</span></div>',
      ),
    )
    .join('');
  const cover =
    '<div class="gp-cover"><div class="gp-brand"><span>Double Marker</span><span>English edition</span></div><h1>Guitar practice <br>handbook</h1><p>30 programs for playing, writing and recording.<br>201 steps with audio and self-checks.</p><img alt="" src="' +
    (await art()) +
    '"><a href="#contents-0">Choose a program ↗</a></div>';
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Guitar practice handbook · Double Marker</title>' +
    courses[0].styles +
    '<style>' +
    css +
    '</style></head><body><main>' +
    cover +
    contents(courses, 0) +
    contents(courses, 1) +
    links +
    '</main></body></html>';
  const url = base + '/en/programs/handbook-print/';
  await page.route(url, (route) => route.fulfill({ body: html, contentType: 'text/html; charset=utf-8' }));
  await page.goto(url);
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('.ep-step[open]').count(), 201);
  assert.equal(await page.locator('.ep-print-code').count(), 216);
  const pdf = await page.pdf({ printBackground: true, preferCSSPageSize: true, outline: true, tagged: true });
  const doc = await PDFDocument.load(pdf, { updateMetadata: false });
  assert(!pdf.toString('latin1').match(/(?:127\.0\.0\.1|localhost|file:\/\/|\/Users\/)/));
  console.log('Handbook', doc.getPageCount(), 'pages', pdf.length, 'bytes');
  assert.equal(doc.getPageCount(), 126);
  return pdf;
}

export async function exportCollection(page, base, courses, media) {
  const pdf = await printHandbook(page, base, courses);
  const print = edition + '.pdf';
  media[print] = pdf;
  const css = await readFile(new URL('./collection.css', import.meta.url), 'utf8');
  const tiles = courses.map(
    (p, i) =>
      '<li><a href="' +
      p.id +
      '/index.html"><small>' +
      fmt(i + 1) +
      ' / ' +
      p.weeks +
      '  ·  ' +
      p.level +
      '</small><h2>' +
      escape(p.title) +
      ' ↗</h2><p>' +
      escape(p.about) +
      '</p></a></li>',
  );
  const heading =
    '<header><div><b>Double Marker &nbsp; / &nbsp; English</b><h1>Guitar programs</h1><p>Start with one step. Listen, play and check your take. Each folder includes the files you need for practice without an internet connection.</p><a href="' +
    print +
    '">Open the printable handbook · PDF ↗</a></div><img alt="" src="' +
    (await art()) +
    '"></header>';
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>30 guitar programs · Double Marker</title><style>' +
    css +
    '</style></head><body>' +
    heading +
    '<main><ol>' +
    tiles.join('') +
    '</ol></main><footer>Keep the program folders together. For progress tracking, open the <a href="' +
    origin +
    '/en/programs/">online edition</a>. External reading and QR links need internet access.</footer></body></html>';
  media['index.html'] = strToU8(html);
  assert.equal(Object.keys(media).length, 798);
  const archive = zipSync(media, { level: 0, mtime: new Date('2026-12-29T12:00:00Z') });
  const pairs = [
    [print, pdf],
    [edition + '.zip', archive],
  ];
  const sum = pairs
    .map(([file, bytes]) => createHash('sha256').update(bytes).digest('hex') + '  ' + file + '\n')
    .join('');
  await mkdir(destination, { recursive: true });
  for (const [file, bytes] of pairs) await writeFile(join(destination, file), bytes);
  await writeFile(join(destination, 'SHA256SUMS.txt'), sum);
  console.log('Saved', destination, archive.length, sum);
}
