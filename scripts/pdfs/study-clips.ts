// The demonstrator uses the same score and PCM clock as the two printable bars.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile, stat, rm, rename } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { numbers } from '../../src/data/studies/selection';
import { movie, rate, fps, type PhraseScene } from '../../server/school/study-movie';
import { playExample } from '../../server/press/audio';

const dir = 'private/studies',
  ffmpeg = process.env.DM_FFMPEG || 'ffmpeg',
  ffprobe = process.env.DM_FFPROBE || 'ffprobe';
const W = 960,
  H = 540,
  frameBytes = W * H * 4;
for (const font of ['golos', 'oswald', 'plex-mono'])
  assert(GlobalFonts.registerFromPath('public/fonts/' + font + '.woff2', 'DM' + font));
const black = '#0e1524',
  night = '#1b2840',
  cream = '#fff8e7',
  mint = '#8be2ce',
  gold = '#ffda2b',
  coral = '#ff7744',
  muted = '#afbed6';
const samplesPerFrame = rate / fps;
function pcm(m: PhraseScene) {
  const a = m.bars[0];
  const count = playExample({ label: 'Отсчёт', events: [[[], a.ticks]], bpm: m.bpm }, 'first', m.bpm, a.beat);
  const blocks = [count, ...m.bars.map((b) => playExample(b.clip))];
  const song = Buffer.alloc(m.frames * samplesPerFrame * 2);
  let pos = 0;
  for (const wave of blocks) {
    assert.equal(wave.readUInt32LE(24), rate);
    wave.copy(song, pos, 44);
    pos += wave.length - 44;
  }
  assert.equal(pos, m.end * 2);
  return song;
}
function frameInfo(m: PhraseScene, index: number) {
  const sample = (index + 0.5) * samplesPerFrame,
    prep = sample < m.start,
    done = sample >= m.end,
    second = sample >= m.split;
  const bar = m.bars[+second];
  const part = prep
    ? sample / m.start
    : second
      ? (sample - m.split) / (m.end - m.split)
      : (sample - m.start) / (m.split - m.start);
  const t = Math.min(1, part) * bar.ticks;
  return { sample, bar, prep, done, second, t, cell: bar.cells.find((c) => c.tick <= t && t < c.tick + c.len) };
}
function painter(m: PhraseScene) {
  const canvas = createCanvas(W, H),
    c = canvas.getContext('2d');
  const x0 = 100,
    w = 830;
  function rect(x: number, y: number, width: number, h: number, ink: string) {
    c.fillStyle = ink;
    c.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(h));
  }
  function text(
    val: string,
    x: number,
    y: number,
    size: number,
    color: string,
    limit: number,
    align: 'center' | 'left' | 'right' = 'left',
    face = 'golos',
    weight = 600,
  ) {
    c.font = weight + ' ' + size + 'px DM' + face;
    const measure = c.measureText(val).width;
    assert(measure < limit * 1.38, [m.number, val, measure, limit].join(' '));
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(val, x, y, limit);
  }
  return (i: number, format: 'rgba' | 'webp' | 'png' = 'rgba') => {
    const { bar, t, second, done, prep, cell } = frameInfo(m, i);
    const x = (v: number) => x0 + (v / bar.ticks) * w;
    const color = second ? mint : gold;
    rect(0, 0, W, H, black);
    text('● ●   ДВОЙНАЯ МЕТКА', 30, 28, 16, gold, 255, 'left', 'plex-mono');
    text(
      'УРОК  ' + m.number + '     /     ' + m.id.toUpperCase() + '  ·  ГЛ. ' + m.chapter,
      930,
      28,
      16,
      muted,
      435,
      'right',
      'plex-mono',
    );
    text(m.title.toLocaleUpperCase('ru'), 28, 80, 38, cream, 660, 'left', 'oswald', 700);
    text(bar.meter + '    ' + m.bpm + ' четв/мин', 930, 82, 21, cream, 231, 'right', 'plex-mono');
    rect(28, 119, 904, 285, night);
    const xSlot = w / bar.ticks;
    for (let j = 0; j < bar.ticks; j++) {
      const accent = j % bar.beat === 0;
      if (accent) rect(x(j), 135, 1, 245, '#475672');
      const selected = Math.floor(t) === j;
      text(
        bar.counts[j],
        x(j) + Math.min(24, xSlot / 2),
        151,
        21,
        selected ? color : accent ? cream : muted,
        40,
        'center',
        'plex-mono',
      );
    }
    for (let n = 0; n < 6; n++) {
      const y = 192 + 35 * n;
      text(bar.strings[n], 62, y, 17, muted, 54, 'center', 'plex-mono');
      rect(x0, y, w, n < 3 ? 1 : 2, '#8294b0');
    }
    if (!done && !prep) rect(x(t) - 1, 167, 3, 217, coral);
    for (const u of bar.cells) {
      const left = x(u.tick),
        right = x(u.tick + u.len),
        width = right - left;
      const centre = left + Math.min(24, width / 2),
        y = u.s ? 192 + 35 * (u.s - 1) : 279;
      const active = !prep && !done && u === cell;
      const span = Math.min(u.glyph.length > 2 ? 66 : 42, width - 4);
      if (u.s) rect(centre, y - 3, right - centre - 3, 7, active ? color : '#7188ae');
      rect(centre - span / 2, y - 15, span, 31, active ? color : black);
      text(u.glyph, centre, y, 22, active ? black : u.s ? cream : muted, span - 3, 'center', 'plex-mono');
      if (u.accent || u.stroke)
        text(
          (u.accent ? '>' : '') + u.stroke,
          centre,
          389,
          16,
          active ? color : muted,
          34,
          'center',
          'plex-mono',
        );
    }
    const phase = done ? 'ФИНАЛ' : prep ? 'ОТСЧЁТ' : second ? 'ОТВЕТ  Б' : 'ФРАЗА  А';
    rect(28, 421, 181, 57, prep ? cream : color);
    text(phase, 118, 449, 23, black, 159, 'center', 'oswald', 700);
    text(done ? 'Теперь сыграйте обе части' : prep ? 'Слушайте пульс' : cell!.label, 233, 450, 26, cream, 388);
    text(
      done ? 'Сначала без подсказки' : prep ? 'Вступите после отсчёта' : cell!.hint,
      928,
      450,
      22,
      muted,
      302,
      'right',
    );
    for (const [j, sec] of [
      [0, m.start],
      [m.start, m.split],
      [m.split, m.end],
    ]) {
      const start = 28 + (904 * j) / m.end,
        full = (904 * (sec - j)) / m.end - 4;
      rect(start, 501, full, 8, night);
      rect(
        start,
        501,
        full * Math.min(1, Math.max(0, ((i + 0.5) * samplesPerFrame - j) / (sec - j))),
        8,
        j === 0 ? cream : j === m.start ? gold : mint,
      );
    }
    if (format === 'webp') return canvas.toBuffer('image/webp', 73);
    return format === 'png'
      ? canvas.toBuffer('image/png')
      : Buffer.from(c.getImageData(0, 0, W, H).data.buffer);
  };
}
// The original notation is only used by the HTML sight-reading view.
// Fingerprint the movie inputs including resolved cells, exact timing and PCM.
const fingerprint = (m: PhraseScene, sound: Buffer) =>
  createHash('sha256')
    .update('dm-study-2')
    .update(JSON.stringify({ ...m, bars: m.bars.map(({ score, ...rendered }) => rendered) }))
    .update(sound)
    .digest('hex');
async function encode(temp: string, m: PhraseScene, sound: Buffer) {
  const draw = painter(m);
  const track = temp + '.pcm';
  await writeFile(track, sound, { mode: 0o600, flag: 'wx' });
  const proc = spawn(
    ffmpeg,
    [
      '-nostdin',
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-video_size',
      W + 'x' + H,
      '-framerate',
      String(fps),
      '-i',
      'pipe:0',
      '-f',
      's16le',
      '-ar',
      String(rate),
      '-ac',
      '1',
      '-i',
      track,
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '25',
      '-threads',
      '2',
      '-profile:v',
      'main',
      '-level:v',
      '3.1',
      '-pix_fmt',
      'yuv420p',
      '-g',
      String(18 * fps),
      '-sc_threshold',
      '0',
      '-c:a',
      'aac',
      '-ar',
      String(rate),
      '-b:a',
      '56k',
      '-movflags',
      '+faststart',
      '-metadata',
      'title=Двойная метка · Урок ' + m.number + ' · ' + m.title,
      '-metadata',
      'comment=' + fingerprint(m, sound),
      '-f',
      'mp4',
      temp,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] },
  );
  const output = proc.stdin!;
  const closed = once(proc, 'close');
  let problem = '';
  proc.stderr!.on('data', (x) => {
    problem += x;
  });
  output.on('error', (e) => {
    problem += e.message;
  });
  try {
    for (let f = 0; f < m.frames; f++) {
      if (proc.exitCode !== null || output.destroyed) throw Error(problem || 'Остановка кодировщика');
      const bytes = draw(f);
      assert.equal(bytes.length, frameBytes);
      if (!output.write(bytes)) await once(output, 'drain');
    }
    output.end();
    const [code] = await closed;
    assert.equal(code, 0, problem);
  } catch (e) {
    output.destroy();
    proc.kill();
    await closed.catch(() => {});
    throw e;
  } finally {
    await rm(track, { force: true });
  }
}
function checkWave(sound: Buffer, decoded: Buffer, left: number, right: number) {
  let ref = 0,
    actual = 0,
    dot = 0;
  for (let i = left; i < right; i++) {
    const a = sound.readInt16LE(i * 2),
      b = decoded.readInt16LE(i * 2);
    ref += a * a;
    actual += b * b;
    dot += a * b;
  }
  assert(ref > 0 && actual > 0);
  const match = dot / Math.sqrt(ref * actual);
  assert(match > 0.96, 'Проверьте звук, корреляция ' + match);
}
async function verify(file: string, m: PhraseScene, sound: Buffer) {
  const info = JSON.parse(
    execFileSync(ffprobe, ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file], {
      encoding: 'utf8',
    }),
  );
  const [v, a] = info.streams;
  assert.equal(v.codec_name, 'h264');
  assert.equal(v.pix_fmt, 'yuv420p');
  assert.equal(v.width, W);
  assert.equal(v.height, H);
  assert.equal(+v.nb_frames, m.frames);
  assert.equal(v.avg_frame_rate, fps + '/1');
  assert.equal(+a.sample_rate, rate);
  assert.equal(a.codec_name, 'aac');
  assert.equal(info.format.tags.comment, fingerprint(m, sound));
  assert(Math.abs(+v.duration - +a.duration) < 1 / fps);
  const decoded = execFileSync(
    ffmpeg,
    ['-v', 'error', '-i', file, '-vn', '-f', 's16le', '-ac', '1', '-ar', String(rate), 'pipe:1'],
    { maxBuffer: 4e6 },
  );
  checkWave(sound, decoded, 0, m.start);
  checkWave(sound, decoded, m.start, m.split);
  checkWave(sound, decoded, m.split, m.end);
  // Decode the playhead strip in every frame to verify the position in the score.
  const strip = execFileSync(
    ffmpeg,
    [
      '-v',
      'error',
      '-threads',
      '1',
      '-i',
      file,
      '-an',
      '-filter_threads',
      '1',
      '-vf',
      'crop=904:4:28:502,format=gray',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    { maxBuffer: 4e6 },
  );
  assert.equal(strip.length, 904 * 4 * m.frames);
  for (let i = 0; i < m.frames; i++) {
    const row = strip.subarray(i * 904 * 4, (i * 4 + 1) * 904);
    const tip = row.findLastIndex((n) => n > 145);
    const expected = 904 * Math.min(1, ((i + 0.5) * samplesPerFrame) / m.end);
    assert(Math.abs(tip - expected) < 9, [m.number, i, tip, expected].join(' '));
  }
  return (await stat(file)).size;
}
const { values: args } = parseArgs({
  options: {
    id: { type: 'string' },
    verify: { type: 'boolean' },
    refresh: { type: 'boolean' },
    posters: { type: 'boolean' },
    layout: { type: 'boolean' },
    sample: { type: 'string' },
  },
});
const ids = args.id ? args.id.split(',').map(Number) : numbers;
const covers = 'public/assets/lesson-posters';
await mkdir(covers, { recursive: true });
await mkdir(dir, { recursive: true });
let bytes = 0,
  frames = 0;
for (const id of ids) {
  const scene = movie(id);
  const target = dir + '/' + id + '.mp4';
  const temp = target + '.' + process.pid + '.tmp';
  try {
    if (args.sample) {
      await mkdir(args.sample, { recursive: true });
      const draw = painter(scene);
      for (const [side, offset] of [
        [0, scene.start],
        [1, scene.split],
      ]) {
        const part = scene.bars[side];
        await writeFile(
          args.sample + '/' + id + '-' + side + '.png',
          draw(Math.floor((offset + part.samples * 0.37) / samplesPerFrame), 'png'),
        );
      }
      continue;
    }
    if (args.layout) {
      const draw = painter(scene);
      draw(0);
      draw(scene.frames - 1);
      for (const [i, b] of scene.bars.entries())
        for (const c of b.cells) {
          const sample = (i ? scene.split : scene.start) + (b.samples * (c.tick + c.len / 2)) / b.ticks;
          const frame = Math.floor(sample / samplesPerFrame);
          assert.equal(frameInfo(scene, frame).cell, c);
          draw(frame);
        }
      continue;
    }
    const poster = covers + '/' + id + '.webp';
    if (args.verify) assert((await stat(poster)).size > 1000, poster);
    else await writeFile(poster, painter(scene)(Math.ceil(scene.start / samplesPerFrame), 'webp'));
    if (args.posters) continue;
    const sound = pcm(scene);
    let size = 0;
    if (args.refresh)
      try {
        size = await verify(target, scene, sound);
      } catch {}
    if (!size) {
      if (!args.verify) await encode(temp, scene, sound);
      size = await verify(args.verify ? target : temp, scene, sound);
      if (!args.verify) await rename(temp, target);
    }
    frames += scene.frames;
    bytes += size;
    console.log(scene.number, scene.title, scene.frames, size);
  } finally {
    await rm(temp, { force: true });
  }
}
console.log(ids.length, 'роликов', frames, 'кадров', bytes, 'байт');
