import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium, webkit } from '@playwright/test';
import { existsSync } from 'node:fs';
const chromiumPath =
  process.env.CHROMIUM_PATH ||
  [
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(existsSync);
// The loopback server records every fetch made by the dedicated worker.
// Simulate a truncated book once to test recovery and reuse of the cache.
const seen = [];
let broken = false;
const app = createServer(async (req, res) => {
  const name = req.url.replace(/^\/double-marker\//, '');
  try {
    if (name === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (!name) {
      res.setHeader('content-type', 'text/html');
      res.end('<!doctype html><title>Запуск</title>');
      return;
    }
    seen.push(name);
    if (!/^(?:school-[a-z]+\.js|study\/[a-z0-9-]+\.bin|instruments\/\w+\/[0-9]+\.pcm)$/.test(name))
      throw Error();
    if (broken && name === 'study/p02.bin') {
      res.end('broken');
      return;
    }
    res.setHeader('content-type', name.endsWith('js') ? 'application/javascript' : 'application/octet-stream');
    res.end(await readFile('.work/pages/' + name));
  } catch {
    res.statusCode = 404;
    res.end();
  }
});
app.listen(0, '127.0.0.1');
await new Promise((resolve) => app.once('listening', resolve));
const base = 'http://127.0.0.1:' + app.address().port + '/double-marker/';
try {
  for (const e of [chromium, webkit]) {
    const b = await e.launch(e === chromium ? { executablePath: chromiumPath } : {});
    try {
      const p = await b.newPage();
      p.on('pageerror', (e) => console.error(e.message));
      seen.length = 0;
      broken = false;
      await p.goto(base);
      await p.evaluate(() => {
        const worker = new Worker('./school-engine.js', { type: 'module' });
        let serial = 0;
        window.task = async (path, input) =>
          new Promise((ok, fail) => {
            const id = ++serial;
            const timer = setTimeout(() => fail(Error('ожидание ' + path)), 26000);
            const action = ({ data }) => {
              if (data.id !== id) return;
              worker.removeEventListener('message', action);
              clearTimeout(timer);
              if (data.status !== 200) {
                fail(Error(path + ': ' + data.status));
                return;
              }
              ok(
                data.type.includes('json')
                  ? JSON.parse(data.payload)
                  : [String.fromCharCode(...new Uint8Array(data.payload).slice(0, 4)), data.payload.byteLength],
              );
            };
            worker.addEventListener('message', action);
            worker.postMessage({
              id,
              path,
              method: input ? 'POST' : 'GET',
              body: input ? JSON.stringify(input) : undefined,
            });
          });
      });
      const chapter = '/api/editions/p04/chapters/1';
      const opening = await p.evaluate(async (path) => {
        const r = await Promise.all(Array.from({ length: 10 }, () => window.task(path)));
        return r.every(
          (q) =>
            q.id === 'p04' && q.index === 1 && q.unit.tasks.length === 2 && !('correct' in q.unit.tasks[1]),
        );
      }, chapter);
      assert(opening);
      assert.deepEqual(seen, ['school-engine.js', 'study/p04.bin']);
      const reading = await p.evaluate(async () => {
        const ask = (book, chapter, query) =>
          window.task('/api/school/coach', { query, context: { book, chapter } });
        const [last, first, unrelated] = await Promise.all([
          ask('p100', 33, 'Объясни проще'),
          ask('p04', 1, 'Покажи пример'),
          ask('p04', 1, 'прогноз погоды в понедельник'),
        ]);
        return [
          last.card.guide.marked,
          last.card.guide.page,
          first.card.guide.book,
          first.card.guide.chapter,
          unrelated.card ?? null,
        ];
      });
      assert.deepEqual(reading.slice(1), [163, 'p04', 1, null]);
      assert.match(reading[0], /саундчек/);
      assert.deepEqual(seen.slice().sort(), [
        'school-engine.js',
        'school-practice.js',
        'study/p04.bin',
        'study/p100.bin',
      ]);
      const direct = await p.evaluate(async () => {
        const reply = await window.task('/api/school/coach', { query: 'Объясни проще П100 главу 33' });
        return reply.card.guide.page;
      });
      assert.equal(direct, 163);
      const pick = await p.evaluate(async () => {
        const reply = await window.task('/api/school/coach', { query: 'Как держать медиатор?' });
        return reply.card.title;
      });
      assert.equal(pick, 'Медиатор');
      const topics = await p.evaluate(async () => {
        const requests = ['Медиатор', 'Кабели', 'Педали'].map((query) =>
          window.task('/api/school/find', { query }),
        );
        return (await Promise.all(requests)).map((result) => result.hits.length);
      });
      assert(topics.every((n) => n > 0));
      assert.equal(seen.filter((s) => s === 'study/questions.bin').length, 1);
      assert(!seen.includes('school-full.js'));
      const destinations = await p.evaluate(async () => {
        const requests = ['Р100 гл. 33', 'Р04 с. 25', 'П100 глава 34'].map((query) =>
          window.task('/api/school/find', { query }),
        );
        return (await Promise.all(requests)).map((r) => r.hits[0]?.href ?? null);
      });
      assert.deepEqual(destinations, [
        '/read/entsiklopediya-gitarista/?chapter=33',
        '/read/intervaly/?view=print&paper=25',
        null,
      ]);
      assert(!seen.includes('school-full.js'));
      const audio = await p.evaluate(async (path) => {
        const [ans, wav, a, t, s, program, r] = await Promise.all([
          task(path + '/answers/1', { reveal: true }),
          task(path + '/audio/1.wav?tempo=65&click=1&timbre=nylon'),
          task('/api/editions/p20/lookup?query=C%2FE'),
          task('/api/editions/p100/chapters/18'),
          task('/api/editions/p04/practice'),
          task('/api/school/programs/first-set'),
          task('/api/school/review/p04_1/month/prompt'),
        ]);
        return [!!ans.why, wav, a.count, t.index, s.length, program.id, !!r.ask && !('solution' in r)];
      }, chapter);
      assert(
        audio[0] &&
          audio[1][0] === 'RIFF' &&
          audio[1][1] > 1000 &&
          audio[2] > 0 &&
          audio[3] === 18 &&
          audio[4] > 10 &&
          audio[5] === 'first-set' &&
          audio[6],
      );
      assert(!seen.includes('school-full.js'));
      console.log(e.name(), seen.length, 'static requests, no fallback', audio);
      broken = true;
      const fallback = await p.evaluate(async () => {
        const result = await task('/api/editions/p02/chapters/1');
        return [result.id, result.index];
      });
      assert.deepEqual(fallback, ['p02', 1]);
      assert(seen.includes('school-full.js'));
      broken = false;
      assert.equal(
        await p.evaluate(async () => {
          const result = await task('/api/editions/p02/chapters/2');
          return result.index;
        }),
        2,
      );
      assert.equal(seen.filter((s) => s === 'study/p02.bin').length, 2);
      console.log(e.name(), 'recovery passed');
    } finally {
      await b.close();
    }
  }
} finally {
  app.closeAllConnections();
  app.close();
}
