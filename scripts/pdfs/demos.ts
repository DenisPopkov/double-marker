// A chapter exercise in two tempos, with the original synthesized string model.
// No external clips, voices, uploads, marketing or DB connections are involved.
import { createHash } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { mkdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { once } from 'node:events';
import { createCanvas, GlobalFonts, type SKRSContext2D } from '@napi-rs/canvas';
import { playExample } from '../../server/press/audio';
import { gesturePitch } from '../../server/press/gesture';
import {
  demos,
  demoScene,
  framesPerSecond as fps,
  sampleRate as rate,
  type DemoEvent,
  type DemoPass,
  type DemoPoint,
  type DemoScene,
} from '../../server/school/demos';

const dir = 'private/demos';
const ffmpeg = process.env.DM_FFMPEG || 'ffmpeg';
const ffprobe = process.env.DM_FFPROBE || 'ffprobe';
const W = 1280,
  H = 720;
const ink = '#171614',
  paper = '#fff8e9',
  yellow = '#ffdd17',
  orange = '#ff6b38',
  ash = '#bab5aa';
const sans = 'DMgolos',
  display = 'DMoswald',
  mono = 'DMplex-mono';
for (const family of ['golos', 'oswald', 'plex-mono']) {
  if (!GlobalFonts.registerFromPath('public/fonts/' + family + '.woff2', 'DM' + family))
    throw Error('Не загружен шрифт ' + family);
}

// Keep audio, count-in and final frame aligned to the same PCM clock.
// The half-second break separates the last note from the slower count-in.
function pcm(scene: DemoScene) {
  const audio = Buffer.alloc(scene.frames * (rate / fps) * 2);
  for (const pass of scene.passes) {
    const ticks = playExample({ label: 'Отсчёт', bpm: pass.bpm, events: [[[], 8]] }, 'first', pass.bpm, 2);
    const clip = playExample(scene.clip, 'both', pass.bpm);
    for (const [wav, start, end] of [
      [ticks, pass.count, pass.start],
      [clip, pass.start, pass.stop],
    ] as const) {
      if (wav.readUInt32LE(24) !== rate || wav.readUInt16LE(34) !== 16 || wav.length !== (end - start) * 2 + 44)
        throw Error('Продолжительность WAV не совпадает с партитурой');
      wav.copy(audio, start * 2, 44);
    }
  }
  return audio;
}

function clamp(n: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, n));
}

function brush(ctx: SKRSContext2D) {
  const rect = (x: number, y: number, w: number, h: number, colour: string, radius = 0) => {
    ctx.fillStyle = colour;
    if (radius) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.fill();
    } else ctx.fillRect(x, y, w, h);
  };
  const disc = (x: number, y: number, radius: number, colour: string) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  const line = (x1: number, y1: number, x2: number, y2: number, thick: number, colour: string) => {
    ctx.lineWidth = thick;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    color: string,
    max: number,
    font = sans,
    weight = 600,
    align: 'left' | 'center' | 'right' = 'center',
  ) => {
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    ctx.font = weight + ' ' + size + 'px "' + font + '"';
    const measured = ctx.measureText(value);
    if (!Number.isFinite(measured.width) || measured.width > max * 1.35)
      throw Error('Проверьте ширину строки «' + value + '»');
    ctx.fillStyle = color;
    // Center using the actual bounds, including digits and accidentals.
    const dy = (measured.actualBoundingBoxAscent - measured.actualBoundingBoxDescent) / 2;
    ctx.fillText(value, x, y + dy, max);
  };
  return { rect, disc, line, text };
}

type Brush = ReturnType<typeof brush>;
const progress = (p: DemoPoint, time: number) => clamp((time - p.start) / (p.end - p.start));

function neckWindow(scene: DemoScene, event: DemoEvent) {
  const all = scene.tab
    .flatMap((e) => e.attack.flatMap((p) => (p.motion ? [p.fret, p.fret + p.motion.to - p.note] : [p.fret])))
    .filter((f) => f > 0);
  if (!all.length) return { first: 1, count: 5 };
  const lo = Math.min(...all),
    hi = Math.max(...all);
  // Keep the entire phrase in a stable frame wherever possible. The long
  // single-string scale is divided into two consecutive half-neck views.
  const wide = hi - lo >= 8;
  const count = wide ? 7 : Math.max(5, hi - lo + 1);
  let first = Math.max(1, lo - Math.floor((count - (hi - lo + 1)) / 2));
  if (wide) {
    const focus = event.attack.find((p) => p.fret)?.fret ?? lo;
    first = focus >= lo + count ? lo + count : lo;
  }
  return { first, count };
}

function neck(
  b: Brush,
  scene: DemoScene,
  event: DemoEvent,
  time: number,
  lefty: boolean,
  preparing: boolean,
  bpm: number,
) {
  const { rect, disc, line, text } = b;
  const { first, count } = neckWindow(scene, event);
  const x0 = lefty ? 822 : 38;
  const width = 420,
    top = 490,
    strings = scene.strings?.length ?? 6,
    dy = 150 / (strings - 1);
  const orient = (x: number) => x0 + (lefty ? width - x : x);
  const fretStep = (width - 50) / count;
  const fretX = (f: number) => orient(f === 0 ? 18 : 46 + (f - first + 0.5) * fretStep);
  const yOf = (s: number) => top + (s - 1) * dy;
  const all = [...event.sustained, ...event.attack];
  const notes = all
    .filter((p) => !p.drum)
    .map((p) => {
      const motion = p.motion && !preparing;
      const ratio = progress(p, time);
      const bend = p.motion && ['bend', 'vibrato', 'release'].includes(p.motion.kind);
      const shift = motion
        ? gesturePitch(p.note, p.motion!, ratio, (ratio * (p.end - p.start) * 30) / bpm) - p.note
        : 0;
      const fret = bend ? p.fret : p.fret + shift;
      const offsetY =
        p.motion?.kind === 'release' && p.motion.to < p.note
          ? 0
          : bend
            ? ((p.string < (strings + 1) / 2 ? 1 : -1) * Math.min(12, dy * 0.4) * shift) / 2
            : 0;
      if (fret > 0 && (fret < first - 0.01 || fret > first + count - 1 + 0.01))
        throw Error('Лад вышел за диаграмму');
      return { p, ratio, fret, x: fretX(fret), y: yOf(p.string) + offsetY, offsetY };
    });
  const label = lefty ? 'ДЛЯ ЛЕВШИ' : 'ДЛЯ ПРАВШИ';
  text(label, x0 + width / 2, 451, 21, ash, 360, mono, 500);
  rect(x0, top - 15, width, dy * (strings - 1) + 30, '#272621', 5);
  // Change only the coordinate transform, never the letters or finger numbers.
  for (let j = 0; j <= count; j++) {
    const x = orient(46 + j * fretStep);
    line(
      x,
      top - 14,
      x,
      top + (strings - 1) * dy + 14,
      j === 0 && first === 1 ? 5 : 2,
      j === 0 && first === 1 ? paper : '#696457',
    );
  }
  for (let fret = first; fret < first + count; fret++) {
    const x = fretX(fret);
    if ([3, 5, 7, 9, 15, 17].includes(fret)) disc(x, yOf((strings + 1) / 2), 5, '#615e54');
    if (fret === 12) {
      disc(x, yOf((strings + 1) / 2 - 1), 5, '#716d61');
      disc(x, yOf((strings + 1) / 2 + 1), 5, '#716d61');
    }
  }
  for (let s = 1; s <= strings; s++) {
    const y = yOf(s);
    line(orient(5), y, orient(width - 5), y, 0.8 + s * 0.36, '#8b867a');
  }
  for (const { p, x, y, ratio, fret, offsetY } of notes) {
    const hold = event.sustained.includes(p);
    const color = preparing ? '#bcb8a9' : hold ? '#f7c997' : yellow;
    const r = preparing || hold ? 12 : 12.5 + 2.5 * Math.exp(-ratio * 15);
    const right = orient(width - 4);
    const origin = fret === 0 ? orient(46) : x;
    const amp = preparing ? 0 : Math.exp(-ratio * 4) * 3.2;
    const t = (time * 30) / bpm;
    let prev = origin,
      oldY = y;
    for (let k = 1; k <= 30; k++) {
      const f = k / 30;
      const next = origin + (right - origin) * f;
      // A deliberately slowed vibration indicates the sounding length, while
      // the movement of a slide follows the actual pitch curve in gesture.ts.
      const nextY = y - offsetY * f + amp * Math.sin(Math.PI * f) * Math.sin(2 * Math.PI * 4 * t);
      line(prev, oldY, next, nextY, 2.6, color);
      prev = next;
      oldY = nextY;
    }
    disc(x, y, r + 2, ink);
    disc(x, y, r, color);
    if (fret === 0) disc(x, y, r * 0.5, ink);
    else if (hold) disc(x, y, 3.5, ink);
  }
  for (let j = -1; j < count; j++) {
    const fret = j < 0 ? 0 : first + j;
    if (!fret && first > 1 && !scene.tab.some((e) => e.attack.some((p) => p.fret === 0))) continue;
    const marked = notes.some((q) => Math.round(q.fret) === fret);
    text(String(fret), fretX(fret), 683, 21, marked ? yellow : ash, 40, mono, 500);
  }
}

function score(b: Brush, scene: DemoScene, current: DemoEvent, time: number, preparing: boolean) {
  const { rect, disc, line, text } = b;
  const x0 = 110,
    x1 = 1220,
    top = 204,
    strings = scene.strings?.length ?? 6,
    dy = 175 / (strings - 1);
  const xAt = (tick: number) => x0 + ((x1 - x0) * tick) / scene.duration;
  const yAt = (s: number) => top + (s - 1) * dy;
  rect(38, 121, 1204, 293, paper, 9);
  const activeX = xAt(current.at);
  const activeWidth = xAt(current.until) - activeX;
  rect(activeX, 129, activeWidth, 274, preparing ? '#f0e8d4' : yellow, 6);
  for (const evt of scene.tab) {
    const x = xAt(evt.at);
    if (evt.at > 0 && evt !== current && evt.at !== current.until)
      rect(Math.round(x), 134, 1.5, 264, '#d5cbb7');
    const mid = (x + xAt(evt.until)) / 2;
    const label = evt.attack.length ? evt.label : 'Пауза';
    text(label, mid, 156, 26, evt === current ? ink : '#514b41', xAt(evt.until) - x - 4, sans, 700);
  }
  for (let s = 1; s <= strings; s++) {
    text(String(s), 75, yAt(s), 23, ink, 40, mono, 500);
    line(x0, yAt(s), x1, yAt(s), 0.95 + s * 0.25, '#786f5c');
  }
  for (const evt of scene.tab) {
    const mid = (xAt(evt.at) + xAt(evt.until)) / 2;
    const active = evt === current;
    const cell = active ? (preparing ? '#f0e8d4' : yellow) : paper;
    if (!evt.attack.length) {
      rect(mid - 26, yAt((strings + 1) / 2) - 28, 52, 56, cell, 6);
      for (const sign of [-1, 1]) rect(mid + sign * 9 - 4, yAt((strings + 1) / 2) - 19, 8, 38, ink, 2);
    }
    for (const p of evt.attack) {
      if (p.end > evt.until) {
        const tail = xAt(p.end) - 8;
        line(mid, yAt(p.string), tail, yAt(p.string), 5, '#d16439');
        disc(tail, yAt(p.string), 3.5, '#d16439');
      }
      const number = p.drum
        ? p.drum
        : p.motion
          ? p.motion.kind === 'release' && p.motion.to < p.note
            ? p.fret + '∨'
            : p.motion.kind === 'vibrato'
              ? p.fret + '~'
              : String(p.fret) +
                (({ hammer: 'h', pull: 'p', bend: 'b', release: 'b' } as Record<string, string>)[
                  p.motion.kind
                ] ?? (p.motion.to > p.note ? '↗' : '↘')) +
                String(p.fret + p.motion.to - p.note) +
                (p.motion.kind === 'release' ? 'r' : '')
          : String(p.fret);
      const w = Math.min(xAt(evt.until) - xAt(evt.at) - 3, p.motion ? 98 : number.length > 1 ? 45 : 33);
      const a = active && !preparing;
      rect(mid - w / 2, yAt(p.string) - 16, w, 32, a ? ink : cell, 6);
      text(number, mid, yAt(p.string), 26, a ? yellow : ink, w - 4, sans, 700);
    }
  }
  // The highlight identifies the whole onset column, while the moving rule
  // accounts for long rests and unequal durations inside a beat.
  const pos = xAt(time);
  if (!preparing) {
    rect(x0, 400, pos - x0, 6, orange, 2);
    disc(pos, 403, 6, ink);
    disc(pos, 403, 3, orange);
  }
}

function render(id: string, scene: DemoScene) {
  const info = demos[id];
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const b = brush(ctx);
  const { disc, text } = b;
  const ground = createCanvas(W, H);
  const g = ground.getContext('2d');
  const data = g.createImageData(W, H);
  let noise = 42;
  for (let i = 0; i < data.data.length; i += 4) {
    noise = (Math.imul(1664525, noise) + 1013904223) >>> 0;
    const v = 22 + (noise >>> 30);
    data.data[i] = v;
    data.data[i + 1] = v - 1;
    data.data[i + 2] = v - 3;
    data.data[i + 3] = 255;
  }
  g.putImageData(data, 0, 0);
  return (frame: number) => {
    const sample = ((frame + 0.5) * rate) / fps;
    const slow = sample >= scene.passes[1].count;
    const pass = scene.passes[slow ? 1 : 0];
    const preparing = sample < pass.start;
    const over = sample >= pass.stop;
    const eventTime = clamp(((sample - pass.start) * pass.bpm) / (30 * rate), 0, scene.duration);
    const current = scene.tab.find((v) => eventTime < v.until) ?? scene.tab.at(-1)!;
    const beat = clamp(((sample - pass.count) * pass.bpm) / (60 * rate), 0, 3.9999);
    const number = Math.floor(beat);
    ctx.drawImage(ground, 0, 0);
    disc(48, 31, 7, orange);
    disc(67, 31, 7, orange);
    text(
      'ДВОЙНАЯ МЕТКА   /   ' + id.toUpperCase() + '   /   ' + info.code,
      91,
      31,
      20,
      ash,
      540,
      mono,
      500,
      'left',
    );
    text(info.title.toUpperCase(), 38, 78, 53, paper, 900, display, 650, 'left');
    text(slow ? '2 / 2    МЕДЛЕННО' : '1 / 2    В ТЕМПЕ', 1240, 30, 21, ash, 300, mono, 500, 'right');
    text(pass.bpm + ' УД/МИН', 1240, 79, 43, yellow, 280, display, 650, 'right');
    score(b, scene, current, eventTime, preparing);
    neck(b, scene, current, eventTime, false, preparing, pass.bpm);
    neck(b, scene, current, eventTime, true, preparing, pass.bpm);
    const label = scene.capo ? 'КАПОДАСТР  ·  II' : preparing ? 'ОТСЧЁТ' : over ? 'КОНЕЦ ФРАЗЫ' : 'СЕЙЧАС';
    text(label, W / 2, 451, 20, ash, 327, mono, 500);
    const main = preparing
      ? String(number + 1)
      : over
        ? slow
          ? 'Повторите'
          : 'Пауза'
        : current.attack.length
          ? current.label
          : 'Пауза';
    text(main, W / 2, 535, main.length > 4 ? 58 : 79, preparing ? orange : yellow, 318, sans, 750);
    const cue = preparing ? 'Приготовьтесь' : over ? (slow ? 'Ваша очередь' : 'Снизим темп') : current.cue;
    text(cue, W / 2, 615, 28, paper, 326, sans, 600);
    if (preparing) {
      for (let i = 0; i < 4; i++) {
        const radius = i === number ? 10 + 3 * (1 - (beat - number)) : 7;
        disc(W / 2 + (i - 1.5) * 34, 678, radius, i === number ? orange : i < number ? paper : '#625f56');
      }
    } else {
      const legend = scene.capo ? 'ЛАДЫ ОТ КАПО' : 'НОМЕРА ЛАДОВ';
      text(legend, W / 2, 682, 18, ash, 300, mono, 500);
    }
    return canvas.data();
  };
}

const stamp = (id: string, scene: DemoScene, audio: Buffer) =>
  'DMdemo1-' +
  createHash('sha256')
    .update(JSON.stringify([demos[id], scene]))
    .update(audio)
    .digest('hex');

function checkAudio(id: string, pass: DemoPass, reference: Buffer, decoded: Buffer) {
  for (const [from, to] of [
    [pass.count, pass.start],
    [pass.start, pass.stop],
  ]) {
    let input = 0,
      result = 0,
      cross = 0;
    for (let i = from; i < to; i++) {
      const a = reference.readInt16LE(i * 2),
        b = decoded.readInt16LE(i * 2);
      input += a * a;
      result += b * b;
      cross += a * b;
    }
    const correlation = cross / Math.sqrt(input * result);
    if (!(correlation > 0.94)) throw Error(id + ' · проверьте синхронизацию звука ' + correlation.toFixed(3));
  }
}

// Sample a thin horizontal strip of the encoded TAB between its note labels
// and first string. Each elapsed interval must light one and only one column
// at the expected PCM sample. This catches a frozen, blank or shifted video.
function checkCursor(file: string, id: string, scene: DemoScene) {
  const width = 278;
  const strip = execFileSync(
    ffmpeg,
    [
      '-v',
      'error',
      '-xerror',
      '-threads',
      '2',
      '-i',
      file,
      '-map',
      '0:v:0',
      '-vf',
      'crop=1110:4:110:178,scale=278:2:flags=area',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    { maxBuffer: 4 * 1024 * 1024 },
  );
  if (strip.length !== width * 2 * 3 * scene.frames) throw Error(id + ' · потеряны кадры');
  const indexes = scene.tab.map((event) =>
    Math.floor((width * (event.at + event.until)) / (2 * scene.duration)),
  );
  for (const pass of scene.passes) {
    for (let i = 0; i < scene.frames; i++) {
      const sample = ((i + 0.5) * rate) / fps;
      if (sample < pass.start || sample >= pass.stop) continue;
      const t = ((sample - pass.start) * pass.bpm) / (30 * rate);
      for (const [k, event] of scene.tab.entries()) {
        const rgb = 3 * (i * width * 2 + indexes[k]);
        const lit = strip[rgb] > 190 && strip[rgb + 1] > 160 && strip[rgb + 2] < 100;
        if (lit !== (t >= event.at && t < event.until))
          throw Error(id + ' · неверная подсветка, кадр ' + i + ', колонка ' + (k + 1));
      }
    }
  }
}

async function verify(file: string, id: string, scene: DemoScene, audio: Buffer) {
  const metadata = JSON.parse(
    execFileSync(ffprobe, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], {
      encoding: 'utf8',
    }),
  );
  const video = metadata.streams.find((s: { codec_type: string }) => s.codec_type === 'video');
  const sound = metadata.streams.find((s: { codec_type: string }) => s.codec_type === 'audio');
  if (
    video?.codec_name !== 'h264' ||
    sound?.codec_name !== 'aac' ||
    video.width !== W ||
    video.height !== H ||
    Number(video.nb_frames) !== scene.frames ||
    video.pix_fmt !== 'yuv420p' ||
    Math.abs(Number(metadata.format.duration) - demos[id].seconds) > 1 / fps ||
    Math.abs(Number(sound.duration) - demos[id].seconds) > 1 / fps ||
    metadata.format.tags.comment !== stamp(id, scene, audio)
  )
    throw Error('Проверьте контейнер и редакцию видео ' + id);
  const decoded = execFileSync(
    ffmpeg,
    [
      '-v',
      'error',
      '-xerror',
      '-threads',
      '2',
      '-i',
      file,
      '-map',
      '0:a:0',
      '-ac',
      '1',
      '-ar',
      String(rate),
      '-f',
      's16le',
      'pipe:1',
    ],
    { maxBuffer: 5 * 1024 * 1024 },
  );
  for (const pass of scene.passes) checkAudio(id, pass, audio, decoded);
  checkCursor(file, id, scene);
  return (await stat(file)).size;
}

async function encode(file: string, id: string, scene: DemoScene, audio: Buffer) {
  const frame = render(id, scene);
  // Use a seekable input. Probing two pipes concurrently can deadlock when the
  // initial audio write exceeds the socket buffer on macOS.
  const soundtrack = file + '.pcm';
  await writeFile(soundtrack, audio, { mode: 0o600, flag: 'wx' });
  const proc = spawn(
    ffmpeg,
    [
      '-nostdin',
      '-hide_banner',
      '-v',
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
      soundtrack,
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '22',
      '-threads',
      '3',
      '-profile:v',
      'main',
      '-level:v',
      '3.1',
      '-pix_fmt',
      'yuv420p',
      '-g',
      String(fps * 6),
      '-force_key_frames',
      demos[id].slowAt.toFixed(4),
      '-c:a',
      'aac',
      '-ar',
      '48000',
      '-b:a',
      '80k',
      '-movflags',
      '+faststart',
      '-metadata',
      'title=Двойная метка · ' + id.toUpperCase() + ' · ' + demos[id].title,
      '-metadata',
      'comment=' + stamp(id, scene, audio),
      '-f',
      'mp4',
      file,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] },
  );
  const output = proc.stdin!;
  let error = '';
  proc.stderr!.on('data', (v) => {
    error += v;
  });
  const finished = once(proc, 'close');
  const fault = (e: Error) => {
    error += e.message;
  };
  output.on('error', fault);
  try {
    for (let i = 0; i < scene.frames; i++) {
      if (proc.exitCode !== null || output.destroyed) throw Error(error || 'Кодировщик остановлен');
      if (!output.write(frame(i))) await once(output, 'drain');
    }
    output.end();
    const [code] = await finished;
    if (code !== 0) throw Error(error || 'Не удалось собрать видео ' + id);
  } catch (e) {
    output.destroy();
    proc.kill('SIGKILL');
    await finished.catch(() => undefined);
    throw Error(id + ' · ' + (e instanceof Error ? e.message : String(e)) + ' ' + error);
  }
}

function checkLayout(id: string, scene: DemoScene) {
  const frame = render(id, scene);
  for (const { count, start, stop, bpm } of scene.passes) {
    frame(Math.ceil((count * fps) / rate));
    for (const e of scene.tab)
      frame(Math.ceil((start / rate + (30 * (e.at + (e.until - e.at) / 2)) / bpm) * fps));
    frame(Math.ceil((stop * fps) / rate));
  }
}

const { values: args } = parseArgs({
  options: {
    id: { type: 'string' },
    verify: { type: 'boolean' },
    refresh: { type: 'boolean' },
    layout: { type: 'boolean' },
  },
});
const ids = args.id?.toLowerCase().split(',') ?? Object.keys(demos);
if (
  !ids.length ||
  ids.some((id) => !Object.hasOwn(demos, id)) ||
  (args.verify && (args.layout || args.refresh)) ||
  (args.refresh && args.layout)
)
  throw Error(
    'Укажите --id p01,p02 либо пропустите его для полной серии. Выберите один режим: --refresh, --verify или --layout.',
  );
if (!args.verify && !args.layout) await mkdir(dir, { recursive: true, mode: 0o700 });
let totalBytes = 0,
  totalSeconds = 0;
for (const id of ids) {
  const file = join(dir, id + '.mp4');
  const scene = demoScene(id);
  if (args.layout) {
    checkLayout(id, scene);
    continue;
  }
  const audio = pcm(scene);
  const intermediate = join(dir, '.' + id + '.' + process.pid + '.part.mp4');
  try {
    if (!args.verify) checkLayout(id, scene);
    let bytes: number | undefined;
    if (args.refresh) {
      try {
        if (await stat(file).catch(() => null)) bytes = await verify(file, id, scene, audio);
      } catch {
        console.info('Обновляю ' + id + ' после проверки кадров, звука и редакции');
      }
    }
    if (bytes === undefined) {
      if (!args.verify) await encode(intermediate, id, scene, audio);
      bytes = await verify(args.verify ? file : intermediate, id, scene, audio);
      if (!args.verify) await rename(intermediate, file);
    }
    totalBytes += bytes;
    totalSeconds += demos[id].seconds;
    console.log(
      id +
        ' · ' +
        demos[id].code +
        ' · ' +
        demos[id].seconds.toFixed(2) +
        ' с · ' +
        Math.round(bytes / 1024) +
        ' КиБ',
    );
  } finally {
    if (!args.verify)
      await Promise.all([intermediate, intermediate + '.pcm'].map((path) => rm(path, { force: true })));
  }
}
if (args.layout) console.log('Раскладка проверена · ' + ids.length + ' видео');
else
  console.log(
    'Проверено ' + ids.length + ' видео · ' + totalSeconds.toFixed(2) + ' с · ' + totalBytes + ' байт',
  );
