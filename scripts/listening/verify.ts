import { strict as assert } from 'node:assert';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, webkit, firefox, type Page } from '@playwright/test';
import { preparePaper, checkPaper } from './paper';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { unzipSync } from 'fflate';
import { lessonCards, topics } from './cards';
import { listeningBundle, originalAudio } from './archive';
import { earPacket } from '../../src/data/ear-packet';
import { checkFreeText } from '../content-check';
import AxeBuilder from '@axe-core/playwright';

const cards = lessonCards();
const make = process.argv.includes('--paper');
const pack = process.env.DM_PACKET || 'dist' + earPacket.file;
const raw = make ? await listeningBundle(false) : await readFile(pack);
const members = unzipSync(raw);
const originals = await originalAudio(cards);
const files = [
  'index.html',
  'README.txt',
  'fonts/golos-LICENSE.txt',
  'fonts/oswald-LICENSE.txt',
  ...Object.keys(originals),
  ...(make ? [] : ['student.pdf', 'answers.pdf']),
];
assert.deepEqual(Object.keys(members).sort(), files.sort());
const html = Buffer.from(members['index.html']).toString();
checkFreeText(html, pack);
assert(!html.includes('data-track='));
assert(
  !/\s(?:href|src)="(?:\/|https?:)(?!\/\/denispopkov\.github\.io\/double-marker\/(?:read|school\/ear\/cards)\/)/.test(
    html,
  ),
);
assert.equal(
  (html.match(/https:\/\/denispopkov.github.io\/double-marker\/read\//g) || []).length,
  cards.length,
);
const rates = new Map<string, number>();
for (const [file, expected] of Object.entries(originals)) {
  const bytes = Buffer.from(members[file]);
  assert(bytes.equals(expected), file);
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', file);
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, file);
  assert.equal(bytes.toString('ascii', 8, 16), 'WAVEfmt ', file);
  assert.equal(bytes.readUInt16LE(20), 1, file);
  assert.equal(bytes.readUInt16LE(22), 1, file);
  assert.equal(bytes.readUInt32LE(24), 24000, file);
  assert.equal(bytes.readUInt16LE(34), 16, file);
  assert.equal(bytes.readUInt32LE(40) + 44, bytes.length, file);
  rates.set(file, (bytes.length - 44) / 48000);
}
console.log(
  make ? 'Макет листов' : pack,
  raw.length,
  'байт ·',
  cards.length,
  'заданий ·',
  rates.size,
  'WAV, заголовки и полное содержимое совпали',
);
const folder = await mkdtemp(join(tmpdir(), 'dm-listening-'));
const target = pathToFileURL(join(folder, 'index.html')).href;
const chromePath =
  process.env.CHROMIUM_PATH ||
  [
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(existsSync);
const normalize = (s: string) =>
  s
    .normalize('NFC')
    .replace(/[^\p{N}\p{L}]/gu, '')
    .toLowerCase();
async function printPages(page: Page, kind: 'task' | 'key') {
  await page.locator(kind === 'key' ? '#keys' : '#print').click();
  assert.equal(await page.getAttribute('#ear-pack', 'data-print'), kind);
  const bytes = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const texts: string[] = [];
  const job = getDocument({ data: new Uint8Array(bytes), verbosity: 0 });
  try {
    const doc = await job.promise;
    assert.equal(doc.numPages, cards.length, kind + ' · число листов');
    for (const [i, c] of cards.entries()) {
      const p = await doc.getPage(i + 1);
      const content = await p.getTextContent();
      const words = content.items.flatMap((t) => ('str' in t ? [t.str] : []));
      const text = normalize(words.join(''));
      texts.push(text);
      for (const s of [
        kind === 'key' ? 'Ответы' : 'Лист ученика',
        c.no,
        c.ask,
        c.title,
        ...c.clips.map((a) => a.file),
      ])
        assert(
          text.includes(normalize(s)),
          [kind, c.ref, 'нет фразы', s.slice(0, 42), text.slice(0, 88)].join(' · '),
        );
      if (kind === 'key') {
        for (const s of [c.correct, c.why, c.more.title, c.more.action, c.more.check])
          assert(text.includes(normalize(s)), kind + ' · ' + c.ref + ' · ' + s.slice(0, 42));
        if (c.tick) assert(text.includes(normalize(c.tick)));
        assert(!text.includes(normalize('Мой ответ')));
      } else {
        for (const s of [...c.choices, 'Мой ответ', 'Как я это услышал'])
          assert(text.includes(normalize(s)), kind + ' · ' + c.ref + ' · ' + s);
        for (const s of ['Самопроверка', 'Ещё один шаг', c.more.action, c.more.check, c.why])
          assert(!text.includes(normalize(s)), kind + ' · раскрыта подсказка · ' + c.ref);
      }
      const [, , w, h] = p.view;
      assert(Math.abs(w - 595) < 2 && Math.abs(h - 842) < 2, c.ref);
      for (const item of content.items)
        if ('str' in item && item.str.trim()) {
          const [, , , , x, y] = item.transform;
          assert(x > 12 && x + item.width < w - 12 && y > 12 && y < h - 12, c.ref + ' · выход за страницу');
        }
      p.cleanup();
    }
  } finally {
    await job.destroy();
  }
  console.log(kind, '·', cards.length, 'отдельных страниц A4 проверены по тексту и границам');
  const path = 'public' + (kind === 'key' ? earPacket.answers : earPacket.sheets);
  const finished = make ? await preparePaper(bytes, kind, cards) : await readFile(path);
  await checkPaper(finished, kind, cards, texts, normalize);
  if (make) await writeFile(path, finished);
  else assert(Buffer.from(members[kind === 'key' ? 'answers.pdf' : 'student.pdf']).equals(finished), path);
}

async function groups(page: Page) {
  const select = (s: string, v: string) => page.selectOption('#' + s, v);
  const count = () => page.locator('#go option').count();
  const shown = page.locator('#lessons article:not([hidden])');
  const id = () => shown.getAttribute('id');
  for (const topic of topics) {
    await select('topic', topic);
    assert.equal(await count(), cards.filter((c) => c.topic === topic).length);
    assert.equal(await shown.getAttribute('data-topic'), topic);
  }
  await select('topic', '');
  for (const book of new Set(cards.map((c) => c.id))) {
    await select('book', book);
    assert.equal(await count(), cards.filter((c) => c.id === book).length);
    assert.equal(await shown.getAttribute('data-book'), book);
  }
  await page.locator('#search').fill('Неразрешимый запрос');
  assert(await page.locator('#empty').isVisible());
  assert.equal(await count(), 0);
  await page.locator('#empty button').click();
  assert.equal(await id(), 'n001');
  await page.locator('#search').fill('щипок остановка');
  assert.equal(await count(), 1);
  await page.locator('#reset').click();
  await page.locator('#prev').click();
  assert.equal(await id(), 'n117');
  await page.locator('#next').click();
  assert.equal(await id(), 'n001');
  await page.locator('#draw').click();
  assert.notEqual(await id(), 'n001');
  await select('go', 'n093');
  const zoom = shown.getByLabel('Увеличить ноты');
  await zoom.check();
  const staff = shown.locator('.staff-scroll');
  await staff.focus();
  for (const key of ['ArrowRight', 'End', 'ArrowLeft', 'Home']) {
    const before = await staff.evaluate((e) => e.scrollLeft);
    await page.keyboard.press(key);
    const after = await staff.evaluate((e) => e.scrollLeft);
    assert(key === 'ArrowRight' || key === 'End' ? after > before : after < before, key);
  }
  assert.equal(await staff.evaluate((e) => e.scrollLeft), 0);
  await zoom.uncheck();
  await select('go', 'n001');
  await shown.locator('[data-mark]').click();
  await page.locator('#next').click();
  await shown.locator('[data-mark]').click();
  await page.locator('#teacher summary').click();
  await select('mode', 'saved');
  assert.equal(await count(), 2);
  await shown.locator('[data-mark]').click();
  assert.equal(await count(), 1);
  await page.locator('#clear').click();
  assert.equal(await count(), 0);
  await page.locator('#reset').click();
  const opt = shown.locator('[data-option]');
  await opt.nth((cards[0].answer + 1) % 3).click();
  assert(await shown.locator('[data-result=retry]').isVisible());
  assert.equal(await shown.locator('.solution').getAttribute('open'), null);
  await opt.nth(cards[0].answer).focus();
  await page.keyboard.press('Enter');
  assert(await shown.locator('[data-result=right]').isVisible());
  assert(await shown.locator('.solution .practice').isVisible());
  await select('mode', 'missed');
  assert.equal(await count(), 1);
  await shown.locator('.retry').click();
  await select('mode', 'unseen');
  assert.equal(await count(), cards.length);
  await page.locator('#reset').click();
  await page.locator('#loop').check();
  await select('speed', '0.75');
  const media = shown.locator('audio').first();
  const play = await media.evaluate(async (el: HTMLAudioElement) => {
    el.muted = true;
    await el.play();
    return [el.loop, el.playbackRate, el.paused];
  });
  assert.deepEqual(play, [true, 0.75, false]);
  await page.locator('#more').click();
  assert(await page.locator('#n001 audio').evaluate((el: HTMLAudioElement) => el.paused));
  await page.locator('#loop').uncheck();
  await select('speed', '1');
}

async function deck(page: Page) {
  await page.goto(target);
  await page.waitForSelector('#ear-pack.ready');
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    window.print = () => {};
  });
  await groups(page);
  const played = await page.evaluate(async () => {
    const out: [string, number][] = [];
    const go = document.querySelector<HTMLSelectElement>('#go')!;
    const listeners = [...document.querySelectorAll<HTMLElement>('#lessons article')];
    for (const card of listeners) {
      go.value = card.id;
      go.dispatchEvent(new Event('change'));
      if (card.hidden) throw Error(card.id);
      for (const sound of card.querySelectorAll('audio')) {
        sound.muted = true;
        await sound.play();
        out.push([sound.getAttribute('src')!, sound.duration]);
        sound.pause();
      }
      const answer = card.querySelector<HTMLButtonElement>('[data-option="' + card.dataset.answer + '"]')!;
      answer.click();
      if (!card.querySelector<HTMLDetailsElement>('.solution')!.open) throw Error('Проверка ' + card.id);
      for (const d of card.querySelectorAll('details')) d.open = true;
    }
    return out;
  });
  assert.equal(played.length, rates.size);
  for (const [file, duration] of played) assert(Math.abs(rates.get(file)! - duration) < 0.005, file);
  assert.equal(await page.locator('.measure').count(), 10);
  assert.equal(await page.locator('article table').count(), 8);
  assert.equal(await page.locator('[data-result=right]').count(), 117);
  const failures = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLAnchorElement>('#lessons a.reader')].map((a) => a.href),
  );
  assert.deepEqual(
    failures,
    cards.map((c) => 'https://denispopkov.github.io/double-marker' + c.link),
  );
  console.log('Воспроизведение всех WAV, переходы, повтор, первая попытка, темы, книги и ответы проверены');
  await page.locator('#saveAll').click();
  const address = new URL(await page.inputValue('#address'));
  assert.equal(address.origin, 'https://denispopkov.github.io');
  assert.equal(address.searchParams.get('cards'), cards.map((c) => c.no).join(','));
  assert.equal(await page.locator('article.picked').count(), cards.length);
  if (page.context().browser()?.browserType() === chromium) {
    await printPages(page, 'task');
    await printPages(page, 'key');
  }
  for (const width of [320, 390, 600, 768, 781, 960, 961, 1180, 1440]) {
    await page.setViewportSize({ width, height: 862 });
    const bad = await page.evaluate(() => {
      const all = Array.from(document.querySelectorAll<HTMLElement>('#lessons article'));
      for (const c of all) c.hidden = false;
      const errors = all
        .filter(
          (c) =>
            c.scrollWidth > c.clientWidth + 1 ||
            Array.from(c.querySelectorAll<HTMLElement>('button,audio,svg,table,h2,.ask,.practice')).some(
              (el) => {
                const r = el.getBoundingClientRect();
                return (
                  !!r.width &&
                  (r.left < 0 ||
                    r.right > document.documentElement.clientWidth + 1 ||
                    (el instanceof HTMLButtonElement && el.scrollWidth > el.clientWidth + 2))
                );
              },
            ),
        )
        .map((c) => c.id);
      if (document.documentElement.scrollWidth > innerWidth + 1) errors.push('body');
      for (const c of all) c.hidden = c !== all[0];
      return errors;
    });
    assert.deepEqual(bad, [], String(width) + ' · ' + bad.join(', '));
  }
  await page.goto(target + '#n001');
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  assert.deepEqual(
    audit.violations.map((v) => [v.id, v.nodes[0].target]),
    [],
  );
  await page.goto(target + '?cards=016,092,016,117#n092');
  assert.equal(await page.locator('#go option').count(), 3);
  assert.equal(await page.inputValue('#go'), 'n092');
  assert.equal(await page.locator('.message:not(:empty)').count(), 0);
  assert.equal(await page.locator('article.picked').count(), 3);
}

try {
  for (const [name, bytes] of Object.entries(members)) {
    const dest = join(folder, name);
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(dest, bytes);
  }
  const engines = make ? [chromium] : process.env.DM_FIREFOX === '1' ? [firefox] : [chromium, webkit];
  for (const engine of engines) {
    const browser = await engine.launch(engine === chromium ? { executablePath: chromePath } : {});
    try {
      const context = await browser.newContext({ offline: true, reducedMotion: 'reduce', locale: 'ru-RU' });
      const errors: string[] = [];
      context.on('request', (r) => {
        if (/^https?:/.test(r.url())) errors.push(r.url());
      });
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 139));
      });
      page.setDefaultTimeout(10000);
      await deck(page);
      assert.deepEqual(errors, []);
      await context.close();
      const plain = await browser.newPage({
        offline: true,
        javaScriptEnabled: false,
        viewport: { width: 360, height: 830 },
      });
      await plain.goto(target);
      assert.equal(await plain.locator('article:visible').count(), cards.length);
      assert.equal(await plain.locator('audio[controls]').count(), rates.size);
      assert.equal(await plain.locator('.recording a[download]').count(), rates.size);
      await plain.locator('#n001 .solution>summary').click();
      assert(await plain.locator('#n001 .solution .practice').isVisible());
      await plain.locator('#n117 .solution>summary').click();
      assert(await plain.locator('#n117 .solution .practice').isVisible());
      console.log(engine.name(), '· 9 ширин, клавиатура, отсутствие сети и доступ к заданиям без JavaScript');
    } finally {
      await browser.close();
    }
  }
} finally {
  await rm(folder, { recursive: true, force: true });
}
